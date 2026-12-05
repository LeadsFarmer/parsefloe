# Extraction indicators and engine comparison

ParseFloe Quality v1.0 is a **reference-free heuristic**, not measured character/word accuracy, calibrated confidence, or a completeness guarantee. It cannot verify tables, reading order, facts, missing text or OCR correctness without ground truth.

## Indicator rules

Start at 100 and subtract the applicable penalties (clamped at zero). Analyze up to 120,000 UTF-16 code units, using the beginning and end of long outputs. Normalize Unicode and remove common Markdown image/link wrappers and comments before measuring.

| Signal | Penalty |
| --- | ---: |
| At least two replacement/control characters and >=2% of visible characters affected | 60 |
| Other replacement/control characters | 12 |
| No Unicode letters or numbers | 25 |
| At least 30% repeated long lines, where a line repeats at least four times | 15 |
| OCR recommended but native/insufficient OCR returned | 45 |
| OCR calls failed (when the coverage penalty does not apply) | 40 |
| OCR used, with recognition unverified | 10 |

A high-risk flag means an explicit severe signal, not a statistical failure probability. Missing inspection metadata is displayed as unknown, not zero OCR-needed pages. No penalty is applied simply for short output; natural repetitions and control characters can cause false positives. OCR counters count calls, not verified per-page coverage.

## Automatic mode

Normal routing is unchanged for readable output. If AnyDoc returns substantial damaged-text indicators, Smart Router tries Docling.rs once. It switches only if the alternate has no severe text indicator or unresolved OCR flag and improves the score by at least 15 points. If that check fails, the primary result is retained with a warning. Scanned PDFs continue to prefer LiteParse + Tesseract. This is a conservative quality guard, not a guarantee of choosing the most faithful parser.

## Compare engines

Choose the optional comparison mode to process up to five files, each up to 10 MiB. Per file, run Smart Router, then each applicable native parser that was not selected by it (AnyDoc and Docling.rs, plus LiteParse for PDFs). A scanned PDF can compare its automatic OCR result with native outputs; native results can miss scanned pages. Each run uses a separate worker and is sequential. Engine failures remain visible. Manual selection changes the exported result. Time includes initialization and automatic routing, not isolated parser CPU.

The word overlap column is multiset Jaccard against the suggested output, computed on sampled normalized Unicode word/number tokens. It ignores order, layout and meaning; disagreement is not proof of an error. The automatic route remains suggested unless the conservative severe-damage rule identifies an improvement. If automatic routing fails, review the available results.

The quality report and comparison summary are in the JSON export; the batch manifest records these for the chosen variant. ZIP archives include the currently selected result for each successful file, not all alternatives. The 64 MiB retained-output budget also covers retained comparison alternatives. Compare smaller batches if needed. No document, score or extracted text is transmitted to a server.

## Verification

Run the pure unit tests with `cd online && node --test quality.test.mjs router.test.mjs`, or inspect the Pages browser workflow for real PDF comparison, variant selection, exports and offline checks. The score is not calibrated; future benchmark work must compare extraction against a licensed ground-truth corpus.


The [quality and comparison workflow](https://github.com/LeadsFarmer/parsefloe/actions/runs/47554640295) passed its build and browser test job on December 5, 2026: 11 router/quality unit tests, real native-PDF comparisons with AnyDoc, Docling.rs and LiteParse, alternative JSON download, batch manifest and network checks, and offline CSV comparison. The [Worker tests](https://github.com/LeadsFarmer/parsefloe/actions/runs/47554640335) also passed. These checks verify functionality, not the accuracy of the heuristic. The release's offline pack is 89.8 MiB uncompressed.

The separate [browser reference benchmark](benchmarks.md) evaluates a seven-fixture synthetic corpus with actual normalized text edit rates. It records the heuristic score for comparison, but does not calibrate or validate it as an accuracy predictor.

## Smart Router v2 OCR guard

The reference-free Quality v1.0 indicator is unchanged. The separate [v2 acceptance policy](router-v2.md) uses bounded normalized-word retention and longest-common-subsequence checks on competing native and OCR outputs. It can preserve the native result despite an OCR recommendation; the quality warning about possible missing scanned content remains visible. This is not ground truth or calibrated accuracy.
