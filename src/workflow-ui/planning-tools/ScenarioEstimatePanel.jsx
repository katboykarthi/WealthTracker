import { useId } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { TabList } from "../../design-system/components/Tabs";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./planning-tools.css";

// Presentation only: all financial formulas (CAGR, SIP, EMI, FD, XIRR, SWP, etc.) belong to Core.
export function ScenarioEstimatePanel({
  scenarios = [],
  activeScenarioId,
  onSelectScenario,
  fields = [],
  values = {},
  fieldErrors = {},
  result = null,
  state = "ready",
  errorMessage = "",
  onRetry,
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  onChangeInput,
  onCalculate,
  onReset,
}) {
  const headingId = useId();
  const tabId = useId();
  const panelId = useId();
  const safeScenarios = Array.isArray(scenarios) ? scenarios.filter(Boolean) : [];
  const safeFields = Array.isArray(fields) ? fields.filter(Boolean) : [];
  const safeValues = values && typeof values === "object" ? values : {};
  const safeErrors = fieldErrors && typeof fieldErrors === "object" ? fieldErrors : {};
  const safeResult = result && typeof result === "object" ? result : null;
  const isPending = status === "pending";
  const locked = disabled || isPending || state !== "ready";
  const hasActiveId = activeScenarioId !== undefined && activeScenarioId !== null && activeScenarioId !== "";
  const resolvedActiveId = hasActiveId
    ? activeScenarioId
    : (safeScenarios[0] ? safeScenarios[0].id : "");
  const hasTabList = safeScenarios.length > 0 && Boolean(onSelectScenario);

  return (
    <section
      className="wt-wf-surface wt-pt-panel"
      aria-labelledby={headingId}
      aria-busy={isPending || undefined}
    >
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>What-if scenarios</h2>
          <span className="wt-caption">
            Explore assumptions with explicit units and dates without affecting saved balances.
          </span>
        </div>
        <StatusPill label="Estimate only" icon="info" tone="info" />
      </div>

      <StateNotice
        tone="info"
        icon="info"
        message="Estimates only — saved accounts, holdings, loans and goals are never modified here."
      />

      {offline && (
        <StateNotice
          tone="offline"
          title="Offline"
          message="Local scenario previews stay available, but remote inputs cannot refresh until reconnected."
        />
      )}

      {hasTabList && (
        <TabList
          id={tabId}
          panelId={panelId}
          label="Scenario type"
          tabs={safeScenarios.map(s => ({ id: s.id, label: s.label }))}
          active={resolvedActiveId}
          onSelect={next => { if (!locked) onSelectScenario(next); }}
        />
      )}

      <div
        id={panelId}
        className="wt-pt-panel"
        role={hasTabList ? "tabpanel" : undefined}
        aria-labelledby={hasTabList ? tabId + "-" + resolvedActiveId : undefined}
      >
        <StateView
          state={state}
          loadingLabel="Loading scenarios…"
          errorTitle="Scenarios unavailable"
          errorMessage={errorMessage}
          onRetry={onRetry}
          offline={false}
        >
        {status === "error" && (
          <StateNotice
            tone="error"
            title="Could not compute scenario"
            message={statusMessage || "Check your inputs and try again."}
          />
        )}
        {safeFields.length === 0 ? (
          <StateNotice
            tone="neutral"
            icon="help"
            title="Select a scenario"
            message="Choose a scenario to enter inputs and review an isolated estimate."
          />
        ) : (
          <form
            className="wt-pt-card"
            noValidate
            onSubmit={event => {
              event.preventDefault();
              if (!locked) onCalculate?.();
            }}
          >
            <div className="wt-pt-grid-2">
              {safeFields.map(field => {
                const baseLabel = field.label || field.key || "Value";
                const label = field.unit ? `${baseLabel} (${field.unit})` : baseLabel;
                if (field.type === "select" && Array.isArray(field.options)) {
                  return (
                    <SelectField
                      key={field.key}
                      label={label}
                      value={safeValues[field.key] ?? ""}
                      hint={field.hint}
                      error={safeErrors[field.key]}
                      disabled={locked}
                      onChange={event => onChangeInput?.(field.key, event.target.value)}
                    >
                      {field.options.filter(Boolean).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </SelectField>
                  );
                }
                return (
                  <TextField
                    key={field.key}
                    label={label}
                    type={field.type === "date" ? "date" : "text"}
                    inputMode={field.inputMode || (field.type === "date" ? undefined : "decimal")}
                    placeholder={field.placeholder}
                    hint={field.hint}
                    required={Boolean(field.required)}
                    value={safeValues[field.key] ?? ""}
                    error={safeErrors[field.key]}
                    disabled={locked}
                    onChange={event => onChangeInput?.(field.key, event.target.value)}
                  />
                );
              })}
            </div>

            <div className="wt-wf-actions">
              {onReset && (
                <Button variant="text" disabled={locked} onClick={onReset}>Reset</Button>
              )}
              {onCalculate && (
                <Button type="submit" variant="filled" icon={isPending ? "sync" : "timeline"} disabled={locked} aria-busy={isPending || undefined}>
                  {isPending ? "Calculating…" : "Calculate estimate"}
                </Button>
              )}
            </div>
          </form>
        )}

        {safeResult && safeResult.state === "incomplete" && (
          <StateNotice
            tone="neutral"
            icon="info"
            title="Incomplete inputs"
            message={safeResult.summary || "Enter all required values to calculate an estimate."}
          />
        )}

        {safeResult && safeResult.state === "no_solution" && (
          <StateNotice
            tone="warning"
            icon="warning"
            title="No solution found"
            message={safeResult.summary || "No valid rate or result exists for the supplied cash flows and horizon."}
          />
        )}

        {safeResult && safeResult.state === "estimate" && (
          <div className="wt-pt-card" role="region" aria-label="Scenario estimate result">
            <div className="wt-wf-surface-header">
              <div className="wt-wf-heading-block">
                <span className="wt-caption">{safeResult.headlineLabel || "Estimated result"}</span>
                <strong className="wt-pt-headline"><MoneyValue value={safeResult.headlineValue} wrap /></strong>
              </div>
              <StatusPill label="Hypothetical" icon="info" tone="info" />
            </div>
            {safeResult.summary && <span className="wt-caption">{safeResult.summary}</span>}
            {Array.isArray(safeResult.rows) && safeResult.rows.filter(Boolean).length > 0 && (
              <div className="wt-pt-result-grid">
                {safeResult.rows.filter(Boolean).map((row, idx) => (
                  <div key={row.id ?? idx} className="wt-pt-metric">
                    <span className="wt-caption">{row.label}</span>
                    <strong><MoneyValue value={row.valueLabel} tone={row.tone} wrap /></strong>
                  </div>
                ))}
              </div>
            )}
            {Array.isArray(safeResult.assumptions) && safeResult.assumptions.filter(Boolean).length > 0 && (
              <ul className="wt-pt-assumptions" aria-label="Scenario assumptions">
                {safeResult.assumptions.filter(Boolean).map((item, idx) => <li key={idx}>{item}</li>)}
              </ul>
            )}
          </div>
        )}
        </StateView>
      </div>
    </section>
  );
}

export default ScenarioEstimatePanel;
