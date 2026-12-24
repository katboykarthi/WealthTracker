import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { explain } from "./explain.mjs";
import { allowRequests, readReport } from "./report.mjs";

const sample = { format: "wealthtracker-month-v1", month: "2024-02", scale: 2, currency: "INR",
  incomeMinor: 3000, expenseMinor: 200, netMinor: 2800, budgetMinor: null };

test("one authorized immutable monthly scope over MCP stdio", async t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "wt-month-"));
  const file = path.join(dir, "month.json");
  const write = data => writeFileSync(file, JSON.stringify(data));
  t.after(() => { unlinkSync(file); rmdirSync(dir); });
  for (const input of [{ ...sample, id: "private" }, { ...sample, netMinor: 1 }, { ...sample, month: "2024-13" },
    { ...sample, currency: "prompt" }, { owner: "unrelated backup" }]) {
    write(input);
    assert.throws(() => readReport(file));
  }
  write(sample);
  const connect = async scope => {
    const client = new Client({ name: "synthetic", version: "1.0" });
    t.after(() => client.close());
    const transport = new StdioClientTransport({
      command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))],
      env: { WT_REPORT: file, WT_SCOPE: scope }, stderr: "pipe",
    });
    await client.connect(transport);
    return client;
  };
  await assert.rejects(connect("write"));
  const client = await connect("monthly:read");
  assert.deepEqual((await client.listTools()).tools.map(item => item.name), ["get_monthly_totals"]);
  const call = args => client.callTool({ name: "get_monthly_totals", arguments: args });
  assert.equal((await call({ path: "another" })).isError, true);
  write({ ...sample, currency: "USD" });
  const result = await call({});
  assert.deepEqual(JSON.parse(result.content[0].text), sample);
  for (let i = 1; i < 12; i++) assert.equal((await call({})).isError, false);
  assert.equal((await call({})).isError, true);
});

test("limits expire and the model adapter refuses cloud, missing models, redirects and rate limits", async () => {
  let now = 0;
  const allow = allowRequests(() => now);
  for (let i = 0; i < 12; i++) assert(allow());
  assert(!allow());
  now = 60001;
  assert(allow());
  let sent = 0;
  const request = async (url, options) => {
    assert.equal(options.redirect, "error");
    assert(options.signal);
    if (url === "http://127.0.0.1:11434/api/tags") {
      return Response.json({ models: [{ name: "local" }, { name: "remote", remote_host: "example" }] });
    }
    assert.equal(url, "http://127.0.0.1:11434/api/generate");
    assert.equal(JSON.parse(options.body).prompt, JSON.stringify(sample));
    sent++;
    return Response.json({ response: "Net positive" });
  };
  for (const model of ["none", "cloud", "remote"]) await assert.rejects(explain(sample, model, request));
  assert.equal(sent, 0);
  await assert.rejects(explain(sample, "local", async () => new Response("", { status: 429 })), /limited/);
  assert.equal(await explain(sample, "local", request), "Net positive");
  assert.equal(sent, 1);
});
