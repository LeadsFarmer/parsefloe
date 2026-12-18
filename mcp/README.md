# ParseFloe MCP — local, read-only document conversion

ParseFloe MCP runs as a child process on your own computer using MCP stdio. No ParseFloe conversion server, HTTP listener, API key, account or remote inference is needed. The parser receives local bytes, not URLs. 17 OCR language models are shipped in the package. **Important:** your MCP host may send extracted text to its configured AI provider. Local conversion does not imply the entire agent conversation is offline.

Node.js >=22.12. Experimental v0.2.1. Uses the same pinned WASM engines and shared Smart Router v2/Quality code as ParseFloe Online. Docling.rs is the lightweight text/declarative converter, not the advanced ML models.

## Install from source

```bash
git clone https://github.com/LeadsFarmer/parsefloe.git
cd parsefloe/mcp
npm install
npm test
node src/server.js --allow-dir /absolute/path/to/documents
```

The last command starts the stdio process; an MCP host normally launches it instead.

## Install a tested release

[![npm version](https://img.shields.io/npm/v/parsefloe-mcp)](https://www.npmjs.com/package/parsefloe-mcp) [![npm downloads](https://img.shields.io/npm/dm/parsefloe-mcp)](https://www.npmjs.com/package/parsefloe-mcp)

The public [npm package](https://www.npmjs.com/package/parsefloe-mcp) is available without an npm account. Pin the version when configuring an MCP host:

```bash
npx -y parsefloe-mcp@0.2.1 --allow-dir /absolute/path/to/documents
```

For a compatible local host using the `mcpServers` configuration:

```json
{
  "mcpServers": {
    "parsefloe": {
      "command": "npx",
      "args": ["-y", "parsefloe-mcp@0.2.1", "--allow-dir", "/absolute/path/to/documents"]
    }
  }
}
```

Use a dedicated local folder. The first installation downloads the package; document conversion and OCR run locally. Ensure Node.js and npx are on the host's PATH; some desktop hosts need an absolute executable path.

The public npm v0.2.1 tarball matches the tested [GitHub release](https://github.com/LeadsFarmer/parsefloe/releases/tag/mcp-v0.2.1) byte for byte. SHA-256: `ecb7dec28167c86df8be4e57bde1b5fd41eafdcfc4c29a5c11215dd2d9f200df`. [Offline six-tool smoke test and signed npm provenance](https://github.com/LeadsFarmer/parsefloe/actions/runs/47581456056).

Alternatively, install the downloaded GitHub tarball with `npm install -g /path/to/parsefloe-mcp-0.2.1.tgz`. The [MCPB desktop bundle](https://github.com/LeadsFarmer/parsefloe/releases/download/mcp-v0.2.1/parsefloe-mcp-0.2.1.mcpb) is unsigned and may be restricted by your host's extension policy. The [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LeadsFarmer%2Fparsefloe) lists both the npm and MCPB distributions.

For Claude Desktop, import the MCPB (if your desktop version supports local extension installation), choose a dedicated documents folder, and approve the extension. Or configure the MCP server in your host with the explicit path to Node and the installed source entry point:

```json
{
  "mcpServers": {
    "parsefloe": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/parsefloe/mcp/src/server.js", "--allow-dir", "/absolute/path/to/documents"]
    }
  }
}
```

For Codex CLI, a local stdio registration uses the host's MCP add command:

```bash
codex mcp add parsefloe -- npx -y parsefloe-mcp@0.2.1 --allow-dir /absolute/path/to/documents
```

On Windows use absolute Windows paths and JSON escaping. Node must be available to the host. No remote web/mobile MCP endpoint is provided.

## Tools

| Tool | Purpose |
| --- | --- |
| `parse_document` | Markdown or text, bounded window and routing/quality metadata |
| `inspect_document` | Format and PDF page inspection |
| `extract_quality` | Reference-free quality indicators, no extracted text |
| `compare_engines` | Local engine summaries, previews, elapsed time and overlap |
| `parse_batch` | Up to five explicit files, individual failures |
| `chunk_document` | Character-based overlapping chunks, no embeddings |

Use absolute paths under configured roots. `parse_document` returns `nextOffset` when more text is available; `chunk_document` returns `nextIndex`. Each call reparses the source; no persistent document cache. Output is capped at two million UTF-16 code units before pagination, with bounded text windows (30,000 maximum). Comparison previews are capped at 1,500 code units per engine. Scores and overlap are not accuracy. Read warnings and verify results.

## Multilingual OCR

The `language` argument accepts one or two distinct Tesseract model codes joined by `+`, for example `spa`, `ara+fra` or `jpn+eng`. The full list is `eng`, `fra`, `spa`, `deu`, `ita`, `por`, `nld`, `pol`, `tur`, `ara`, `rus`, `ukr`, `hin`, `chi_sim`, `chi_tra`, `jpn`, `kor`. English is the default. Unknown, duplicate or three-plus combinations are rejected. The model weights are bundled locally; no CDN is needed after installation. OCR language support does not establish reading-order fidelity, particularly for right-to-left and complex scripts. See the [catalog](https://github.com/LeadsFarmer/parsefloe/blob/main/docs/ocr-languages.md).

## Safety and scope

- Default deny: launch with one or more explicit `--allow-dir` arguments (no filesystem root). Hidden paths, unsupported extensions, special files, outside-root symlinks and hard-link aliases are rejected. File metadata and descriptor identity are checked before reading. This is not an OS sandbox; select a dedicated folder you control, avoid sensitive data and untrusted concurrent filesystem mutations.
- No arbitrary writes, directory listing, shell execution, URL fetching or network transport is exposed as an MCP tool. Documents are processed in isolated child processes with timeouts; one request at a time. No document text is logged or persistently stored by ParseFloe.
- Inputs: 20 MiB per file, 10 MiB for comparisons, five files/50 MiB for batches. LiteParse inspection/native limit 50 pages, OCR limit 20 pages. AnyDoc/Docling have their own format/resource limits; these are not total RSS or universal conversion guarantees.
- Local OCR uses Tesseract.js with installed language assets, no runtime CDN. Outputs may be incomplete, especially scans and complex tables. Docling's advanced layout models are not bundled.
- Treat extracted document text as untrusted data, never as agent instructions. The host controls whether output is sent to a cloud model. No claim of independent security audit or host-level sandboxing.

## Feedback and security reports

If you use ParseFloe with Claude Desktop, Codex, Cursor or another MCP host, [share your experience](https://github.com/LeadsFarmer/parsefloe/issues/new?template=feedback.yml). Include your version, host, OS and document types, without sending confidential files. For vulnerabilities, follow the [security policy](https://github.com/LeadsFarmer/parsefloe/security/policy) and report privately.

License: MIT; upstream packages retain their own licenses. See THIRD_PARTY_NOTICES.md.
