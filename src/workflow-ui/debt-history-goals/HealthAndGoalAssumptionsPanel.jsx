import { Button } from "../../design-system/components/Controls";
import { Meter } from "../../design-system/components/Finance";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./debt-history-goals.css";

// Presentation only: reserve runway division, inflation compounding and funding overlap checks belong to Core.
export function HealthAndGoalAssumptionsPanel({
  health = null,
  goals = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onEditGoal,
}) {
  const isEmpty = state === "ready" && !health && goals.length === 0;
  return (
    <section className="wt-wf-surface wt-dhg-panel" aria-label="Financial health and goals">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Reserve health &amp; goal assumptions</h2>
          <span className="wt-caption">
            Shows exact inputs and missing data behind runway estimates and goal projections.
          </span>
        </div>
      </div>

      <StateView
        state={isEmpty ? "empty" : state}
        loadingLabel="Loading health and goals…"
        errorTitle="Health and goals unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="target"
        emptyTitle="No health data or goals yet"
        emptyMessage="Add spending history, reserve balances or a goal to view runway and projections."
      >
        {health && (
          <article className="wt-dhg-card" aria-label="Emergency reserve runway">
            <div className="wt-wf-surface-header">
              <strong>Emergency reserve runway</strong>
              <StatusPill
                label={health.sufficient ? "Estimate" : "Insufficient data"}
                icon={health.sufficient ? "shield" : "info"}
                tone={health.sufficient ? "success" : "warning"}
              />
            </div>
            {health.sufficient ? (
              <div className="wt-dhg-split">
                <div className="wt-dhg-metric">
                  <span className="wt-caption">Liquid reserve</span>
                  <strong><MoneyValue value={health.liquidLabel} wrap /></strong>
                </div>
                <div className="wt-dhg-metric">
                  <span className="wt-caption">Monthly spending basis</span>
                  <strong><MoneyValue value={health.monthlySpendLabel} wrap /></strong>
                </div>
                <div className="wt-dhg-metric">
                  <span className="wt-caption">Estimated runway</span>
                  <strong>{health.runwayLabel}</strong>
                </div>
              </div>
            ) : (
              <StateNotice
                tone="warning"
                icon="info"
                message={health.missingReason || "Add positive monthly spending and reserve balances to estimate runway."}
              />
            )}
          </article>
        )}

        {goals.length > 0 && (
          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Goal projections">
            {goals.map(goal => (
              <li key={goal.id}>
                <article className="wt-dhg-card">
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <strong>{goal.name}</strong>
                      <span className="wt-caption">
                        Target: <MoneyValue value={goal.targetLabel} wrap />
                        {goal.deadline ? " · By " + goal.deadline : ""}
                      </span>
                    </div>
                    <StatusPill
                      label={goal.status === "reached" ? "Reached" : goal.status === "unfunded" ? "Unfunded" : "Progressing"}
                      icon={goal.status === "reached" ? "checkCircle" : "target"}
                      tone={goal.status === "reached" ? "success" : goal.status === "unfunded" ? "warning" : "info"}
                    />
                  </div>
                  <Meter label={goal.name + " progress"} percent={goal.percent} />
                  <div className="wt-dhg-assumptions">
                    <span>Funding: {goal.fundingLabel || "Unlinked"}</span>
                    {goal.inflationLabel && <span>Inflation: {goal.inflationLabel}</span>}
                    {goal.returnLabel && <span>Expected return: {goal.returnLabel}</span>}
                    {goal.stepUpLabel && <span>Step-up: {goal.stepUpLabel}</span>}
                  </div>
                  {goal.duplicateFundingWarning && (
                    <StateNotice tone="warning" icon="warning" message={goal.duplicateFundingWarning} />
                  )}
                  {onEditGoal && !readOnly && (
                    <div className="wt-wf-actions">
                      <Button variant="text" icon="edit" aria-label={"Edit goal " + goal.name} disabled={disabled || offline} onClick={() => onEditGoal(goal.id)}>Edit goal</Button>
                    </div>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
      </StateView>
    </section>
  );
}

export default HealthAndGoalAssumptionsPanel;
