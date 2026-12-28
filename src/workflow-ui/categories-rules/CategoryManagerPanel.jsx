import { useId, useRef, useState } from "react";
import { FilterChip } from "../../design-system/components/Chips";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { TabList } from "../../design-system/components/Tabs";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./categories-rules.css";

const KIND_TABS = [
  { id: "expense", label: "Expense categories" },
  { id: "income", label: "Income categories" },
];

// Presentation only: category IDs, duplicate checks, rename history preservation and reassignment belong to Core.
export function CategoryManagerPanel({
  activeKind = "expense",
  onSelectKind,
  categories = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  onRetryMutation,
  offline = false,
  disabled = false,
  readOnly = false,
  draftName = "",
  draftError = "",
  onChangeDraftName,
  onCreateCategory,
  onRenameCategory,
  renameError = "",
  onArchiveToggle,
  reassignDialog = null,
  onRequestDelete,
  status = "idle",
  statusMessage = "",
}) {
  const tabId = useId();
  const panelId = useId();
  const renameRefs = useRef(new Map());
  const [showArchived, setShowArchived] = useState(true);
  const [editingId, setEditingId] = useState("");
  const [editingName, setEditingName] = useState("");
  const isPending = status === "pending";
  const locked = disabled || offline || readOnly || isPending;

  const ofKind = categories.filter(cat => cat.kind === activeKind);
  const visible = showArchived ? ofKind : ofKind.filter(cat => !cat.archived);
  const hasArchived = ofKind.some(cat => cat.archived);

  function startRename(category) {
    setEditingId(category.id);
    setEditingName(category.name);
  }

  function closeRename(id) {
    setEditingId("");
    setEditingName("");
    setTimeout(() => renameRefs.current.get(id)?.focus({ preventScroll: true }), 0);
  }

  async function submitRename(event, category) {
    event.preventDefault();
    if (locked || !editingName.trim()) return;
    const saved = await onRenameCategory?.(category.id, editingName.trim());
    if (saved !== false && !renameError) closeRename(category.id);
  }

  return (
    <section className="wt-wf-surface wt-cat-panel" aria-label="Categories">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Categories</h2>
          <span className="wt-caption">
            Renaming preserves historical links. Used categories require reassignment before removal.
          </span>
        </div>
        <StatusPill
          label={ofKind.filter(c => !c.archived).length + " active"}
          icon="category"
          tone="primary"
        />
      </div>

      <TabList
        id={tabId}
        panelId={panelId}
        label="Category direction"
        tabs={KIND_TABS}
        active={activeKind}
        onSelect={next => {
          setEditingId("");
          onSelectKind?.(next);
        }}
      />

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={KIND_TABS.some(t => t.id === activeKind) ? tabId + "-" + activeKind : undefined}
        className="wt-wf-grid-single"
      >
        {!readOnly && onCreateCategory && (
          <form
            className="wt-cat-editor"
            noValidate
            onSubmit={event => {
              event.preventDefault();
              if (locked || !draftName.trim()) return;
              onCreateCategory();
            }}
          >
            <h3>Add {activeKind} category</h3>
            <div className="wt-cat-editor-grid">
              <TextField
                label="Category name"
                maxLength={60}
                value={draftName}
                disabled={locked}
                error={draftError}
                hint="Names are unique per direction."
                onChange={event => onChangeDraftName?.(event.target.value)}
              />
              <div className="wt-wf-actions wt-wf-align-end">
                <Button
                  type="submit"
                  icon="add"
                  disabled={locked || !draftName.trim()}
                  aria-busy={isPending || undefined}
                >
                  {isPending ? "Saving…" : "Add category"}
                </Button>
              </div>
            </div>
          </form>
        )}

        {status === "error" && (
          <StateNotice
            tone="error"
            title="Category update failed"
            message={statusMessage || "Your existing categories and links are unchanged."}
            actionLabel={onRetryMutation ? "Retry" : undefined}
            onAction={onRetryMutation}
            disabled={isPending || offline || disabled}
          />
        )}
        {status === "success" && statusMessage && (
          <StateNotice tone="success" message={statusMessage} />
        )}

        <StateView
          state={state === "ready" && ofKind.length === 0 ? "empty" : state}
          loadingLabel="Loading categories…"
          errorTitle="Categories unavailable"
          errorMessage={errorMessage}
          onRetry={onRetry}
          offline={offline}
          emptyIcon="category"
          emptyTitle={"No " + activeKind + " categories yet"}
          emptyMessage="Entries without a category remain visible as Uncategorized."
        >
          {hasArchived && (
            <div className="wt-chips">
              <FilterChip
                label="Show archived"
                icon="archive"
                selected={showArchived}
                onChange={setShowArchived}
              />
            </div>
          )}

          {visible.length === 0 ? (
            <StateNotice
              tone="neutral"
              icon="archive"
              title="All categories are archived"
              message="Show archived categories to view or restore them."
              actionLabel="Show archived"
              onAction={() => setShowArchived(true)}
            />
          ) : (
          <ul className="wt-wf-group wt-wf-reset-list" aria-label={activeKind + " categories list"}>
            {visible.map(cat => (
              <li key={cat.id}>
                <article className="wt-cat-row" data-archived={cat.archived || undefined}>
                  {editingId === cat.id && !readOnly ? (
                    <form
                      className="wt-wf-grid-single wt-wf-full"
                      onSubmit={event => submitRename(event, cat)}
                    >
                      <TextField
                        label={"Rename " + cat.name}
                        maxLength={60}
                        value={editingName}
                        disabled={locked}
                        error={renameError}
                        required
                        onChange={event => setEditingName(event.target.value)}
                      />
                      <WorkflowDialogActions
                        cancelLabel="Cancel"
                        onCancel={() => closeRename(cat.id)}
                        confirmType="submit"
                        confirmLabel="Save name"
                        pending={isPending}
                        disabled={disabled || !editingName.trim()}
                        offline={offline}
                      />
                    </form>
                  ) : (
                    <>
                      <div className="wt-cat-info">
                        <div className="wt-wf-title-row">
                          <span>{cat.name}</span>
                          {cat.isSystem && <StatusPill label="Default" tone="neutral" />}
                          {cat.archived && <StatusPill label="Archived" icon="archive" tone="neutral" />}
                        </div>
                        <span className="wt-caption">
                          {cat.entryCount != null
                            ? cat.entryCount + (cat.entryCount === 1 ? " linked entry" : " linked entries")
                            : "Usage count unavailable"}
                          {cat.totalLabel && (
                            <> · <MoneyValue value={cat.totalLabel} wrap /></>
                          )}
                        </span>
                      </div>
                      {!readOnly && (
                        <div className="wt-wf-actions">
                          {onRenameCategory && !cat.archived && (
                            <Button
                              ref={el => {
                                if (el) renameRefs.current.set(cat.id, el);
                                else renameRefs.current.delete(cat.id);
                              }}
                              variant="text"
                              icon="edit"
                              aria-label={"Rename " + cat.name}
                              disabled={locked}
                              onClick={() => startRename(cat)}
                            >
                              Rename
                            </Button>
                          )}
                          {onArchiveToggle && (
                            <Button
                              variant="text"
                              icon={cat.archived ? "unarchive" : "archive"}
                              aria-label={(cat.archived ? "Restore " : "Archive ") + cat.name}
                              disabled={locked}
                              onClick={() => onArchiveToggle(cat.id, !cat.archived)}
                            >
                              {cat.archived ? "Restore" : "Archive"}
                            </Button>
                          )}
                          {onRequestDelete && !cat.isSystem && (
                            <Button
                              variant="text"
                              icon="remove"
                              aria-label={"Delete " + cat.name}
                              disabled={locked}
                              onClick={() => onRequestDelete(cat.id)}
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </article>
              </li>
            ))}
          </ul>
          )}
        </StateView>
      </div>

      {reassignDialog && (
        <Modal
          title={"Delete “" + reassignDialog.categoryName + "”?"}
          onDismiss={reassignDialog.pending ? undefined : reassignDialog.onCancel}
          actions={
            <WorkflowDialogActions
              cancelLabel="Cancel"
              onCancel={reassignDialog.onCancel}
              confirmVariant="danger"
              confirmLabel={reassignDialog.affectedCount > 0 ? "Reassign & delete" : "Delete category"}
              pendingLabel="Deleting…"
              pending={reassignDialog.pending}
              disabled={disabled || (reassignDialog.affectedCount > 0 && !reassignDialog.targetCategoryId)}
              offline={offline}
              onConfirm={reassignDialog.onConfirm}
            />
          }
        >
          <div className="wt-wf-grid-single">
            {reassignDialog.affectedCount > 0 ? (
              <>
                <StateNotice
                  tone="warning"
                  icon="warning"
                  message={
                    reassignDialog.affectedCount +
                    (reassignDialog.affectedCount === 1 ? " existing entry uses " : " existing entries use ") +
                    "this category. Choose a replacement before deleting."
                  }
                />
                <SelectField
                  label="Move entries to"
                  value={reassignDialog.targetCategoryId || ""}
                  disabled={reassignDialog.pending}
                  onChange={event => reassignDialog.onChangeTarget?.(event.target.value)}
                >
                  <option value="">Choose a category</option>
                  <option value="__uncategorized__">Uncategorized</option>
                  {(reassignDialog.replacementOptions || []).map(option => (
                    <option key={option.id} value={option.id}>{option.name}</option>
                  ))}
                </SelectField>
              </>
            ) : (
              <span className="wt-caption">No entries currently use this category.</span>
            )}
            {reassignDialog.error && <StateNotice tone="error" message={reassignDialog.error} />}
          </div>
        </Modal>
      )}
    </section>
  );
}

export default CategoryManagerPanel;
