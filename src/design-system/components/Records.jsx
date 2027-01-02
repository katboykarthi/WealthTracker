import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Checkbox } from "./Checkbox";
import { Button, IconButton, SelectField, TextField } from "./Controls";
import { ChoiceMenu } from "./ChoiceMenu";
import { FilterChip, InputChip } from "./Chips";
import { addTerm, matchingRecords } from "./recordFilters";
import { EmptyState } from "./Finance";
import { HoldToDeleteButton } from "./HoldToDeleteButton";
import { Modal } from "./Modal";
import { RowActionsMenu } from "./RowActions";
import {
  animateEmptyStateRise,
  animateRowCollapse,
  animateRowEnter,
  animateRowReorder,
} from "../motion/gsapMotion";
import "./records.css";

const pageSize = 10;

export function RecordBrowser({
  records, label, sorts, filter, quickFilters = [], getSearchText,
  compactFilters = false, toolbarTitle, ...props
}) {
  const search = useRef(null);
  const emptyRef = useRef(null);
  const [query, setQuery] = useState("");
  const [terms, setTerms] = useState([]);
  const [active, setActive] = useState([]);
  const [sort, setSort] = useState(sorts[0].label);
  const [category, setCategory] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(!compactFilters);
  const [searchOpen, setSearchOpen] = useState(!compactFilters);
  const checks = quickFilters.filter(item => active.includes(item.id)).map(item => item.matches);
  if (category !== "all") checks.push(row => filter.value(row) === category);
  const rows = matchingRecords(records, [...terms, query], checks, getSearchText)
    .sort(sorts.find(option => option.label === sort).compare);
  const filtered = Boolean(checks.length || terms.length || query.trim());
  const available = quickFilters.filter(item => active.includes(item.id) || records.some(item.matches));

  useEffect(() => {
    if (rows.length === 0 && emptyRef.current) animateEmptyStateRise(emptyRef.current);
  }, [rows.length]);

  useEffect(() => {
    if (compactFilters && searchOpen) search.current?.focus({ preventScroll: true });
  }, [compactFilters, searchOpen]);

  function keepTerm(event) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    setTerms(addTerm(terms, query));
    setQuery("");
  }

  function clear() {
    setTerms([]);
    setActive([]);
    setCategory("all");
    setQuery("");
    search.current?.focus();
  }

  const showSearch = !compactFilters || searchOpen || Boolean(query.trim() || terms.length);
  const showFilterBar = !compactFilters || filtersOpen || active.length > 0 || category !== "all";

  return (
    <div className="wt-browser">
      {compactFilters && (
        <div className="wt-compact-toolbar">
          <h2 className="wt-compact-toolbar-title">{toolbarTitle || "Transactions"}</h2>
          <div className="wt-compact-toolbar-actions">
            <IconButton
              icon="search"
              label={showSearch ? "Hide search" : "Search " + label}
              aria-expanded={showSearch}
              onClick={() => setSearchOpen(open => !open)}
            />
            <IconButton
              icon="filter"
              label={showFilterBar ? "Hide filters" : "Filter and sort " + label}
              aria-expanded={showFilterBar}
              onClick={() => setFiltersOpen(open => !open)}
            />
          </div>
        </div>
      )}
      {(showSearch || showFilterBar) && (
        <div className="wt-filters" data-pair={!filter || !showFilterBar}>
          {showSearch && (
            <TextField ref={search} label={"Search " + label} type="search" value={query}
              hint={query.trim() ? "Press Enter to keep this term and add another." : undefined}
              enterKeyHint="search" onKeyDown={keepTerm}
              onChange={event => setQuery(event.target.value)} />
          )}
          {showFilterBar && filter && (
            <SelectField label={filter.label} value={category} onChange={event => setCategory(event.target.value)}>
              <option value="all">All types</option>
              {filter.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </SelectField>
          )}
          {showFilterBar && (
            <ChoiceMenu label="Sort by" value={sort} onChange={setSort}
              options={sorts.map(({ label }) => ({ id: label, label }))} />
          )}
        </div>
      )}
      {((showFilterBar && available.length > 0) || filtered) && (
        <div className="wt-chips" role="group" aria-label={"Filter " + label}>
          {showFilterBar && available.map(item => (
            <FilterChip key={item.id} label={item.label} icon={item.icon} selected={active.includes(item.id)}
              onChange={next => setActive(next ? [...active, item.id] : active.filter(id => id !== item.id))} />
          ))}
          {terms.map(term => (
            <InputChip key={"term-" + term} label={term} removeLabel={"Remove search term " + term}
              onRemove={() => { setTerms(terms.filter(entry => entry !== term)); search.current?.focus(); }} />
          ))}
          {filtered && <Button variant="text" onClick={clear}>Clear filters</Button>}
        </div>
      )}
      {filtered && <span className="wt-caption" role="status">
        Showing {rows.length} of {records.length}. Filters only affect this list.
      </span>}
      {rows.length
        ? <Records filterKey={JSON.stringify([category, query, terms, active, sort])} rows={rows} label={label} {...props} />
        : <div ref={emptyRef}><EmptyState icon="search" title="No matches">Try another search or filter.</EmptyState></div>}
    </div>
  );
}

export function recordSorts(amount, extra = []) {
  return [
    { label: "Highest amount", compare: (a, b) => amount(b) - amount(a) },
    { label: "Lowest amount", compare: (a, b) => amount(a) - amount(b) },
    ...extra,
    { label: "Name A–Z", compare: (a, b) => String(a.name).localeCompare(String(b.name)) },
    { label: "Name Z–A", compare: (a, b) => String(b.name).localeCompare(String(a.name)) },
  ];
}

// The same column definitions and cells supply the table and narrow card views.
export function Records({ rows, label, columns, onEdit, onDelete, rowActions, filterKey, rowKey = row => JSON.stringify(row.id),
  selectionKey = row => row.id, describe = row => row.name, canDelete = () => true,
  compactRows = false, renderCompactRow, onOpenDetail }) {
  const [current, setCurrent] = useState(1);
  const [ids, setIds] = useState(new Set());
  const [selecting, setSelecting] = useState(false);
  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const confirmingRef = useRef(false);
  const cancelledRef = useRef(false);
  const status = useRef(null);
  const tbodyRef = useRef(null);
  const rowRefs = useRef(new Map());
  const prevOrderRef = useRef(null);
  const prevRectsRef = useRef(new Map());
  const prevPageRef = useRef(null);
  const prevFilterRef = useRef(filterKey);
  const swipeState = useRef(null);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(current, pages);
  const start = (page - 1) * pageSize;
  const visible = rows.slice(start, start + pageSize);
  const selected = ids.size ? rows.filter(row => ids.has(selectionKey(row))) : [];
  const count = visible.filter(row => ids.has(selectionKey(row))).length;
  const checked = visible.length > 0 && count === visible.length;
  const changed = pending && (selected.length !== pending.length || pending.some((row, i) => row !== selected[i]));
  const blocked = pending?.some(row => !canDelete(row));
  const hasActionCol = Boolean(onEdit || rowActions);
  const showMobileChecks = !compactRows || selecting || selected.length > 0;

  useEffect(() => {
    if (prevFilterRef.current !== filterKey) {
      prevFilterRef.current = filterKey;
      setCurrent(1);
      setIds(new Set());
    }
  }, [filterKey]);

  const visibleSignature = visible.map((row, idx) => String(rowKey(row) ?? idx)).join("\x1f");
  useLayoutEffect(() => {
    const keys = visibleSignature ? visibleSignature.split("\x1f") : [];
    const prev = prevOrderRef.current;
    const prevRects = prevRectsRef.current;
    const pageChanged = prevPageRef.current !== null && prevPageRef.current !== page;

    const nextRects = new Map();
    for (const key of keys) {
      const el = rowRefs.current.get(key);
      if (el) nextRects.set(key, el.getBoundingClientRect());
    }

    prevOrderRef.current = keys;
    prevRectsRef.current = nextRects;
    prevPageRef.current = page;
    if (!prev || !tbodyRef.current || pageChanged) return;

    const prevSet = new Set(prev);
    const addedKeys = keys.filter(k => !prevSet.has(k));
    const reordered =
      addedKeys.length === 0 &&
      keys.length === prev.length &&
      keys.some((k, i) => k !== prev[i]);

    if (addedKeys.length > 0 && addedKeys.length <= 3) {
      for (const key of addedKeys) {
        const el = rowRefs.current.get(key);
        if (el) animateRowEnter(el);
      }
      return;
    }

    if (reordered) {
      const moves = [];
      for (const key of keys) {
        const el = rowRefs.current.get(key);
        const oldRect = prevRects.get(key);
        const newRect = nextRects.get(key);
        if (el && oldRect && newRect) {
          moves.push({ el, dy: oldRect.top - newRect.top });
        }
      }
      animateRowReorder(`records-flip:${label}`, moves);
    }
  }, [label, page, visibleSignature]);

  useEffect(() => () => {
    cancelledRef.current = true;
  }, []);

  function dismiss() {
    cancelledRef.current = true;
    confirmingRef.current = false;
    setDeleting(false);
    setDeleteError("");
    setPending(null);
  }

  function toggle(items, remove) {
    const next = new Set(ids);
    for (const item of items) {
      if (remove) next.delete(selectionKey(item));
      else next.add(selectionKey(item));
    }
    setIds(next);
  }

  async function confirm() {
    if (!pending || changed || blocked || confirmingRef.current) return;
    const targets = pending;
    confirmingRef.current = true;
    cancelledRef.current = false;
    setDeleting(true);
    setDeleteError("");
    const collapseLast = targets.length === rows.length && targets.length === 1;
    const node = collapseLast ? rowRefs.current.get(rowKey(targets[0])) : null;
    if (node) {
      await animateRowCollapse(node);
      if (cancelledRef.current) {
        node.style.opacity = "";
        node.style.transform = "";
        return;
      }
    }
    if (cancelledRef.current) return;
    const results = targets.map(row => {
      try {
        return { row, value: onDelete(selectionKey(row)) };
      } catch (error) {
        return { row, error };
      }
    });
    const asyncResults = results.filter(item => typeof item.value?.then === "function");
    let failedRows = results.filter(item => item.error).map(item => item.row);
    if (asyncResults.length > 0) {
      const settled = await Promise.allSettled(asyncResults.map(item => item.value));
      if (cancelledRef.current) return;
      settled.forEach((outcome, index) => {
        if (outcome.status === "rejected") failedRows = [...failedRows, asyncResults[index].row];
      });
    }
    confirmingRef.current = false;
    setDeleting(false);
    if (failedRows.length > 0) {
      setIds(new Set(failedRows.map(selectionKey)));
      setPending(failedRows);
      setDeleteError(
        failedRows.length === 1
          ? "Could not delete this record. Check your connection and try again."
          : `Could not delete ${failedRows.length} records. Check your connection and try again.`
      );
      return;
    }
    setIds(new Set());
    setPending(null);
    status.current?.focus();
  }

  function move(next) {
    setCurrent(next);
    status.current.focus();
    status.current.scrollIntoView({ block: "start" });
  }

  function onRowPointerDown(event, row) {
    if (event.pointerType !== "touch") return;
    if (event.target.closest("button, input, label, a")) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    swipeState.current = { x: event.clientX, y: event.clientY, el: event.currentTarget, row, dx: 0, rtl };
  }

  function onRowPointerMove(event) {
    const drag = swipeState.current;
    if (!drag || event.pointerType !== "touch") return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(drag.dx) < 8) {
      swipeState.current = null;
      return;
    }
    const clamped = drag.rtl ? Math.min(88, Math.max(0, dx)) : Math.max(-88, Math.min(0, dx));
    drag.dx = clamped;
    drag.el.style.transform = clamped ? `translateX(${clamped}px)` : "";
    drag.el.toggleAttribute("data-swiping", Math.abs(clamped) >= 16);
  }

  function onRowPointerEnd() {
    const drag = swipeState.current;
    if (!drag) return;
    const { el, dx, row, rtl } = drag;
    swipeState.current = null;
    el.style.transform = "";
    el.removeAttribute("data-swiping");
    if (rtl ? dx >= 60 : dx <= -60) {
      if (onDelete && canDelete(row)) {
        setIds(new Set([selectionKey(row)]));
        setPending([row]);
      } else if (onEdit) {
        onEdit(row);
      }
    }
  }

  function buildActions(row) {
    const items = [];
    if (onEdit) items.push({ id: "edit", label: "Edit", icon: "edit", onSelect: () => onEdit(row) });
    if (rowActions) {
      for (const item of rowActions(row) || []) items.push(item);
    }
    if (onDelete) {
      items.push({
        id: "delete",
        label: "Delete",
        icon: "remove",
        danger: true,
        disabled: !canDelete(row),
        onSelect: () => {
          setIds(new Set([selectionKey(row)]));
          setPending([row]);
        },
      });
    }
    return items;
  }

  return (
    <div className="wt-records" data-compact={compactRows ? "true" : undefined}>
      <div className="wt-record-status" tabIndex={-1} ref={status}>
        {onDelete && (
          <span className={compactRows && !showMobileChecks ? "wt-compact-select-page" : undefined}>
            <Checkbox checked={checked} mixed={count > 0 && !checked}
              onChange={next => toggle(visible, !next)}>Select page</Checkbox>
          </span>
        )}
        {onDelete && compactRows && (
          <Button className="wt-compact-select-btn" variant="text" onClick={() => {
            if (showMobileChecks) {
              setSelecting(false);
              setIds(new Set());
            } else {
              setSelecting(true);
            }
          }}>
            {showMobileChecks ? "Done" : "Select"}
          </Button>
        )}
        <span role="status" dir="ltr">
          {pages > 1 ? (start + 1) + "–" + (start + visible.length) + " of " + rows.length
            : rows.length + (rows.length === 1 ? " record" : " records")}
        </span>
        {selected.length > 0 && (
          <div className="wt-bulk-bar">
            <Button variant="danger" icon="remove" onClick={() => setPending(selected)}>
              Delete ({selected.length})
            </Button>
          </div>
        )}
      </div>
      {compactRows && renderCompactRow && (
        <ul className="wt-compact-list" aria-label={label}>
          {(() => {
            const seenKeys = new Map();
            return visible.map((row, rowIndex) => {
              const raw = String(rowKey(row) ?? rowIndex);
              const seen = seenKeys.get(raw) || 0;
              seenKeys.set(raw, seen + 1);
              const key = seen === 0 ? raw : `${raw}#${seen}`;
              const isSelected = ids.has(selectionKey(row));
              return (
                <li key={key}>
                  <div
                    className="wt-compact-row"
                    data-selected={isSelected ? "true" : undefined}
                    onPointerDown={event => onRowPointerDown(event, row)}
                    onPointerMove={onRowPointerMove}
                    onPointerUp={onRowPointerEnd}
                    onPointerCancel={onRowPointerEnd}
                  >
                    {onDelete && showMobileChecks && (
                      <Checkbox checked={isSelected} label={"Select " + row.name}
                        onChange={next => toggle([row], !next)} />
                    )}
                    <button
                      type="button"
                      className="wt-compact-row-btn"
                      onClick={() => {
                        if (showMobileChecks && onDelete) toggle([row], isSelected);
                        else onOpenDetail?.(row);
                      }}
                    >
                      {renderCompactRow(row)}
                    </button>
                  </div>
                </li>
              );
            });
          })()}
        </ul>
      )}
      <table className="wt-record-table" aria-label={label}
        data-selectable={Boolean(onDelete)} data-editable={hasActionCol}>
        <thead>
          <tr>
            {onDelete && <th scope="col" className="wt-record-action">Select</th>}
            {columns.map(column => <th key={column.label} scope="col" data-number={column.numeric}>{column.label}</th>)}
            {hasActionCol && <th scope="col" className="wt-record-action">{rowActions ? "Actions" : "Edit"}</th>}
          </tr>
        </thead>
        <tbody ref={tbodyRef}>
          {(() => {
            const seenKeys = new Map();
            return visible.map((row, rowIndex) => {
              const raw = String(rowKey(row) ?? rowIndex);
              const count = seenKeys.get(raw) || 0;
              seenKeys.set(raw, count + 1);
              const key = count === 0 ? raw : `${raw}#${count}`;
              return (
              <tr
                key={key}
                ref={el => { if (el) rowRefs.current.set(key, el); else rowRefs.current.delete(key); }}
                data-selected={ids.has(selectionKey(row))}
                onPointerDown={event => onRowPointerDown(event, row)}
                onPointerMove={onRowPointerMove}
                onPointerUp={onRowPointerEnd}
                onPointerCancel={onRowPointerEnd}
              >
                {onDelete && (
                  <td className="wt-record-action">
                    <Checkbox checked={ids.has(selectionKey(row))} label={"Select " + row.name}
                      onChange={next => toggle([row], !next)} />
                  </td>
                )}
                {columns.map(({ label: heading, render, numeric }, index) => index === 0
                  ? <th scope="row" key={heading}>{render(row)}</th>
                  : <td key={heading} data-number={numeric}>
                      <span className="wt-cell-label" aria-hidden="true">{heading}</span>
                      <div className={numeric ? "money" : undefined}>{render(row)}</div>
                    </td>
                )}
                {hasActionCol && <td className="wt-record-action">
                  {rowActions
                    ? <RowActionsMenu label={"Actions for " + row.name} actions={buildActions(row)} />
                    : <IconButton icon="edit" label={"Edit " + row.name} onClick={() => onEdit(row)} />}
                </td>}
              </tr>
              );
            });
          })()}
        </tbody>
      </table>
      {pages > 1 && (
        <div className="wt-pager">
          <Button variant="text" disabled={page === 1} onClick={() => move(1)}>First</Button>
          <Button variant="tonal" disabled={page === 1} onClick={() => move(page - 1)}>Previous</Button>
          <span dir="ltr">{page} / {pages}</span>
          <Button variant="tonal" disabled={page === pages} onClick={() => move(page + 1)}>Next</Button>
          <Button variant="text" disabled={page === pages} onClick={() => move(pages)}>Last</Button>
        </div>
      )}
      {pending && (
        <Modal contentLabel="Records to delete" title={pending.length === 1 ? "Delete this record?" : "Delete " + pending.length + " records?"}
          onDismiss={dismiss} actions={<>
            <Button variant="text" onClick={dismiss}>Cancel</Button>
            <HoldToDeleteButton disabled={changed || blocked || deleting} onConfirm={confirm} aria-label="Hold 1.2s to delete permanently">
              Hold 1.2s
            </HoldToDeleteButton>
            <Button variant="tonal" disabled={changed || blocked || deleting} onClick={confirm}>Delete permanently</Button>
          </>}>
          {deleteError && <p role="alert" className="wt-loss">{deleteError}</p>}
          {changed ? <p role="alert">The selection changed. Close this dialog and review the records again.</p> :
            <>This cannot be undone. Hold the button for 1.2s (release cancels), or press Delete permanently for keyboard confirmation.
              <ul className="wt-delete-list">
                {pending.map(row => <li key={rowKey(row)}>{describe(row)}</li>)}
              </ul>
            </>}
        </Modal>
      )}
    </div>
  );
}
