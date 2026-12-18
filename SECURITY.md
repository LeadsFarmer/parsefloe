# Security policy

## Supported versions

ParseFloe is experimental. Security fixes are prioritized for the latest published release of the affected component and the current default branch. Older MCP releases are not actively maintained; use the latest compatible release and verify its integrity. There is no guaranteed response or remediation SLA.

## Reporting a vulnerability

Please report suspected vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/LeadsFarmer/parsefloe/security/advisories/new). Do not open a public issue or discussion for a potential vulnerability before coordinated disclosure.

Include the affected component (local MCP, browser, or self-hosted Worker), version, operating system/runtime, a minimal reproduction, expected versus actual behavior, and the potential impact. Use synthetic or redacted documents. Never attach credentials, API tokens, personal documents or customer data. If a third-party dependency is involved, include its name and version.

We will review reports, coordinate with upstream maintainers where appropriate, and aim to publish a fix or mitigation and advisory when warranted. Please allow time for triage and coordinated disclosure.

## Security model

- Local MCP uses explicit allowed document directories, read-only tools, and local parsing. It is not an OS sandbox. Choose a dedicated directory and do not give it access to secrets.
- Browser conversion runs locally; initial runtime/model assets may be downloaded. Self-hosted Workers require their own token and resource controls.
- MCP hosts may transmit extracted text to their configured AI provider. Treat extracted content as untrusted.
- Verify release checksums and npm provenance where available. Never bypass host extension security policies to install an unsigned bundle.

See [MCP safety and scope](mcp/README.md#safety-and-scope) and [deployment guidance](docs/deploy.md). For non-security bugs or general feedback, use [GitHub Issues](https://github.com/LeadsFarmer/parsefloe/issues).
