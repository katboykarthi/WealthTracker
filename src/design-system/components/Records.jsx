import { useEffect, useRef, useState } from "react";
import { Button, IconButton, SelectField, TextField } from "./Controls";
import { ChoiceMenu } from "./ChoiceMenu";
import { FilterChip, InputChip } from "./Chips";
import { addTerm, matchingRecords } from "./recordFilters";
import { EmptyState } from "./Finance";
import { Modal } from "./Modal";
import "./records.css";

const pageSize = 10;

export function RecordBrowser({ records, label, sorts, filter, quickFilters = [], ...props }) {
  const search = useRef(null);
  const [query, setQuery] = useState("");
  const [terms, setTerms] = useState([]);
  const [active, setActive] = useState([]);
  const [sort, setSort] = useState(sorts[0].label);
  const [category, setCategory] = useState("all");
  const checks = quickFilters.filter(item => active.includes(item.id)).map(item => item.matches);
  if (category !== "all") checks.push(row => filter.value(row) === category);
  const rows = matchingRecords(records, [...terms, query], checks)
    .sort(sorts.find(option => option.label === sort).compare);
  const filtered = Boolean(checks.length || terms.length || query.trim());
  const available = quickFilters.filter(item => active.includes(item.id) || records.some(item.matches));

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
    search.current.focus();
  }

  return (
    <div className="wt-browser">
      <div className="wt-filters" data-pair={!filter}>
        <TextField ref={search} label={"Search " + label} type="search" value={query}
          hint={query.trim() ? "Press Enter to keep this term and add another." : undefined}
          enterKeyHint="search" onKeyDown={keepTerm}
          onChange={event => setQuery(event.target.value)} />
        {filter && (
          <SelectField label={filter.label} value={category} onChange={event => setCategory(event.target.value)}>
            <option value="all">All types</option>
            {filter.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </SelectField>
        )}
        <ChoiceMenu label="Sort by" value={sort} onChange={setSort}
          options={sorts.map(({ label }) => ({ id: label, label }))} />
      </div>
      {(available.length > 0 || filtered) && (
        <div className="wt-chips" role="group" aria-label={"Filter " + label}>
          {available.map(item => (
            <FilterChip key={item.id} label={item.label} icon={item.icon} selected={active.includes(item.id)}
              onChange={next => setActive(next ? [...active, item.id] : active.filter(id => id !== item.id))} />
          ))}
          {terms.map(term => (
            <InputChip key={"term-" + term} label={term} removeLabel={"Remove search term " + term}
              onRemove={() => { setTerms(terms.filter(entry => entry !== term)); search.current.focus(); }} />
          ))}
          {filtered && <Button variant="text" onClick={clear}>Clear filters</Button>}
        </div>
      )}
      {filtered && <span className="wt-caption" role="status">
        Showing {rows.length} of {records.length}. Filters only affect this list.
      </span>}
      {rows.length
        ? <Records key={JSON.stringify([category, query, terms, active, sort])} rows={rows} label={label} {...props} />
        : <EmptyState icon="search" title="No matches">Try another search or filter.</EmptyState>}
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

function PageCheckbox({ checked, mixed, toggle }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.indeterminate = mixed; }, [mixed]);
  return (
    <label className="wt-checkbox">
      <input type="checkbox" checked={checked} ref={ref} onChange={toggle} />
      Select page
    </label>
  );
}

// The same column definitions and cells supply the table and narrow card views.
export function Records({ rows, label, columns, onEdit, onDelete, rowKey = row => JSON.stringify(row.id),
  selectionKey = row => row.id, describe = row => row.name }) {
  const [current, setCurrent] = useState(1);
  const [ids, setIds] = useState(new Set());
  const [pending, setPending] = useState(null);
  const status = useRef(null);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(current, pages);
  const start = (page - 1) * pageSize;
  const visible = rows.slice(start, start + pageSize);
  const selected = ids.size ? rows.filter(row => ids.has(selectionKey(row))) : [];
  const count = visible.filter(row => ids.has(selectionKey(row))).length;
  const checked = count === visible.length;
  const changed = pending && (selected.length !== pending.length || pending.some((row, i) => row !== selected[i]));

  function toggle(items, remove) {
    const next = new Set(ids);
    for (const item of items) {
      if (remove) next.delete(selectionKey(item));
      else next.add(selectionKey(item));
    }
    setIds(next);
  }

  function confirm() {
    if (changed) return;
    pending.forEach(row => onDelete(selectionKey(row)));
    setIds(new Set());
    setPending(null);
    status.current.focus();
  }

  function move(next) {
    setCurrent(next);
    status.current.focus();
    status.current.scrollIntoView({ block: "start" });
  }

  return (
    <div className="wt-records">
      <div className="wt-record-status" tabIndex={-1} ref={status}>
        {onDelete && <PageCheckbox checked={checked} mixed={count > 0 && !checked}
          toggle={() => toggle(visible, checked)} />}
        <span role="status">
          {pages > 1 ? (start + 1) + "–" + (start + visible.length) + " of " + rows.length
            : rows.length + (rows.length === 1 ? " record" : " records")}
        </span>
        {selected.length > 0 && (
          <Button variant="danger" icon="remove" onClick={() => setPending(selected)}>
            Delete ({selected.length})
          </Button>
        )}
      </div>
      <table className="wt-record-table" aria-label={label} data-editable={Boolean(onEdit)}>
        <thead>
          <tr>
            {onDelete && <th scope="col" className="wt-record-action">Select</th>}
            {columns.map(column => <th key={column.label} scope="col" data-number={column.numeric}>{column.label}</th>)}
            {onEdit && <th scope="col" className="wt-record-action">Edit</th>}
          </tr>
        </thead>
        <tbody>
          {visible.map(row => (
            <tr key={rowKey(row)} data-selected={ids.has(selectionKey(row))}>
              {onDelete && (
                <td className="wt-record-action">
                  <label className="wt-checkbox">
                    <input type="checkbox" checked={ids.has(selectionKey(row))} aria-label={"Select " + row.name}
                      onChange={event => toggle([row], !event.target.checked)} />
                  </label>
                </td>
              )}
              {columns.map(({ label: heading, render, numeric }, index) => index === 0
                ? <th scope="row" key={heading}>{render(row)}</th>
                : <td key={heading} data-number={numeric}>
                    <span className="wt-cell-label" aria-hidden="true">{heading}</span>
                    <div className={numeric ? "money" : undefined}>{render(row)}</div>
                  </td>
              )}
              {onEdit && <td className="wt-record-action">
                <IconButton icon="edit" label={"Edit " + row.name} onClick={() => onEdit(row)} />
              </td>}
            </tr>
          ))}
        </tbody>
      </table>
      {pages > 1 && (
        <div className="wt-pager">
          <Button variant="text" disabled={page === 1} onClick={() => move(1)}>First</Button>
          <Button variant="tonal" disabled={page === 1} onClick={() => move(page - 1)}>Previous</Button>
          <span>{page} / {pages}</span>
          <Button variant="tonal" disabled={page === pages} onClick={() => move(page + 1)}>Next</Button>
          <Button variant="text" disabled={page === pages} onClick={() => move(pages)}>Last</Button>
        </div>
      )}
      {pending && (
        <Modal contentLabel="Records to delete" title={pending.length === 1 ? "Delete this record?" : "Delete " + pending.length + " records?"}
          onDismiss={() => setPending(null)} actions={<>
            <Button variant="text" onClick={() => setPending(null)}>Cancel</Button>
            <Button variant="danger" disabled={changed} onClick={confirm}>Delete permanently</Button>
          </>}>
          {changed ? <p role="alert">The selection changed. Close this dialog and review the records again.</p> :
            <>This cannot be undone.
              <ul className="wt-delete-list">
                {pending.map(row => <li key={rowKey(row)}>{describe(row)}</li>)}
              </ul>
            </>}
        </Modal>
      )}
    </div>
  );
}
