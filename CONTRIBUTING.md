# Contributing to ParseFloe

We welcome reproducible bug reports, parser compatibility fixes, benchmark fixtures with redistribution permission, documentation improvements and experiments with lightweight OCR.

1. Fork the repository and create a feature branch.
2. Run `npm install`, `npm test` and `npm run build`.
3. If you change LiteParse, install and build inside `liteparse-lab`.
4. Run the synthetic PDF benchmark with both Workers running locally if your change affects extraction.
5. Open a pull request explaining the change, limitations and tests.

Never attach private documents, API tokens or production configuration. Please use synthetic examples or files explicitly licensed for redistribution. Contributions to upstream parsers should be submitted to the upstream projects where appropriate.
