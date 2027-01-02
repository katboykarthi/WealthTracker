import { useMemo, useRef, useState } from "react";
import { Button, ChoiceGroup, Progress, SelectField, TextField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter } from "../../design-system/components/Finance";
import { fireGoalBurst } from "../../design-system/motion/gsapMotion";
import { Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { daysUntil, eligibleAsset, goalDeadline, goalProgress } from "../../features/goals/progress";
import { uniqueAssetIds } from "../../features/wealth/identity";
import { canAdjust } from "../../features/goals/contributions";
import { SavingsDialog, SavingsHistory } from "../../features/goals/SavingsDialog";
import { parsePaise } from "../../utils/amounts";
import { formatBalance } from "../../utils/formatting";
import { sanitizeInput } from "../../utils/security";
import "../../features/money/money-compact.css";

// Keep the existing template IDs, defaults and stored icon values for older clients.
const GOAL_TEMPLATES = [
  { id: "emergency_fund", label: "Emergency Fund",   icon: "🛡️", suggestedAmount: 300000,   horizonMonths: 12  },
  { id: "retirement",     label: "Retirement",        icon: "🏖️", suggestedAmount: 10000000, horizonMonths: 240 },
  { id: "house",          label: "House Down Payment",icon: "🏠", suggestedAmount: 2000000,  horizonMonths: 60  },
  { id: "car",            label: "Car",               icon: "🚗", suggestedAmount: 800000,   horizonMonths: 24  },
  { id: "vacation",       label: "Vacation",          icon: "✈️", suggestedAmount: 150000,   horizonMonths: 12  },
  { id: "education",      label: "Education",         icon: "🎓", suggestedAmount: 1000000,  horizonMonths: 48  },
  { id: "wedding",        label: "Wedding",           icon: "💍", suggestedAmount: 1500000,  horizonMonths: 24  },
  { id: "custom",         label: "Custom",            icon: "🎯", suggestedAmount: 0,        horizonMonths: 12  },
];

const methods = [
  { id: "manual", label: "Manual", icon: "edit" },
  { id: "asset", label: "Asset", icon: "wealth" },
  { id: "savings", label: "Savings", icon: "savings" },
];

function GoalEditor({ goal, assets, currency, onSave, close }) {
  const [template, setTemplate] = useState(goal?.templateId || "custom");
  const [name, setName] = useState(goal?.name || "");
  const [target, setTarget] = useState(String(goal?.target ?? ""));
  const [date, setDate] = useState(goal?.targetDate || "");
  const [method, setMethod] = useState(goal?.trackBy || "manual");
  const [link, setLink] = useState(() => goal ? goalProgress(goal, assets, currency).asset?.id ?? "" : "");
  const [current, setCurrent] = useState(String(goal?.manualCurrent ?? goal?.current ?? 0));
  const [error, setError] = useState("");
  const unique = uniqueAssetIds(assets);
  const available = assets.filter(asset => unique.has(asset.id) && eligibleAsset(asset, currency));
  const selected = available.find(asset => asset.id === link);
  const tracking = method === "asset";
  const missing = tracking && !selected && goal?.trackBy === "asset" && goal.linkedAssetId != null;

  function applyTemplate(id) {
    setTemplate(id);
    const preset = GOAL_TEMPLATES.find(item => item.id === id);
    if (!preset || id === "custom") return;
    setName(preset.label);
    setTarget(String(preset.suggestedAmount));
    setDate(goalDeadline(preset.horizonMonths));
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const cleanName = name === goal?.name ? name : sanitizeInput(name);
    const amount = parsePaise(target);
    const starting = parsePaise(form.get("starting") || "0");
    const fallback = parsePaise(current || "0");
    if (!cleanName) return setError("Enter a goal name.");
    if (!amount || starting === null || fallback === null) {
      return setError("Enter a positive target and amounts with up to two decimal places.");
    }
    const preset = GOAL_TEMPLATES.find(item => item.id === template);
    onSave({
      ...(goal ?? { id: Date.now() }), name: cleanName, templateId: template, target: amount / 100,
      icon: template === goal?.templateId && goal.icon ? goal.icon : preset?.icon || "🎯",
      createdAt: goal?.createdAt ?? new Date().toISOString(), targetDate: date,
      trackBy: method, linkedAssetId: missing ? goal.linkedAssetId : link, startingAmount: starting / 100,
      ...(goal?.linkedAssetDeleted && { linkedAssetDeleted: missing }),
      manualCurrent: fallback / 100, current: fallback / 100,
    });
  }

  return (
    <Modal title={goal ? "Edit goal" : "New goal"} wide onDismiss={close}>
      <form className="wt-form" onSubmit={submit}>
        <SelectField label="Template" value={template} onChange={e => applyTemplate(e.target.value)}>
          {GOAL_TEMPLATES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </SelectField>
        <TextField label="Goal name" value={name} onChange={e => setName(e.target.value)} required maxLength={255} />
        <div className="wt-form-row">
          <TextField label={"Target (" + currency + ")"} inputMode="decimal" value={target}
            onChange={e => setTarget(e.target.value)} required />
          <TextField label="Target date" type="date" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <TextField name="starting" label={"Starting amount (" + currency + ")"} inputMode="decimal"
          hint="For reference. Include it in your current balance if applicable." defaultValue={goal?.startingAmount ?? 0} />
        <ChoiceGroup label="Track progress by" options={methods} value={method} onChange={setMethod} />
        {tracking && (
          <SelectField label="Linked asset" required={!missing} value={selected ? JSON.stringify(selected.id) : ""}
            onChange={event => setLink(event.target.value ? JSON.parse(event.target.value) : "")}>
            <option value="">{missing ? "Linked asset unavailable" : "Choose an asset"}</option>
            {available.map(asset => (
              <option key={JSON.stringify(asset.id)} value={JSON.stringify(asset.id)}>
                {asset.name} · {formatBalance(asset.value, asset.currency || currency)}
              </option>
            ))}
          </SelectField>
        )}
        <TextField label={(tracking ? "Fallback balance" : "Current balance") + " (" + currency + ")"} inputMode="decimal"
          value={current} onChange={event => setCurrent(event.target.value)}
          hint={tracking ? "Used when the linked asset is missing or has no valid " + currency + " value." :
            method === "savings" ? "Use Update savings to record contributions and withdrawals." : undefined} />
        <SavingsHistory goal={goal} />
        {error && <span className="wt-loss" role="alert">{error}</span>}
        <div className="wt-form-actions">
          <Button variant="text" onClick={close}>Cancel</Button>
          <Button type="submit">{goal ? "Save changes" : "Create goal"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function deadline(goal) {
  const days = daysUntil(goal.targetDate);
  if (days == null) return "—";
  const time = days < 0 ? "Overdue" : days === 0 ? "Due today" : days === 1 ? "1 day left" : days + " days left";
  return <>{goal.targetDate}<span className="wt-caption">{goal.percent === 100 ? "Achieved" : time}</span></>;
}

const sorts = [
  { label: "Most progress", compare: (a, b) => b.percent - a.percent },
  { label: "Least progress", compare: (a, b) => a.percent - b.percent },
  ...recordSorts(goal => goal.target),
];

function goalInitial(goal) {
  if (goal.icon) return goal.icon;
  const match = String(goal.name || "").trim().match(/[A-Za-z0-9]/);
  return match ? match[0].toUpperCase() : "G";
}

export default function GoalsPage({ assets, goals, setGoals, currency }) {
  const [editor, setEditor] = useState(null);
  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const pageRef = useRef(null);
  const close = () => setEditor(null);
  const rows = useMemo(() => goals.map(goal => ({
    ...goal, ...goalProgress(goal, assets, currency), record: goal,
  })), [goals, assets, currency]);
  const money = amount => formatBalance(amount, currency);

  const summaryTotals = useMemo(() => {
    const totalSaved = rows.reduce((sum, row) => sum + (Number.isFinite(row.current) ? row.current : 0), 0);
    const totalTarget = rows.reduce((sum, row) => sum + (Number.isFinite(row.target) ? row.target : 0), 0);
    const pct = totalTarget > 0 ? Math.max(0, Math.min(100, (totalSaved / totalTarget) * 100)) : null;
    const completed = rows.filter(row => row.percent >= 100).length;
    return { totalSaved, totalTarget, pct, completed };
  }, [rows]);

  function save(goal) {
    const prevPct = editor?.goal ? goalProgress(editor.goal, assets, currency).percent : 0;
    const nextPct = goalProgress(goal, assets, currency).percent;
    setGoals(previous => editor.goal ? previous.map(item => item === editor.goal ? goal : item) : [...previous, goal]);
    close();
    if (nextPct >= 100 && prevPct < 100) fireGoalBurst(pageRef.current);
  }

  const columns = [
    { label: "Goal", render: goal => <>{goal.name}
      <span className="wt-caption">{goal.trackBy === "asset" ? goal.asset?.name || "Using fallback balance"
        : goal.trackBy === "savings" ? "Savings" : "Manual"}</span></> },
    { label: "Target date", render: deadline },
    { label: "Saved / target", numeric: true, render: goal => <>{money(goal.current)}
      <span className="wt-caption">of {money(goal.target)}</span></> },
    { label: "Progress", numeric: true, render: goal => <>
      <Meter label={goal.name} percent={goal.percent.toFixed(1)} milestones />
      <span className="wt-caption">{goal.status}</span>
    </> },
    { label: "Remaining", numeric: true, render: goal => money(goal.remaining) },
    { label: "Per month", numeric: true, render: goal => {
      const days = daysUntil(goal.targetDate);
      return days > 0 ? money(goal.remaining / Math.ceil(days / 30)) : "—";
    } },
  ];

  const renderCompactRow = goal => {
    const days = daysUntil(goal.targetDate);
    const sourceLabel = goal.trackBy === "asset" ? goal.asset?.name || "Using fallback balance"
      : goal.trackBy === "savings" ? "Savings" : "Manual";
    const dueLabel = days == null ? "" : goal.percent >= 100 ? "Achieved" : days < 0 ? "Overdue" : days === 0 ? "Due today" : days + "d left";
    const meta = [sourceLabel, dueLabel].filter(Boolean).join(" · ");
    return (
      <>
        <span className="wt-compact-avatar" aria-hidden="true">{goalInitial(goal)}</span>
        <span className="wt-compact-main">
          <span className="wt-compact-name">{goal.name}</span>
          <span className="wt-compact-meta">{meta}</span>
          <span className="wt-compact-progress">
            <Progress label={goal.name} value={goal.percent} milestones />
          </span>
        </span>
        <span className="wt-compact-right">
          <span className="wt-compact-stack">
            <strong className="money">{money(goal.current)}</strong>
            <span className="wt-compact-sub">{goal.percent.toFixed(1)}% of {money(goal.target)}</span>
          </span>
          <span className="wt-compact-chevron" aria-hidden="true">›</span>
        </span>
      </>
    );
  };

  const detailDays = detail ? daysUntil(detail.targetDate) : null;

  return (
    <div ref={pageRef}>
      <FinancePage title="Goals" hideTitle action={<Button icon="add" onClick={() => setEditor({})}>New goal</Button>}>
        {rows.length === 0
          ? <EmptyState icon="target" title="No goals yet">
              <span>Set a target and track your savings or link an asset.</span>
              <Button variant="tonal" icon="add" onClick={() => setEditor({})}>New goal</Button>
            </EmptyState>
          : <>
              <section className="wt-money-hero" aria-label="Goals summary">
                <div className="wt-money-hero-summary">
                  <span className="wt-money-hero-label">Total saved</span>
                  <p className="wt-money-hero-value money wt-gain">{money(summaryTotals.totalSaved)}</p>
                  <span className="wt-money-hero-meta">
                    of {money(summaryTotals.totalTarget)} · {rows.length} {rows.length === 1 ? "goal" : "goals"}
                    {summaryTotals.completed > 0 ? ` · ${summaryTotals.completed} achieved` : ""}
                  </span>
                </div>
                {summaryTotals.pct != null && (
                  <Progress label="Overall goal progress" value={summaryTotals.pct} milestones />
                )}
              </section>
              <RecordBrowser records={rows} label="goals" columns={columns} sorts={sorts}
                compactFilters toolbarTitle="Targets" compactRows renderCompactRow={renderCompactRow}
                onOpenDetail={row => setDetail(row)}
                getSearchText={goal => [goal.name, goal.trackBy, goal.asset?.name].filter(Boolean).join(" ")}
                rowKey={row => rows.indexOf(row)} selectionKey={row => row.record}
                describe={goal => goal.name + " · " + money(goal.target)}
                rowActions={goal => canAdjust(goal, currency)
                  ? [{ id: "savings", label: "Update savings", icon: "savings", onSelect: () => setEditor({ goal: goal.record, savings: true }) }]
                  : []}
                onEdit={row => setEditor({ goal: row.record })}
                onDelete={original => setGoals(previous => previous.filter(goal => goal !== original))} />
              <span className="wt-caption">Status reflects the share saved. The monthly estimate divides the remaining amount
                into 30-day periods, counting a partial period as one.</span>
            </>}
        {detail && (
          <Modal title={detail.name} onDismiss={() => setDetail(null)}>
            <p className="wt-detail-amount money wt-gain">{money(detail.current)}</p>
            <Meter label={detail.name} percent={detail.percent.toFixed(1)} milestones />
            <dl className="wt-detail-dl">
              <div className="wt-detail-row"><dt>Target</dt><dd className="money">{money(detail.target)}</dd></div>
              <div className="wt-detail-row"><dt>Remaining</dt><dd className="money">{money(detail.remaining)}</dd></div>
              <div className="wt-detail-row"><dt>Status</dt><dd>{detail.status}</dd></div>
              <div className="wt-detail-row">
                <dt>Tracking</dt>
                <dd>{detail.trackBy === "asset" ? detail.asset?.name || "Using fallback balance"
                  : detail.trackBy === "savings" ? "Savings" : "Manual"}</dd>
              </div>
              {detail.targetDate && (
                <div className="wt-detail-row"><dt>Target date</dt><dd>{detail.targetDate}</dd></div>
              )}
              {detailDays > 0 && (
                <div className="wt-detail-row"><dt>Per month</dt><dd className="money">{money(detail.remaining / Math.ceil(detailDays / 30))}</dd></div>
              )}
            </dl>
            <SavingsHistory goal={detail.record} />
            <div className="wt-detail-actions">
              {canAdjust(detail, currency) && (
                <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ goal: detail.record, savings: true }); }}>Update savings</Button>
              )}
              <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ goal: detail.record }); }}>Edit</Button>
              <Button variant="danger" onClick={() => {
                const target = detail.record;
                setDetail(null);
                setDeleteTarget(target);
              }}>Delete</Button>
            </div>
          </Modal>
        )}
        {deleteTarget && (
          <Modal title="Delete goal?" onDismiss={() => setDeleteTarget(null)} actions={
            <>
              <Button variant="text" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => {
                setGoals(previous => previous.filter(goal => goal !== deleteTarget));
                setDeleteTarget(null);
              }}>Delete</Button>
            </>
          }>
            <span>{deleteTarget.name} · {money(deleteTarget.target)}</span>
          </Modal>
        )}
        {editor && (editor.savings
          ? <SavingsDialog goal={editor.goal} currency={currency} close={close} onSave={save} />
          : <GoalEditor goal={editor.goal} currency={currency} assets={assets} close={close} onSave={save} />)}
      </FinancePage>
    </div>
  );
}
