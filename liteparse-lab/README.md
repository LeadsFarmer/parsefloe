# ParseFloe LiteParse Worker

An independent experimental Cloudflare Worker for native PDF text extraction with LlamaIndex LiteParse WASM. OCR is disabled; results are marked incomplete.

[![Deploy LiteParse to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/LeadsFarmer/parsefloe/tree/main/liteparse-lab)

Choose a unique runtime secret `API_TOKEN` during setup. Generate a value with `openssl rand -hex 32`; the template placeholder is rejected. If necessary add the secret in Worker Settings after deployment. See the [deployment guide](https://github.com/LeadsFarmer/parsefloe/blob/main/docs/deploy.md).

Manual deployment (Node.js 22): `npm install`, `npm run build`, `npm run deploy`, then `npx wrangler secret put API_TOKEN`. Use the reported Worker URL with `POST /parse` and bearer authentication. `GET /health` is public. The input limit is 5 MiB. Cloudflare plan CPU and memory limits apply. Not production-ready.

MIT for integration code; upstream dependencies retain their own licenses.
