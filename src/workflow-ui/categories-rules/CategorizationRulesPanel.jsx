import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, SelectField, Switch, TextField } from "../../design-system/components/Controls";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./categories-rules.css";

// Presentation only: pattern matching, longest-match precedence, tie-breaking and applying updates belong to Core.
export function CategorizationRulesPanel({
  rules = [],
  categories = [],
  draft = {},
  fieldErrors = {},
  onChangeDraft,
  onSaveRule,
  onToggleRule,
  onDeleteRule,
  onPreviewMatches,
  matchPreview = null,
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  status = "idle",
  statusMessage = "",
}) {
  const isPending = status === "pending";
  const locked = disabled || offline || readOnly || isPending;
  const availableCategories = categories.filter(cat => !cat.archived && (!draft.direction || cat.kind === draft.direction));

  return (
    <section className="wt-wf-surface wt-cat-panel" aria-label="Categorization rules">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Categorization rules</h2>
          <span className="wt-caption">
            Match description text to a category. Suggested matches never change saved entries until you approve and apply them.
          </span>
        </div>
        <StatusPill label={rules.filter(r => r.enabled !== false).length + " active"} icon="filter" tone="info" />
      </div>

      {!readOnly && onSaveRule && (
        <form
          className="wt-cat-editor"
          noValidate
          onSubmit={event => {
            event.preventDefault();
            if (locked || !draft.pattern?.trim() || !draft.categoryId) return;
            onSaveRule();
          }}
        >
          <h3>Create rule</h3>
          <div className="wt-cat-editor-grid">
            <TextField
              label="Description contains"
              maxLength={80}
              placeholder="e.g. Fresh Market"
              value={draft.pattern ?? ""}
              disabled={locked}
              required
              error={fieldErrors.pattern}
              onChange={event => onChangeDraft?.("pattern", event.target.value)}
            />
            <SelectField
              label="Direction"
              value={draft.direction ?? "expense"}
              disabled={locked}
              error={fieldErrors.direction}
              onChange={event => onChangeDraft?.("direction", event.target.value)}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </SelectField>
            <SelectField
              label="Assign category"
              value={draft.categoryId ?? ""}
              disabled={locked}
              required
              error={fieldErrors.categoryId}
              onChange={event => onChangeDraft?.("categoryId", event.target.value)}
            >
              <option value="">Choose category</option>
              {draft.categoryId && !availableCategories.some(c => c.id === draft.categoryId) && (
                <option value={draft.categoryId} disabled>Selected category unavailable for this direction</option>
              )}
              {availableCategories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </SelectField>
            <div className="wt-wf-actions wt-wf-align-end">
              {onPreviewMatches && (
                <Button variant="tonal" icon="search" disabled={locked || !draft.pattern?.trim()} onClick={onPreviewMatches}>
                  Preview matches
                </Button>
              )}
              <Button type="submit" icon="add" disabled={locked || !draft.pattern?.trim() || !draft.categoryId}>
                Save rule
              </Button>
            </div>
          </div>
          {fieldErrors.form && <StateNotice tone="error" message={fieldErrors.form} />}
        </form>
      )}

      {matchPreview && (() => {
        const previewRows = Array.isArray(matchPreview.rows) ? matchPreview.rows : [];
        return (
        <section className="wt-cat-editor" aria-label="Rule match preview">
          <div className="wt-wf-surface-header">
            <h3>Preview affected rows ({previewRows.length})</h3>
            {matchPreview.ambiguousCount > 0 && (
              <StatusPill label={matchPreview.ambiguousCount + " ambiguous"} icon="warning" tone="warning" />
            )}
          </div>
          {previewRows.length === 0 ? (
            <span className="wt-caption">No existing entries match this rule.</span>
          ) : (
            <ul className="wt-wf-group wt-wf-reset-list" aria-label="Matched rows">
              {previewRows.map(row => (
                <li key={row.id}>
                  <div className="wt-rule-match-row" data-ambiguous={row.ambiguous || undefined}>
                    {!readOnly && matchPreview.onToggleRow ? (
                      <Checkbox
                        checked={Boolean(row.selected)}
                        disabled={locked || Boolean(row.blocked ?? row.conflictReason)}
                        onChange={next => matchPreview.onToggleRow(row.id, next)}
                      >
                        <div>
                          <strong>{row.description}</strong>
                          <span className="wt-caption">
                            {[row.date, row.currentCategoryLabel && "Currently: " + row.currentCategoryLabel, row.conflictReason].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                      </Checkbox>
                    ) : (
                      <div className="wt-cat-info">
                        <strong>{row.description}</strong>
                        <span className="wt-caption">
                          {[row.date, row.conflictReason].filter(Boolean).join(" · ")}
                        </span>
                      </div>
                    )}
                    <div className="wt-wf-actions">
                      {row.ambiguous && <StatusPill label="Ambiguous" icon="warning" tone="warning" />}
                      <MoneyValue value={row.amountLabel} tone={row.amountTone} wrap />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {matchPreview.onApply && !readOnly && previewRows.length > 0 && (
            <WorkflowDialogActions
              cancelLabel="Dismiss preview"
              onCancel={matchPreview.onCancel}
              confirmLabel={"Apply to " + previewRows.filter(r => r.selected).length + " selected"}
              pending={isPending}
              disabled={disabled || !previewRows.some(r => r.selected)}
              offline={offline}
              onConfirm={matchPreview.onApply}
            />
          )}
        </section>
        );
      })()}

      {status === "error" && (
        <StateNotice
          tone="error"
          title="Rule update failed"
          message={statusMessage || "Your rules were not changed."}
          actionLabel={onRetry ? "Retry" : undefined}
          onAction={onRetry}
          disabled={isPending || offline || disabled}
        />
      )}
      {status === "success" && statusMessage && <StateNotice tone="success" message={statusMessage} />}

      <StateView
        state={state === "ready" && rules.length === 0 ? "empty" : state}
        loadingLabel="Loading rules…"
        errorTitle="Rules unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="filter"
        emptyTitle="No categorization rules yet"
        emptyMessage="Add a text match to suggest categories during review. Longest match wins; conflicts stay visible."
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Saved categorization rules">
          {rules.map(rule => (
            <li key={rule.id}>
              <article className="wt-cat-row" data-archived={rule.enabled === false || undefined}>
                <div className="wt-cat-info">
                  <div className="wt-cat-title-row">
                    <span>“{rule.pattern}”</span>
                    <StatusPill label={rule.direction === "income" ? "Income" : "Expense"} tone={rule.direction === "income" ? "success" : "error"} />
                    {rule.ambiguousCount > 0 && (
                      <StatusPill label={rule.ambiguousCount + " conflicts"} icon="warning" tone="warning" />
                    )}
                  </div>
                  <span className="wt-caption">
                    Assigns to <strong>{rule.categoryName}</strong> {rule.priority != null && " / priority " + rule.priority}
                    {rule.matchCount != null ? " · " + rule.matchCount + " matches" : ""}
                  </span>
                </div>
                {!readOnly && (
                  <div className="wt-wf-actions">
                    {onToggleRule && (
                      <Switch
                        label={"Active: " + rule.pattern}
                        checked={rule.enabled !== false}
                        disabled={locked || categories.some(cat => cat.id === rule.categoryId && cat.archived)}
                        onChange={next => onToggleRule(rule.id, next)}
                      />
                    )}
                    {onDeleteRule && (
                      <Button variant="text" icon="remove" aria-label={"Delete rule " + rule.pattern} disabled={locked} onClick={() => onDeleteRule(rule.id)}>
                        Delete
                      </Button>
                    )}
                  </div>
                )}
              </article>
            </li>
          ))}
        </ul>
      </StateView>
    </section>
  );
}

export default CategorizationRulesPanel;
