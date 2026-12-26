import { Button } from "../../design-system/components/Controls";
import { Meter } from "../../design-system/components/Finance";
import { MoneyValue } from "../shared/MoneyValue";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./portfolio-p1.css";

const SLOT_META = {
  paid: { label: "Paid", icon: "checkCircle", tone: "success" },
  upcoming: { label: "Upcoming", icon: "pending", tone: "info" },
  missed: { label: "Missed", icon: "warning", tone: "error" },
  matured: { label: "Matured", icon: "verified", tone: "primary" },
};

// Presentation only: maturity estimates, slot schedules and SIP allocations are supplied by Core; plans never post cash.
export function DepositAndSipPanel({
  deposits = [],
  sipPlan = null,
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onRecordInstalment,
  onEditSipPlan,
}) {
  const locked = disabled || offline || readOnly;

  return (
    <section className="wt-wf-surface wt-pf-panel" aria-label="Deposits and SIP plan">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Deposits &amp; monthly SIP plan</h2>
          <span className="wt-caption">
            Estimated maturities and planned allocations never create units or move account cash.
          </span>
        </div>
      </div>

      <StateView
        state={state === "ready" && deposits.length === 0 && !sipPlan ? "empty" : state}
        loadingLabel="Loading deposits and SIP plan…"
        errorTitle="Deposits and SIP plan unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="savings"
        emptyTitle="No deposits or SIP plan"
        emptyMessage="Add a fixed or recurring deposit, or configure a monthly SIP split."
      >
        {deposits.length > 0 && (
          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Deposits">
            {deposits.map(dep => (
              <li key={dep.id}>
                <article className="wt-pf-group-card">
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <strong>{dep.name}</strong>
                      <span className="wt-caption">{dep.metaLabel}</span>
                    </div>
                    <StatusPill label={dep.statusLabel || "Estimated"} icon="info" tone={dep.status === "matured" ? "primary" : "info"} />
                  </div>
                  <div className="wt-pf-stat-row">
                    <div className="wt-pf-stat">
                      <span className="wt-caption">Principal paid</span>
                      <strong><MoneyValue value={dep.paidLabel} wrap /></strong>
                    </div>
                    <div className="wt-pf-stat">
                      <span className="wt-caption">Estimated maturity</span>
                      <strong><MoneyValue value={dep.maturityEstimateLabel} wrap /></strong>
                    </div>
                  </div>
                  {dep.slots?.length > 0 && (
                    <div className="wt-pf-slot-grid" role="group" aria-label={"Instalment schedule for " + dep.name}>
                      {dep.slots.map(slot => {
                        const sm = SLOT_META[slot.status] || SLOT_META.upcoming;
                        return <StatusPill key={slot.id} label={slot.label + " · " + sm.label} icon={sm.icon} tone={sm.tone} />;
                      })}
                    </div>
                  )}
                  {!readOnly && onRecordInstalment && dep.status !== "matured" && (
                    <div className="wt-wf-actions">
                      <Button variant="tonal" icon="add" disabled={locked} onClick={() => onRecordInstalment(dep.id)}>
                        Record instalment
                      </Button>
                    </div>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}

        {sipPlan && (
          <article className="wt-pf-group-card" aria-label="Monthly SIP allocation plan">
            <div className="wt-wf-surface-header">
              <div className="wt-wf-heading-block">
                <strong>Portfolio SIP plan · {sipPlan.monthLabel}</strong>
                <span className="wt-caption">
                  Planned: <MoneyValue value={sipPlan.plannedTotalLabel} wrap /> · Paid separately: <MoneyValue value={sipPlan.paidSeparatelyLabel} wrap />
                </span>
              </div>
              {!readOnly && onEditSipPlan && (
                <Button variant="tonal" icon="edit" disabled={locked} onClick={onEditSipPlan}>Edit plan</Button>
              )}
            </div>
            <ul className="wt-pf-lot-list">
              {(sipPlan.allocations || []).map(item => (
                <li key={item.id} className="wt-pf-lot-row">
                  <div className="wt-wf-heading-block wt-wf-flex-grow">
                    <strong>{item.name}</strong>
                    <Meter label={item.name + " SIP share"} percent={item.percent} />
                  </div>
                  <div className="wt-wf-actions">
                    <MoneyValue value={item.plannedLabel} wrap />
                    <StatusPill label={item.paid ? "Paid separately" : "Planned only"} icon={item.paid ? "checkCircle" : "pending"} tone={item.paid ? "success" : "neutral"} />
                  </div>
                </li>
              ))}
            </ul>
          </article>
        )}
      </StateView>
    </section>
  );
}

export default DepositAndSipPanel;
