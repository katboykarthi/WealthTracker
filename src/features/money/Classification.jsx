import { useRef, useState } from "react";
import { Modal } from "../../design-system/components/Modal";
import { Button, TextField } from "../../design-system/components/Controls";
import { CategoryManagerPanel } from "../../workflow-ui/categories-rules/CategoryManagerPanel";
import { CategorizationRulesPanel } from "../../workflow-ui/categories-rules/CategorizationRulesPanel";
import { rulePreview } from "./rulePreview";

export function Classification({ cash, initialKind, compact = false, open: controlledOpen, onOpenChange, hideTrigger = false }) {
  const [localOpen, setLocalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : localOpen;
  const setOpen = next => {
    if (!isControlled) setLocalOpen(next);
    onOpenChange?.(next);
  };
  const [kind, setKind] = useState(initialKind);
  const [name, setName] = useState("");
  const [draft, setDraft] = useState({ pattern: "", direction: initialKind, categoryId: "" });
  const [preview, setPreview] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [feedback, setFeedback] = useState({});
  const intent = useRef(null);
  const busy = useRef(false);
  const { categories, rules } = cash.moneyPlan;
  const pending = feedback.status === "pending";

  function identity(fields) {
    const key = JSON.stringify(fields);
    if (intent.current?.key !== key) intent.current = { key, id: crypto.randomUUID() };
    return intent.current.id;
  }

  async function submit(panel, action) {
    if (busy.current) return false;
    busy.current = true;
    setFeedback({ panel, status: "pending" });
    try {
      await cash.savePlan(action);
      intent.current = null;
      if (action.type === "create") setName("");
      setPreview(null);
      setFeedback({ panel, status: "success", statusMessage: "Saved." });
      return true;
    } catch (error) {
      setFeedback({ panel, status: "error", statusMessage: ["plan-invalid", "plan-stale"].includes(error.code)
        ? error.message : "Save unconfirmed. Retry or reload to verify your changes." });
      return false;
    } finally {
      busy.current = false;
    }
  }

  function review(input = draft) {
    try {
      setPreview({ cash, rows: rulePreview(cash, input) });
      setFeedback({});
    } catch (error) {
      setPreview(null);
      setFeedback({ panel: "rules", status: "error", statusMessage: error.message });
    }
  }

  function apply() {
    if (["allIncomes", "allExpenses", "moneyPlan"].some(key => preview.cash[key] !== cash[key])) {
      setPreview(null);
      setFeedback({ panel: "rules", status: "error", statusMessage: "Entries changed. Preview again." });
      return;
    }
    const assignments = preview.rows.filter(row => row.selected && !row.blocked)
      .map(row => ({ key: row.id, categoryId: draft.categoryId }));
    if (assignments.length) submit("rules", { type: "assign", assignments });
  }

  return <>
    {!hideTrigger && (
      <Button variant="tonal" icon="category" disabled={pending} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide categories" : "Manage categories"}
      </Button>
    )}
    {open && <Modal wide title="Manage categories & rules" onDismiss={() => setOpen(false)}>
      <CategoryManagerPanel categories={categories} activeKind={kind} disabled={pending}
        status={feedback.panel === "categories" ? feedback.status : "idle"} statusMessage={feedback.statusMessage}
        onSelectKind={next => { setKind(next); setName(""); setFeedback({}); }}
        draftName={name} onChangeDraftName={setName}
        onCreateCategory={() => submit("categories", { type: "create", kind, name, id: identity([kind, name]) })}
        onRenameCategory={(id, next) => submit("categories", { type: "rename", id, name: next })}
        onArchiveToggle={(id, archived) => archived
          ? setConfirm({ panel: "categories", action: { type: "archive", id, archived } })
          : submit("categories", { type: "archive", id, archived })} />
      <p>Preview checks all months and currencies. Existing categories stay in place. Saving a rule never changes entries.</p>
      <TextField label="Rule priority" type="number" min="0" step="1" disabled={pending}
        hint="Lower numbers win. Select tied entries explicitly to assign this category."
        value={draft.priority ?? rules.length}
        onChange={event => { setPreview(null); setDraft({ ...draft, priority: event.target.value }); }} />
      {rules.filter(rule => rule.enabled && categories.some(item => item.id === rule.categoryId && !item.archived))
        .map(({ id, pattern, direction, categoryId, priority }) => <Button variant="text" key={id} disabled={pending}
          onClick={() => {
            const saved = { pattern, direction, categoryId, priority };
            setDraft(saved);
            review(saved);
          }}>Review {pattern} for {categories.find(item => item.id === categoryId).name}</Button>)}
      {confirm && <Modal title={confirm.panel === "rules" ? "Delete this rule?" : "Archive this category?"}
        onDismiss={() => setConfirm(null)}>
        <p>Existing entries keep their categories. {confirm.panel === "categories"
          ? "This category will be hidden for new entries and its rules paused until restored."
          : "Future reviews will ignore this rule."}</p>
        <Button variant="text" onClick={() => setConfirm(null)}>Cancel</Button>
        <Button onClick={() => { setConfirm(null); submit(confirm.panel, confirm.action); }}>Confirm</Button>
      </Modal>}
      <CategorizationRulesPanel categories={categories} disabled={pending}
        status={feedback.panel === "rules" ? feedback.status : "idle"} statusMessage={feedback.statusMessage}
        draft={draft} onChangeDraft={(field, value) => {
          setPreview(null);
          setFeedback({});
          setDraft({ ...draft, [field]: value, ...(field === "direction" && { categoryId: "" }) });
        }}
        rules={rules.map(rule => {
          const category = categories.find(item => item.id === rule.categoryId);
          return { ...rule, categoryName: category.name + (category.archived ? " (archived, ignored)" : "") };
        })}
        onSaveRule={() => submit("rules", { type: "saveRule",
          rule: { ...draft, id: identity(draft), enabled: true, priority: draft.priority === "" ? -1 : Number(draft.priority ?? rules.length) } })}
        onToggleRule={(id, enabled) => submit("rules", { type: "saveRule",
          rule: { ...rules.find(rule => rule.id === id), enabled } })}
        onDeleteRule={id => setConfirm({ panel: "rules", action: { type: "deleteRule", id } })}
        onPreviewMatches={() => review()}
        matchPreview={preview && { rows: preview.rows, ambiguousCount: preview.rows.filter(row => row.ambiguous).length,
          onToggleRow: (id, selected) => setPreview({ ...preview, rows: preview.rows.map(row =>
            row.id === id && !row.blocked ? { ...row, selected } : row) }),
          onApply: apply, onCancel: () => setPreview(null) }} />
    </Modal>}
  </>;
}
