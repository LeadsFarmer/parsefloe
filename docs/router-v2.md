# Smart Router v2.0 — conservative OCR acceptance

## Motivation

The first [DP-Bench pilot](benchmarks/external/report.json) compared 20 fixed pages. The original router improved eight pages versus AnyDoc, tied eleven, and degraded one. In the largest regression, native extraction returned 223 normalized words, OCR returned 231, and the reference contained 224. Similar counts alone did not establish fidelity. The exact cause is not established by these metrics.

## Policy (frozen before validation)

For a PDF whose inspection recommends OCR, try native AnyDoc Markdown, then LiteParse + local Tesseract if the document is within the existing 20-page OCR cap. If native extraction is unavailable, use successful OCR as before. If both succeed, compare normalized Unicode word/number sequences locally:

- Require successful OCR calls, no reported failed calls, and no unresolved recommended-page coverage in the available indicators; this is not independently verified coverage.
- Reject substantial OCR text corruption.
- If native text is usable, require at least 85% of native word occurrences retained, 80% of native words retained in order (longest common subsequence), and OCR length of at least 85% of native word count.
- Keep native Markdown if OCR adds no new normalized words, introduces repeated-line warnings or exceeds the comparison budget.
- Allow clean completed OCR to replace severely corrupted native text; the output still requires review.
- Preserve native output with an explicit warning when OCR fails or exceeds the page limit. If neither candidate is usable, attempt native LiteParse or report the failure.

The exact token comparison is bounded to 4,096 words and 240,000 UTF-16 code units per candidate. LCS uses linear working memory and bounded quadratic time. When the comparison is too large, keep native Markdown with a warning instead of pretending the comparison succeeded. This is a risk-control heuristic, not a measure of truth, layout, or correctness. There is no guarantee of better extraction, and real scanned/mixed documents can still be incomplete. Compare engines exposes the OCR alternative when auto tried OCR and kept native. JSON routing includes version, decision reason, candidate counts and retention indicators; no text is copied into guard metadata.

The separate Quality v1.0 score is unchanged. Manual engine selection, file limits, browser-only processing and the Cloudflare Worker APIs are unchanged.

## Independent validation protocol

Compare the frozen v1 build at commit `320990da9dfc33887861f75e5fdd1966730a0f43`, AnyDoc alone, and v2 on the same local Chromium runner for each split. The original 20-page pilot is a development set. The separate [holdout manifest](../online/benchmarks/external/dp-bench-holdout.json) takes sorted source positions 10, 20, …, 200 of the same pinned 200-page DP-Bench mirror, fixed before running; no overlap with pilot positions 5, 15, …, 195. This is a systematic disjoint sample, not a representative random test, and related document types can occur in both splits. No OmniDocBench data is used.

Three modes × twenty pages = 60 measured cases per split, one trial per case, no warm-up, rotated mode order, fresh workers. Both versions use pinned top-level dependencies and the same browser build and runner within each split; transitive npm resolution can vary. Report includes all outcomes, normalized reference metrics, timings, route decisions and paired deltas. Only metrics/hashes and source IDs are stored; no reference or extracted document text is published.

Do not tune against the holdout and then present it as independent validation. Deploy v2 only after successful unit/browser/offline/worker tests and review of paired results. If the holdout regresses, retain v1 in production and report the regression.
