import { useMemo, useState } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { useOffline } from "../../hooks/useOffline";
import {
  PRESET_AI_MODELS,
  askAssistant,
  getAppCheckConfig,
  getConfiguredModel,
  isValidModelId,
  mapAssistantError,
} from "./assistantClient";
import { buildAssistantSummary } from "./summaryPayload";
import "./assistant.css";

const QUICK_PROMPTS = [
  "Summarize my portfolio allocation and any gaps against targets.",
  "Explain my cash flow balance and savings rate.",
  "Comment on my debt-to-asset ratio and overall goal progress.",
];

export default function AssistantPanel({ isDemo = false, wealth, cash, goals, allocation }) {
  const offline = useOffline();
  const appCheck = getAppCheckConfig();
  const [optedIn, setOptedIn] = useState(false);
  const [model, setModel] = useState(() => getConfiguredModel());
  const [customModel, setCustomModel] = useState("");
  const [question, setQuestion] = useState(QUICK_PROMPTS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState(null);

  const summary = useMemo(
    () => buildAssistantSummary({ wealth, cash, goals, allocation }),
    [wealth, cash, goals, allocation]
  );

  const resolvedModel = model === "custom" ? customModel.trim() : model;
  const modelValid = isValidModelId(resolvedModel);

  async function submit(event) {
    event.preventDefault();
    if (isDemo || !optedIn || busy || offline || !appCheck.configured || !modelValid) return;
    setBusy(true);
    setError("");
    try {
      const result = await askAssistant({ summary, question, model: resolvedModel });
      setAnswer(result);
    } catch (failure) {
      setError(mapAssistantError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="wt-finance-panel wt-ai-panel" aria-label="Read-only AI assistant">
      <h2>AI assistant (read-only)</h2>
      <span className="wt-caption">
        Powered by Firebase AI Logic (Gemini Developer API) with App Check. App code calculates every figure;
        the model only explains rounded totals and percentages.
      </span>

      <p className="wt-ai-warning">
        <strong>Privacy notice:</strong> On the Gemini Developer API free tier, prompts and responses may be used
        by Google to improve its models and may be read by human reviewers. This assistant sends only the rounded
        aggregate JSON previewed below — never names, account numbers, tickers, notes, or transactions.
      </p>

      {isDemo && (
        <p className="wt-ai-warning" role="status">
          AI requests are disabled in Demo Mode. Sign in with Google to use opt-in explanations. You can still
          inspect the rounded aggregate JSON preview below.
        </p>
      )}

      {!isDemo && !appCheck.configured && (
        <p className="wt-ai-error" role="status">
          App Check is not configured in this build, so AI requests stay disabled. Set{" "}
          <code>REACT_APP_FIREBASE_APPCHECK_SITE_KEY</code> after enabling Firebase AI Logic and App Check in
          Firebase Console.
        </p>
      )}

      {offline && (
        <p className="wt-ai-warning" role="status">
          Offline. Reconnect to send a question to the AI assistant.
        </p>
      )}

      <Checkbox checked={optedIn} disabled={isDemo} onChange={next => { setOptedIn(next); setError(""); }}>
        I understand free-tier data may be used by Google and reviewed by humans, and I want to opt in for this session.
      </Checkbox>

      <details>
        <summary className="wt-history-toggle">Preview exact data sent</summary>
        <pre className="wt-ai-preview">{JSON.stringify(summary, null, 2)}</pre>
      </details>

      {!isDemo && optedIn && (
        <form className="wt-form" onSubmit={submit}>
          <SelectField label="Model" value={model} onChange={e => setModel(e.target.value)} disabled={busy}>
            {PRESET_AI_MODELS.map(id => (
              <option key={id} value={id}>{id}{id === "gemini-3.5-flash-lite" ? " (default · free tier)" : ""}</option>
            ))}
            <option value="custom">Custom model ID</option>
          </SelectField>
          {model === "custom" && (
            <TextField
              label="Custom Gemini model ID"
              value={customModel}
              onChange={e => setCustomModel(e.target.value)}
              disabled={busy}
              spellCheck={false}
              autoComplete="off"
              error={customModel && !modelValid ? "Use lowercase letters, numbers, dots, or hyphens only." : ""}
              hint="Example: gemini-3.5-flash-lite"
            />
          )}

          <div className="wt-ai-chips" aria-label="Suggested prompts">
            {QUICK_PROMPTS.map(item => (
              <Button key={item} type="button" variant="tonal" disabled={busy} onClick={() => setQuestion(item)}>
                {item.split(" ").slice(0, 4).join(" ")}…
              </Button>
            ))}
          </div>

          <TextField
            label="Question (avoid names, account numbers, or personal details)"
            value={question}
            onChange={e => setQuestion(e.target.value)}
            maxLength={400}
            disabled={busy}
            autoComplete="off"
          />

          <div className="wt-form-actions">
            <Button type="submit" loading={busy} disabled={busy || offline || !appCheck.configured || !modelValid || !question.trim()}>
              {busy ? "Generating explanation…" : "Ask AI"}
            </Button>
          </div>
          {busy && (
            <div className="wt-ai-typing" role="status" aria-label="Generating explanation">
              <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
            </div>
          )}
        </form>
      )}

      {error && <p className="wt-ai-error" role="alert">{error}</p>}

      {answer && (
        <div className="wt-ai-response" role="status" aria-live="polite">
          <div>{answer.text}</div>
          <span className="wt-caption">Model: {answer.model} · Read-only explanation</span>
        </div>
      )}

      <p className="wt-ai-disclaimer">
        Not financial, tax, or investment advice. Verify all decisions with a qualified advisor.
      </p>
    </section>
  );
}
