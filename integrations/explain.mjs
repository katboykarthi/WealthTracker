import { pathToFileURL } from "node:url";
import { readReport } from "./report.mjs";

// Only a fixed local endpoint is allowed. Check model availability before
// sending the snapshot. No endpoint overrides, downloads or remote fallback.
export async function explain(report, model, request = fetch) {
  if (!/^[a-z0-9][a-z0-9._:/-]{0,95}$/i.test(model ?? "") || /cloud/i.test(model)) throw Error("model");
  async function call(path, body) {
    const response = await request("http://127.0.0.1:11434/api/" + path, {
      redirect: "error", signal: AbortSignal.timeout(30000),
      ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    if (!response.ok) throw Error(response.status === 429 ? "limited" : "unavailable");
    return response.json();
  }
  const { models } = await call("tags");
  if (!models.some(item => item.name === model && !item.remote_model && !item.remote_host)) throw Error("model");
  const result = await call("generate", {
    model, stream: false, options: { num_predict: 160 },
    system: "Explain the direction of this month's cash flow in two short sentences. No advice, numbers, calculations or forecasts.",
    prompt: JSON.stringify(report),
  });
  if (typeof result.response !== "string" || !result.response.trim()) throw Error("no response");
  return result.response.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").slice(0, 1200);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv[2] !== "--allow-local-summary" || process.argv.length !== 5) throw Error("consent");
    const report = readReport(process.argv[3]);
    console.log("Exported totals in minor units", report);
    console.log("Model commentary, verify against the totals", await explain(report, process.argv[4]));
  } catch (failure) {
    console.error(failure.message === "limited" ? "Model rate limit reached. Try later." :
      "Summary unavailable. Check consent, report, local model and service.");
    process.exitCode = 1;
  }
}
