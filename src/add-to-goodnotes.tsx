import { Detail, Clipboard, showToast, Toast, closeMainWindow, popToRoot } from "@raycast/api";
import { exec } from "child_process";
import * as fs from "fs";
import * as https from "https";
import * as http from "http";
import * as os from "os";
import * as path from "path";
import { useEffect, useState, useRef, ReactElement } from "react";

interface PdfInfo {
  pdfUrl: string;
  filename: string;
  arxivId?: string;
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[/\\?%*:|"<>]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

async function fetchArxivTitle(arxivId: string): Promise<string | null> {
  return new Promise((resolve) => {
    const apiUrl = `https://export.arxiv.org/api/query?id_list=${arxivId}`;

    https.get(apiUrl, { headers: { "User-Agent": "Mozilla/5.0" } }, (response) => {
      let data = "";

      response.on("data", (chunk) => {
        data += chunk;
      });

      response.on("end", () => {
        const titleMatch = data.match(/<title>([^<]+)<\/title>/g);
        if (titleMatch && titleMatch.length >= 2) {
          const paperTitle = titleMatch[1].replace(/<\/?title>/g, "").trim();
          const cleanTitle = paperTitle.replace(/\s+/g, " ");
          resolve(cleanTitle);
        } else {
          resolve(null);
        }
      });

      response.on("error", () => {
        resolve(null);
      });
    }).on("error", () => {
      resolve(null);
    });
  });
}

function extractPdfInfo(url: string): PdfInfo | null {
  const trimmedUrl = url.trim();

  const arxivAbsMatch = trimmedUrl.match(/arxiv\.org\/abs\/([^\s\/?#]+)/i);
  if (arxivAbsMatch) {
    const paperId = arxivAbsMatch[1];
    const baseId = paperId.replace(/v\d+$/, "");
    return {
      pdfUrl: `https://arxiv.org/pdf/${paperId}`,
      filename: `${paperId.replace(/\./g, "_")}.pdf`,
      arxivId: baseId,
    };
  }

  const arxivPdfMatch = trimmedUrl.match(/arxiv\.org\/pdf\/([^\s\/?#]+)/i);
  if (arxivPdfMatch) {
    let paperId = arxivPdfMatch[1];
    paperId = paperId.replace(/\.pdf$/i, "");
    const baseId = paperId.replace(/v\d+$/, "");
    return {
      pdfUrl: `https://arxiv.org/pdf/${paperId}`,
      filename: `${paperId.replace(/\./g, "_")}.pdf`,
      arxivId: baseId,
    };
  }

  if (trimmedUrl.toLowerCase().endsWith(".pdf")) {
    const urlObj = new URL(trimmedUrl);
    const filename = path.basename(urlObj.pathname) || "document.pdf";
    return {
      pdfUrl: trimmedUrl,
      filename,
    };
  }

  if (trimmedUrl.toLowerCase().includes(".pdf")) {
    try {
      const urlObj = new URL(trimmedUrl);
      const pathParts = urlObj.pathname.split("/");
      const pdfPart = pathParts.find((p) => p.toLowerCase().endsWith(".pdf"));
      const filename = pdfPart || "document.pdf";
      return {
        pdfUrl: trimmedUrl,
        filename,
      };
    } catch {
      return null;
    }
  }

  return null;
}

async function downloadPdf(url: string, filepath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith("https") ? https : http;
    const file = fs.createWriteStream(filepath);

    const request = protocol.get(url, { headers: { "User-Agent": "Mozilla/5.0" } }, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302 || response.statusCode === 307) {
        let redirectUrl = response.headers.location;
        if (redirectUrl) {
          if (redirectUrl.startsWith("/")) {
            const urlObj = new URL(url);
            redirectUrl = `${urlObj.protocol}//${urlObj.host}${redirectUrl}`;
          }
          file.close();
          if (fs.existsSync(filepath)) {
            fs.unlinkSync(filepath);
          }
          downloadPdf(redirectUrl, filepath).then(resolve).catch(reject);
          return;
        }
      }

      if (response.statusCode !== 200) {
        file.close();
        if (fs.existsSync(filepath)) {
          fs.unlinkSync(filepath);
        }
        reject(new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`));
        return;
      }

      response.pipe(file);

      file.on("finish", () => {
        file.close();
        resolve();
      });
    });

    request.on("error", (err) => {
      file.close();
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
      reject(err);
    });

    file.on("error", (err) => {
      file.close();
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
      reject(err);
    });
  });
}

function openInGoodNotes(filepath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    exec(`open -a "GoodNotes" "${filepath}"`, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

export default function Command(): ReactElement {
  const [status, setStatus] = useState<string>("Reading clipboard...");
  const [paperTitle, setPaperTitle] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    async function run() {
      try {
        const clipboardText = await Clipboard.readText();

        if (!clipboardText) {
          setError("Clipboard is empty. Copy a PDF or arXiv URL first.");
          setIsLoading(false);
          return;
        }

        const info = extractPdfInfo(clipboardText);

        if (!info) {
          setError("Invalid URL. Not a valid PDF or arXiv URL.");
          setIsLoading(false);
          return;
        }

        let filename = info.filename;

        if (info.arxivId) {
          setStatus("Fetching paper title...");
          const title = await fetchArxivTitle(info.arxivId);
          if (title) {
            filename = `${sanitizeFilename(title)}.pdf`;
            setPaperTitle(title);
          }
        }

        setStatus("Downloading PDF...");

        const tempDir = os.tmpdir();
        const filepath = path.join(tempDir, filename);

        await downloadPdf(info.pdfUrl, filepath);

        if (!fs.existsSync(filepath)) {
          throw new Error("Download failed - file not created");
        }

        const stats = fs.statSync(filepath);
        if (stats.size === 0) {
          fs.unlinkSync(filepath);
          throw new Error("Download failed - empty file");
        }

        setStatus("Opening in GoodNotes...");

        await openInGoodNotes(filepath);

        await showToast({
          style: Toast.Style.Success,
          title: "Added to GoodNotes",
          message: paperTitle || filename.replace(/\.pdf$/, ""),
        });

        await closeMainWindow();
        await popToRoot();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error occurred");
        setIsLoading(false);
      }
    }

    run();
  }, []);

  if (error) {
    // @ts-expect-error Raycast types issue with React 18
    return <Detail markdown={`# Error\n\n${error}`} />;
  }

  // @ts-expect-error Raycast types issue with React 18
  return <Detail isLoading={isLoading} markdown={`# ${status}\n\n${paperTitle ? `**${paperTitle}**` : ""}`} />;
}
