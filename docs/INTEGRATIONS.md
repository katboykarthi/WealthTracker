# Optional local reports

Financial tracking works without these tools. **Money → Accounts → Monthly plan** lets you select a month and currency. Choose **Review report export** to see the exact totals. Check the consent box and download the JSON to a private directory outside this repository. Keep it separate from full profile backups.

The export contains a format identifier, month, currency, scale, income, spending after refunds, net cash flow and the optional budget. Amounts use integer hundredths. It excludes transfers, account names, transactions, notes and owner IDs. A client or a local model can still disclose the totals. Use only software you trust.

## Read-only MCP

Use Node.js 22 or later. In the repository root, install the pinned integration dependencies with `npm ci --prefix integrations --ignore-scripts`. Run `npm --prefix integrations test` for the synthetic client and server checks.

Configure a trusted local client to launch `node` with the absolute path to `integrations/server.mjs`. Supply two environment variables to that subprocess.

| Variable | Value |
|---|---|
| `WT_SCOPE` | `monthly:read` |
| `WT_REPORT` | Absolute path to one exported monthly JSON file |

The [stdio transport](https://modelcontextprotocol.io/specification/latest/basic/transports) uses a client-launched process. The operating system user and permission to launch that process with the selected file define the trust boundary. The scope is a required opt-in flag. It is not a password. No network listener, OAuth service or remote multi-user authentication is provided. The [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) client is the only client tested here.

The sole tool, `get_monthly_totals`, takes no arguments. The process validates the file once and keeps one frozen snapshot until exit. There is no write tool. The server logs the timestamp, scope and allow or limit outcome to standard error, excluding report contents. The process allows twelve accepted reads in a rolling minute. Stop it to revoke access and remove the client configuration. A client may retain data it already read.

## Optional local explanation

Use a trusted local Ollama installation with a model already present. Replace the two quoted arguments with the absolute monthly file path and the exact installed model name.

```sh
node integrations/explain.mjs --allow-local-summary "/private/month.json" "installed-model-name"
```

The command prints the totals and generated explanation to the terminal. It checks the local [model list](https://docs.ollama.com/api/tags) before sending the validated report to [generate](https://docs.ollama.com/api/generate). Requests use loopback port 11434, a fixed prompt, no redirects and a 30-second timeout per request. Missing models, cloud-labelled names, advertised remote models and rate limits stop the request. There is no automatic download, fallback or stored key. The local service controls its own processing and logging. Keep it offline if the data must stay on the device.

Only simulated model responses were used in verification. Review the exported numbers separately. No model output changes records.

## Offline shell

The production build generates a scoped service worker from the static asset manifest. The cache stores public app files only. Reloading offline shows a connectivity notice. Sign-in and cloud reads and writes still need a connection. Save pending edits before accepting an update. Browser installation and update prompts depend on the device.
