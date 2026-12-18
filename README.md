# PDF Toolkit

A mobile-first Progressive Web App (PWA) built with React and Vite for processing PDFs and images entirely in your browser. **100% client-side — no backend, no data uploaded anywhere.**

## Features

1. **Images → PDF**: Pick multiple images (JPG, PNG, WebP, HEIC), reorder with touch/drag, rotate 90°, choose page size (A4, Letter, Fit to image), orientation, margins, and quality. Download or share the resulting PDF.
2. **Image Resize**: Resize images by width/height (with aspect ratio lock), percentage, or target file size in KB (using binary search on JPEG/WebP quality). Export as JPG, PNG, or WebP, download single files or all as a ZIP.
3. **PDF Compress**: Render PDF pages at adjustable scales and JPEG quality using `pdfjs-dist`, rebuilding a compressed PDF with `pdf-lib`. Includes memory cleanup and before/after size comparison.
4. **PWA**: Installable on iOS/Android, works offline via service worker caching.

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)

### Run Locally
```powershell
cd pdf-toolkit
npm install
npm run dev
```
Then open `http://localhost:5173` in your browser.

### Build for Production
```powershell
npm run build
```
The production-ready static files will be in `pdf-toolkit/dist/`.

### Deploy

#### Vercel
1. Install Vercel CLI: `npm i -g vercel`
2. Run `vercel` inside `pdf-toolkit/` and follow the prompts.
*(Alternatively, connect your repository to Vercel and set Root Directory to `pdf-toolkit`.)*

#### Netlify
1. Drag and drop the `pdf-toolkit/dist` folder into [Netlify Drop](https://app.netlify.com/drop).
*(Or connect your repository with build command `npm run build` and publish directory `pdf-toolkit/dist`.)*
