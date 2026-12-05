# ParseFloe multilingual OCR

The browser converter and local MCP v0.2.0 share the same 17-model catalog and pinned `@tesseract.js-data/<code>@1.0.0` LSTM `4.0.0_best_int` files. Upstream language data is Apache-2.0; see [Tesseract language data](https://github.com/tesseract-ocr/tessdata) and [Tesseract.js data packaging](https://github.com/naptha/tessdata/blob/gh-pages/README.md).

| Code | Language | Native label |
| --- | --- | --- |
| eng | English | English |
| fra | French | Français |
| spa | Spanish | Español |
| deu | German | Deutsch |
| ita | Italian | Italiano |
| por | Portuguese | Português |
| nld | Dutch | Nederlands |
| pol | Polish | Polski |
| tur | Turkish | Türkçe |
| ara | Arabic | العربية |
| rus | Russian | Русский |
| ukr | Ukrainian | Українська |
| hin | Hindi | हिन्दी |
| chi_sim | Chinese (Simplified) | 简体中文 |
| chi_tra | Chinese (Traditional) | 繁體中文 |
| jpn | Japanese | 日本語 |
| kor | Korean | 한국어 |

Select a primary language and optionally a second distinct language. MCP uses a single string (e.g. `ara+fra`). English is the default. OCR language selection does not translate documents or change the separately localized UI. Native PDF/Office extraction is distinct from OCR and not restricted to these language models.

## Resource use

Browser language models are served as static same-origin files, loaded when selected and OCR actually runs. The full offline pack includes all models and is opt-in. No file is sent to a conversion server. The MCP tarball/MCPB include only the selected integerized model files and their notices, not duplicate legacy data packages. OCR is executed locally, and the maximum OCR page limit is unchanged. AI hosts may transmit returned extracted text to their model provider.

## Validation

Browser CI exercises image-only synthetic PDFs in all 17 languages and a mixed English/French example, checking actual OCR completion, language metadata, local model requests and absence of external requests. Normalized text error rates are logged as diagnostics, not language-specific accuracy guarantees. MCP CI verifies all models initialize with the network disabled and actual scanned-PDF conversion with English and English/Spanish, including release package tests. These are small smoke tests; recognition fidelity, right-to-left reading order, complex tables, mixed scripts, handwritten or degraded scans and real-device compatibility still need broader benchmarks.

Cloudflare Worker APIs remain unchanged (no OCR).
