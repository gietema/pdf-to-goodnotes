# PDF to GoodNotes

A [Raycast](https://raycast.com) extension that lets you quickly add PDFs to GoodNotes with a single keyboard shortcut. Just copy an arXiv URL or any PDF link, trigger the command, and the PDF opens in GoodNotes automatically.

## Features

- **One-step workflow**: Copy URL → trigger shortcut → PDF opens in GoodNotes
- **arXiv support**: Automatically fetches paper titles from arXiv API for proper naming
- **Any PDF URL**: Works with direct PDF links from any website
- **Smart naming**: PDFs are named with the actual paper title, not just the ID

## Supported URLs

- `https://arxiv.org/abs/2410.06940` - arXiv abstract pages
- `https://arxiv.org/pdf/2410.06940` - arXiv PDF pages
- Any direct `.pdf` URL

## Installation

1. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/pdf-to-goodnotes.git
   cd pdf-to-goodnotes
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Import to Raycast:
   ```bash
   npm run dev
   ```

4. (Optional) Assign a hotkey in Raycast Settings → Extensions → PDF to GoodNotes

## Usage

1. Copy an arXiv URL or PDF link to your clipboard
2. Open Raycast and search for "Add to GoodNotes" (or use your assigned hotkey)
3. The PDF downloads and opens in GoodNotes automatically

## Requirements

- macOS
- [Raycast](https://raycast.com)
- [GoodNotes](https://www.goodnotes.com)

## Development

```bash
# Install dependencies
npm install

# Start development mode
npm run dev

# Build for production
npm run build

# Lint
npm run lint
```

## License

MIT
