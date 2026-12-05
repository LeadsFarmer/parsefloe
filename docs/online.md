# ParseFloe Online

The browser converter uses the same pinned upstream WASM engines as the Workers, but runs inside a dedicated browser Web Worker. There is no processing API, no API key and no file upload. The static website serves JavaScript and WASM assets. No third-party CDN is used by the converter.

## Local development

Node.js 22 (22.12+).

```bash
cd online
npm install
npm run build
npm run preview -- --host 127.0.0.1
```

Open the URL printed by Vite. Choose AnyDoc for Markdown or LiteParse for native PDF text and page metadata. Export JSON, Markdown or plain text as applicable. A synthetic PDF sample is generated locally.

## Safety and limitations

- 5 MiB input limit; LiteParse configured for up to 50 pages.
- A Web Worker isolates parsing from the UI; cancellation and a 90-second deadline terminate the worker.
- Input and results are held in memory; no persistent file storage, analytics or document upload.
- Output is rendered as plain text, never interpreted as HTML. No remote resources are needed for parsing.
- The initial engine download consumes static hosting bandwidth. Devices vary in available memory and CPU.
- OCR is disabled. Scanned and encrypted documents may fail. LiteParse marks output incomplete.
- Offline/PWA support and wider browser and device compatibility testing are future work.

The Pages workflow builds the static site and runs Chromium smoke tests with a synthetic PDF, CSV, JSON export and an outbound request check before publishing. See [CI runs](https://github.com/LeadsFarmer/parsefloe/actions).
