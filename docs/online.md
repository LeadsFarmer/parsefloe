# ParseFloe Online

The browser converter uses the same pinned upstream WASM engines as the Workers, but runs inside a dedicated browser Web Worker. There is no processing API, no API key and no file upload. The static website serves JavaScript and WASM assets. No third-party CDN is used by the converter.

## Install and use without a connection

The PWA is served from the converter's own scope. On a supported desktop/mobile browser use **Install app** or the browser's install menu; on iOS Safari use Share → Add to Home Screen. Installation alone does not download all engines.

Click **Download offline pack** while connected and keep the page open until **Offline ready** appears. The service worker caches only the static files listed by the build, including the four engines and all 17 OCR language assets. The reported size is uncompressed stored asset size, not actual transfer size. No document or output is written to Cache Storage. Updates use a version-specific cache; close old tabs to activate the new version and verify/download its pack. Storage is subject to browser quotas and eviction. If a browser does not support service workers, online on-device conversion still works.

## Docling.rs lightweight mode

Select **Docling.rs** manually or allow Smart Router to try it when AnyDoc fails. The pinned `docling.rs-wasm@2.3.0` package runs with its web initialization target in a dedicated parsing worker. Markdown uses image placeholders; the JSON includes the native Docling document object and ParseFloe routing metadata. PDF parsing is text-layer only: Docling layout/table ML, ONNX models and Docling OCR are not included. LiteParse + Tesseract remains the scanned-PDF route.

## Local development

Node.js 22 (22.12+).

```bash
cd online
npm install
npm run build
npm run preview -- --host 127.0.0.1
```

Open the URL printed by Vite. Choose Smart Router for automatic local routing, AnyDoc or Docling.rs for Markdown, LiteParse for native PDF text and page metadata, or LiteParse + local OCR for scanned PDFs in 17 selectable languages. Select multiple files or a folder in supported browsers, and export a ZIP containing each successful result and a manifest. Export JSON, Markdown or plain text as applicable. A synthetic PDF sample is generated locally.

## Convert documents in the browser

1. Open [ParseFloe Online](https://leadsfarmer.github.io/parsefloe/online/).
2. Choose files, drag files into the drop area, or choose a folder where the browser supports folder selection.
3. Leave **Smart Router — automatic** selected for automatic routing, or explicitly select AnyDoc, LiteParse native PDF, or LiteParse + local OCR. Choose a primary OCR language and optionally a second distinct language in automatic, comparison or OCR mode.
4. Click **Convert locally**. Files are processed sequentially. Check each file's status and warnings. Cancel stops the active conversion and retains completed outputs.
5. Select a result and switch between text/Markdown and JSON. Download the selected result or, for a batch, choose **Download all ZIP**. Clear resets the selection and results.

Changing the engine or OCR language clears previous results, so export results before changing these settings. A new selection replaces the current batch.

## Quality indicators and engine comparison

Every successful result displays a quality report and includes it in JSON. Choose **Compare engines** for an optional multi-engine review (up to five files, 10 MiB each). The app runs engines sequentially, shows the score, duration and word overlap relative to the suggested output, and lets you select a variant for export. The batch ZIP includes the selected variants; alternate results can be downloaded individually. Read the [exact scoring rules](quality.md). The scores and overlap are not validated accuracy measures.

## Smart Router decisions

| Input or inspection result | Route |
| --- | --- |
| Non-PDF document | AnyDoc, then Docling.rs if conversion fails |
| Readable native PDF | AnyDoc Markdown preferred |
| PDF with pages recommended for OCR, within the OCR cap | Try AnyDoc, then LiteParse + local Tesseract; select OCR only if native unavailable or the v2 preservation guard accepts it |
| OCR recommendation on a PDF beyond the OCR cap, or OCR failure | Keep usable AnyDoc Markdown, else attempt LiteParse native extraction, with a warning |
| AnyDoc PDF conversion failure | OCR fallback for an OCR-required error when eligible; otherwise Docling.rs native text, then LiteParse native extraction if necessary |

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
- OCR is experimental and may be selected automatically by Smart Router (the default), or manually. LiteParse supplies page rasters to a local Tesseract.js worker, one page at a time. Language models are downloaded only when used, unless you explicitly download the complete offline pack; all assets are served by the site. No OCR model or document is sent to a third-party service. Scanned or encrypted files can still fail; LiteParse marks output incomplete.
- The PWA supports an opt-in offline asset pack in supported browsers. Real-device Safari/iPhone installation, cache persistence and offline behavior still require dedicated validation.

The Pages workflow builds the static site and runs Chromium smoke tests with native PDF, CSV, a synthetic image-only PDF, a padded native PDF above 6 MiB, JSON export, the 50 MiB rejection threshold, default automatic routing, a mixed batch with duplicate names and an empty file, ZIP contents and manifest, and network request restrictions before publishing. See [CI runs](https://github.com/LeadsFarmer/parsefloe/actions).

The previous [validated browser run on December 5, 2026](https://github.com/LeadsFarmer/parsefloe/actions/runs/47548904140) completed both the browser smoke tests and deployment. English OCR recognition is tested with a synthetic image-only PDF. French model support is included, but dedicated French recognition accuracy tests, exact 50 MiB conversion, full batch-capacity and real-device Safari/iPhone tests remain outstanding.

## Docling and offline verification

The [Docling and PWA workflow](https://github.com/LeadsFarmer/parsefloe/actions/runs/47552879971) passed on December 5, 2026: four router unit tests, real Docling native PDF and CSV conversions, and a Chromium offline reload followed by native PDF conversion, Docling CSV conversion and English OCR while the network was disabled. The release's static offline pack contained 42 assets totaling 89.7 MiB uncompressed. The cache check verified static assets only. Real-device installation on Safari/iPhone, French OCR accuracy and maximum-size inputs still need dedicated validation. The [Worker CI](https://github.com/LeadsFarmer/parsefloe/actions/runs/47552880047) also passed; the Cloudflare Workers are unchanged.

The automatic quality guard checks Docling.rs once when AnyDoc returns severe corruption indicators. The initial result is kept unless the alternate clears the severe issue and improves the heuristic by at least 15 points without an unresolved OCR flag. The memory budget covers all retained comparison variants.

[Smart Router v2](router-v2.md) records bounded native-word and ordered-word retention checks in `routing.ocrGuard` when both native and OCR results are available. Compare engines can display the OCR alternative when automatic routing ran OCR but retained native text. Review warnings; a native selection does not prove scanned content was recovered.

See the [multilingual OCR catalog](ocr-languages.md) for all 17 codes. The browser interface is available in eight languages, independently of the 17 OCR models. RTL and complex-script reading order and recognition quality vary; verify extracted text before relying on it.

[Internationalization](i18n.md) documents the locale selector, preference persistence, Arabic RTL and static localized tool pages.
