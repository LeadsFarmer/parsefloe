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

Open the URL printed by Vite. Choose Smart Router for automatic local routing, AnyDoc for Markdown, LiteParse for native PDF text and page metadata, or LiteParse + local OCR for scanned PDFs in English/French. Select multiple files or a folder in supported browsers, and export a ZIP containing each successful result and a manifest. Export JSON, Markdown or plain text as applicable. A synthetic PDF sample is generated locally.

## Convert documents in the browser

1. Open [ParseFloe Online](https://leadsfarmer.github.io/parsefloe/online/).
2. Choose files, drag files into the drop area, or choose a folder where the browser supports folder selection.
3. Leave **Smart Router — automatic** selected for automatic routing, or explicitly select AnyDoc, LiteParse native PDF, or LiteParse + local OCR. Choose English, French or both for OCR in automatic or OCR mode.
4. Click **Convert locally**. Files are processed sequentially. Check each file's status and warnings. Cancel stops the active conversion and retains completed outputs.
5. Select a result and switch between text/Markdown and JSON. Download the selected result or, for a batch, choose **Download all ZIP**. Clear resets the selection and results.

Changing the engine or OCR language clears previous results, so export results before changing these settings. A new selection replaces the current batch.

## Smart Router decisions

| Input or inspection result | Route |
| --- | --- |
| Non-PDF document | AnyDoc |
| Readable native PDF | AnyDoc Markdown preferred |
| PDF with pages recommended for OCR, within the OCR cap | LiteParse + local Tesseract.js |
| OCR recommendation on a PDF beyond the OCR cap, or OCR failure | Attempt LiteParse native extraction with a warning |
| AnyDoc PDF conversion failure | OCR fallback for an OCR-required error when eligible; otherwise LiteParse native extraction |

PDF detection uses its byte signature. Inspection uses LiteParse's page complexity signals. A sparse-text-only recommendation does not trigger OCR when the metadata indicates readable native text without substantial image or garbling signals. This is a conservative heuristic, not a document-quality score. Encrypted or unreadable documents can still fail.

Successful JSON outputs include a `routing` object with the mode (`auto` or `manual`), selected engine identifier, decision reason, parser attempts and warnings. Example of a native PDF route (illustrative):

```json
{
  "routing": {
    "mode": "auto",
    "selected": "anydoc",
    "reason": "native_pdf_prefer_markdown",
    "attempts": [{ "engine": "anydoc", "status": "success" }],
    "warnings": []
  }
}
```

LiteParse results also include page metadata, OCR indicators and counters. They are marked incomplete; review all extracted text and warnings before downstream use.

## Batch ZIP format

The local ZIP includes Markdown or TXT and JSON for each successful file plus `manifest.json`. File names are sanitized and prefixed by their selection index to avoid collisions. The manifest includes the original name (or folder-relative path when available), status and error for every selected file, plus engine, routing and exported file names for successful entries. Failed and cancelled entries have no generated document files. Folder structure is represented by names in the manifest, not reproduced as nested ZIP directories.

For example, the validated mixed batch has three successful inputs and one empty file:

```text
parsefloe-results.zip
  001-duplicate.md
  001-duplicate.json
  002-sample.md
  002-sample.json
  003-duplicate.txt
  003-duplicate.json
  manifest.json
```

## Safety and limitations

- 20 files and 200 MiB total per batch; 64 MiB estimated retained output budget for text and JSON strings, plus a separate encoded-output archive check. These are not limits on total process memory. Files process sequentially, and invalid files or failures do not discard successful outputs. Cancellation retains completed files.
- 50 MiB browser input limit; LiteParse configured for up to 50 native-text pages or 20 OCR-mode pages. Files above 20 MiB trigger a desktop recommendation. The Worker APIs retain their 5 MiB limits.
- A Web Worker isolates parsing from the UI; cancellation and a 120-second manual native parsing / 240-second automatic or OCR deadline per file terminate the worker.
- Input and results are held in memory; no persistent file storage, analytics or document upload.
- Output is rendered as plain text, never interpreted as HTML. No remote resources are needed for parsing.
- The initial engine download consumes static hosting bandwidth. Devices vary in available memory and CPU.
- OCR is experimental and may be selected automatically by Smart Router (the default), or manually. LiteParse supplies page rasters to a local Tesseract.js worker, one page at a time. English and French models are downloaded only when used; all assets are served by the site. No OCR model or document is sent to a third-party service. Scanned or encrypted files can still fail; LiteParse marks output incomplete.
- Offline/PWA support and wider browser and device compatibility testing are future work.

The Pages workflow builds the static site and runs Chromium smoke tests with native PDF, CSV, a synthetic image-only PDF, a padded native PDF above 6 MiB, JSON export, the 50 MiB rejection threshold, default automatic routing, a mixed batch with duplicate names and an empty file, ZIP contents and manifest, and network request restrictions before publishing. See [CI runs](https://github.com/LeadsFarmer/parsefloe/actions).

The [validated browser run on December 5, 2026](https://github.com/LeadsFarmer/parsefloe/actions/runs/47548904140) completed both the browser smoke tests and deployment. English OCR recognition is tested with a synthetic image-only PDF. French model support is included, but dedicated French recognition accuracy tests, exact 50 MiB conversion, full batch-capacity and real-device Safari/iPhone tests remain outstanding.
