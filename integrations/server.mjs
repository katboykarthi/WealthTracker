import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readReport, allowRequests } from "./report.mjs";

// Process launch grants one immutable, aggregate snapshot. No MCP parameter
// selects files, owners, commands, URLs or model prompts.
try {
  const scope = process.env.WT_SCOPE;
  if (!scope) throw Error();
  const report = readReport(process.env.WT_REPORT, scope);
  const portfolio = scope === "portfolio:read";
  const server = new McpServer({ name: portfolio ? "wealthtracker-portfolio" : "wealthtracker-month", version: "1.0.0" });
  const allow = allowRequests();
  server.registerTool(portfolio ? "get_portfolio_totals" : "get_monthly_totals", {
    description: portfolio
      ? "Read one portfolio snapshot in hundredths. Gain covers only holdings with known cost. Zero coverage means unknown gain. Realized amounts cover recorded stock sales only."
      : "Read one explicitly exported month. Monetary integers use hundredths of the stated currency.",
    inputSchema: z.strictObject({}),
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true },
  }, async () => {
    const ok = allow();
    console.error(new Date().toISOString(), scope, ok ? "allowed" : "limited");
    return { isError: !ok, content: [{ type: "text", text: ok ? JSON.stringify(report) : "Rate limit reached." }] };
  });
  await server.connect(new StdioServerTransport());
} catch {
  console.error("Report reader unavailable. Check scope and the exported report.");
  process.exitCode = 1;
}
