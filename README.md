# ParseFloe

![ParseFloe: documents in, structured text out](assets/parsefloe-banner.svg)

[![CI](https://github.com/LeadsFarmer/parsefloe/actions/workflows/ci.yml/badge.svg)](https://github.com/LeadsFarmer/parsefloe/actions/workflows/ci.yml) ![MIT License](https://img.shields.io/badge/license-MIT-15803d) ![Status](https://img.shields.io/badge/status-experimental-f59e0b)

**Documents in. Structured text out.**

Lightweight, self-hostable document parsing for edge runtimes.

An experimental open-source project exploring document-to-Markdown conversion and PDF text extraction on Cloudflare Workers using WebAssembly, without a dedicated document-processing server.

Built by [ScaleMesh](https://scalemesh.org). Part of the [LeadsFarmer developer portfolio](https://github.com/LeadsFarmer).

## Try ParseFloe Online

[**Open the free browser converter →**](https://leadsfarmer.github.io/parsefloe/online/)

Choose a file, convert it locally and download Markdown, text or JSON. AnyDoc and LiteParse run in a Web Worker; no server or account is required. The initial parser downloads come from the static site. The browser accepts files up to 50 MiB. Experimental local OCR for scanned PDFs supports English and French (up to 20 pages), and extraction quality depends on the document and device. The Cloudflare Worker API remains limited to 5 MiB and has no OCR.

See [browser architecture and local development](docs/online.md).

## Deploy to Cloudflare

Deploy either engine into your own Cloudflare account. The two Workers are independent.

| Engine | Deploy |
| --- | --- |
| **AnyDoc** — document detection and Markdown conversion | [![Deploy AnyDoc to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/LeadsFarmer/parsefloe) |
| **LiteParse** — PDF native-text extraction (OCR disabled) | [![Deploy LiteParse to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/LeadsFarmer/parsefloe/tree/main/liteparse-lab) |

Cloudflare imports the selected public GitHub project, configures Workers Builds and deploys to your account. Set a unique runtime secret `API_TOKEN` during setup (generate it with `openssl rand -hex 32`). If the setup form does not configure the runtime secret, add it afterwards in the Worker dashboard. The example value is deliberately rejected by both engines.

The Worker uses a public `workers.dev` URL by default; document processing requires the bearer token. See the [deployment guide](docs/deploy.md) for authentication checks, manual deployment and plan limitations.

## Why ParseFloe?

Document ingestion is a common bottleneck in RAG, knowledge bases and agent workflows. ParseFloe explores a small HTTP integration layer that lets developers reuse existing WebAssembly parsers on edge infrastructure, with explicit limitations and no separate parsing server.

## What is included

| Engine | Purpose | Status |
| --- | --- | --- |
| AnyDoc WASM | Detect document formats and convert documents into Markdown | Experimental |
| LiteParse WASM | Extract native PDF text and inspect pages for potential OCR needs | Experimental, OCR disabled |

This repository contains the Worker and browser integration layers, not a new parser implementation. The actual parsing is provided by [Firecrawl AnyDoc](https://www.npmjs.com/package/@firecrawl/anydoc-wasm) and [LlamaIndex LiteParse](https://www.npmjs.com/package/@llamaindex/liteparse-wasm). Their packages retain their own licenses.

## Architecture

```mermaid
flowchart LR
  A[Raw document bytes] --> B[Authenticated Worker]
  B --> C[Validate size and input]
  C --> D[WASM parsing engine]
  D --> E[JSON result]
  D --> F[OCR required or parsing error]
```

The main Worker uses an injectable parser interface, bearer-token authentication, a streamed 5 MiB input limit, and JSON responses with caching disabled. The LiteParse experiment is a separate Worker with native-text extraction and per-page complexity inspection.

## Quick start: AnyDoc

Requirements: Node.js 22, npm.

```bash
git clone https://github.com/LeadsFarmer/parsefloe.git
cd parsefloe
npm install
npm test
npm run build
npx wrangler dev --local --port 8787 --var API_TOKEN:local-test-only
```

Use a document you have permission to process. The example token is for local development only.

```bash
curl -fsS http://localhost:8787/health

curl -fsS http://localhost:8787/detect \
  -H 'Authorization: Bearer local-test-only' \
  -H 'Content-Type: application/octet-stream' \
  --data-binary @sample.pdf

curl -fsS http://localhost:8787/parse?format=pdf \
  -H 'Authorization: Bearer local-test-only' \
  -H 'Content-Type: application/pdf' \
  --data-binary @sample.pdf
```

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /health | Check parser initialization |
| POST | /detect | Detect input format |
| POST | /parse | Convert raw document bytes to Markdown |

The optional format hint accepts pdf, doc, docx, ppt, pptx, xls, xlsx, odt, ods, odp, rtf, epub and csv. This is the handler's accepted hint list, not a guarantee of extraction quality or compatibility for every file.

If the parser reports a page requiring OCR, the Worker returns HTTP 422 with an explicit `ocr_required` response rather than pretending extraction succeeded.

## LiteParse experiment

```bash
cd liteparse-lab
npm install
npm run build
npx wrangler dev --local --port 8789 --var API_TOKEN:local-test-only
```

```bash
curl -fsS http://localhost:8789/parse \
  -H 'Authorization: Bearer local-test-only' \
  -H 'Content-Type: application/pdf' \
  --data-binary @sample.pdf
```

The experimental response includes native text, page information, complexity and OCR recommendations. OCR is disabled, extraction is marked incomplete, and a 50-page limit is configured. Do not treat the output as verified full-document extraction.

## Try it with a reproducible sample

Generate a synthetic PDF with no external downloads or customer data:

```bash
npm run sample:pdf
```

Start both local Workers as described above, then run `npm run benchmark` from the repository root. The script validates expected text, performs a warm-up and measures five sequential HTTP requests per engine. See [benchmark methodology](docs/benchmarks.md) and [CI runs](https://github.com/LeadsFarmer/parsefloe/actions) for actual results. This is a smoke benchmark, not a general performance claim.

## Roadmap

- [x] Initial synthetic native-text PDF fixture and reproducible smoke benchmark.
- [ ] Broader benchmarks with scanned, mixed-content and multi-page documents.
- Better detection of scanned and mixed-content documents.
- [x] Experimental browser OCR with locally hosted Tesseract.js (English/French).
- Explore lightweight OCR strategies within edge runtime limits.
- Add integration tests for real documents and compare extraction quality and resource usage.
- Harden deployment guidance, privacy and resource controls.

## Security and deployment

This is a research prototype, not a production-ready public document service. CI runs unit tests, dry-run builds and a local smoke benchmark; it does not deploy. The Worker configurations enable workers.dev for user-owned deployments and disable preview URLs. Parsing fails closed until a non-placeholder API_TOKEN is set. The public health endpoint does not expose document data. Consider Cloudflare Access or rate limits for additional protection. Do not upload confidential documents to shared environments.

## Contributing

Issues and pull requests are welcome, especially reproducible parser failures, test fixtures with clear redistribution rights and benchmark results. Please remove private documents and credentials from reports.

## License

MIT for the integration code in this repository. Upstream parsing engines and dependencies are governed by their respective licenses.
