import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  Pencil,
  Check,
  X,
  RotateCcw,
  Undo2,
  Download,
  FilterX,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Rows3,
  LayoutList,
} from "lucide-react";
import Papa from "papaparse";

/* ------------------------------------------------------------------ */
/*  Data generation                                                    */
/* ------------------------------------------------------------------ */

const FIRST_NAMES = [
  "Aarav", "Isha", "Kabir", "Meera", "Rohan", "Diya", "Vihaan", "Anaya",
  "Arjun", "Priya", "Karan", "Neha", "Aditya", "Tara", "Sameer", "Ritika",
  "Dev", "Aisha", "Yusuf", "Simran", "Nikhil", "Pooja", "Rahul", "Kavya",
  "Amit", "Sneha", "Varun", "Ananya", "Ishaan", "Lavanya",
];
const LAST_NAMES = [
  "Sharma", "Verma", "Gupta", "Mehta", "Kapoor", "Chatterjee", "Nair",
  "Reddy", "Iyer", "Malhotra", "Bose", "Rao", "Joshi", "Chowdhury", "Singh",
  "Pillai", "Menon", "Desai", "Agarwal", "Bhatt",
];
const DEPARTMENTS = [
  "Engineering", "Sales", "Marketing", "Finance", "Human Resources",
  "Operations", "Support", "Design",
];
const ROLES = [
  "Manager", "Analyst", "Specialist", "Coordinator", "Director",
  "Associate", "Lead", "Intern",
];
const STATUSES = ["Active", "Active", "Active", "On Leave", "Inactive"];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[randomInt(0, arr.length - 1)];
}

function generateRows(count) {
  const rows = new Array(count);
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    const id = i + 1;
    rows[i] = {
      id,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${id}@company.com`,
      department: pick(DEPARTMENTS),
      role: pick(ROLES),
      salary: randomInt(42000, 186000),
      quantity: randomInt(1, 500),
      status: pick(STATUSES),
    };
  }
  return rows;
}

const ROW_COUNT = 10000;
const ROW_HEIGHT = 44;
const VIEWPORT_HEIGHT = 520;
const BUFFER_ROWS = 8;

const COLUMNS = [
  { key: "id", label: "ID", type: "text", editable: false, width: 70, sortable: true, filterType: "none" },
  { key: "name", label: "Name", type: "text", editable: true, width: 180, sortable: true, filterType: "text" },
  { key: "email", label: "Email", type: "text", editable: true, width: 240, sortable: true, filterType: "text" },
  { key: "department", label: "Department", type: "text", editable: false, width: 150, sortable: true, filterType: "select" },
  { key: "role", label: "Role", type: "text", editable: true, width: 140, sortable: true, filterType: "text" },
  { key: "salary", label: "Salary", type: "number", editable: true, width: 130, sortable: true, filterType: "range" },
  { key: "quantity", label: "Qty", type: "number", editable: true, width: 90, sortable: true, filterType: "range" },
  { key: "status", label: "Status", type: "text", editable: false, width: 110, sortable: true, filterType: "select" },
];

const EDITABLE_FIELDS = COLUMNS.filter((c) => c.editable).map((c) => c.key);

function formatCurrency(n) {
  return "₹" + Number(n).toLocaleString("en-IN");
}

/* ------------------------------------------------------------------ */
/*  Context + reducer                                                  */
/* ------------------------------------------------------------------ */

const TableStateContext = createContext(null);
const TableDispatchContext = createContext(null);

function buildOriginals(rows) {
  const map = {};
  rows.forEach((r) => {
    map[r.id] = { ...r };
  });
  return map;
}

function rowIsDirty(row, original) {
  if (!original) return false;
  return EDITABLE_FIELDS.some((f) => String(row[f]) !== String(original[f]));
}

const initialFilters = {
  name: "",
  email: "",
  department: "",
  role: "",
  status: "",
  salary: { min: "", max: "" },
  quantity: { min: "", max: "" },
};

function initTableState(rows) {
  return {
    rows,
    originals: buildOriginals(rows),
    editingId: null,
    draft: null,
    dirty: {},
    history: [],
    filters: initialFilters,
    sort: [],
    mode: "virtual",
    page: 1,
    pageSize: 50,
  };
}

function tableReducer(state, action) {
  switch (action.type) {
    case "START_EDIT": {
      const row = state.rows.find((r) => r.id === action.id);
      if (!row) return state;
      const draft = {};
      EDITABLE_FIELDS.forEach((f) => {
        draft[f] = row[f];
      });
      return { ...state, editingId: action.id, draft };
    }
    case "DRAFT_CHANGE": {
      if (state.editingId == null) return state;
      return {
        ...state,
        draft: { ...state.draft, [action.field]: action.value },
      };
    }
    case "SAVE_EDIT": {
      const { editingId, draft } = state;
      if (editingId == null || !draft) return state;
      const idx = state.rows.findIndex((r) => r.id === editingId);
      if (idx === -1) return state;
      const prevRow = state.rows[idx];
      const newRow = { ...prevRow, ...draft };
      const rows = state.rows.slice();
      rows[idx] = newRow;
      const dirty = { ...state.dirty };
      if (rowIsDirty(newRow, state.originals[editingId])) {
        dirty[editingId] = true;
      } else {
        delete dirty[editingId];
      }
      const history = state.history.concat([{ id: editingId, prevRow }]);
      return {
        ...state,
        rows,
        dirty,
        history,
        editingId: null,
        draft: null,
      };
    }
    case "CANCEL_EDIT":
      return { ...state, editingId: null, draft: null };
    case "UNDO_ROW": {
      const original = state.originals[action.id];
      if (!original) return state;
      const idx = state.rows.findIndex((r) => r.id === action.id);
      if (idx === -1) return state;
      const rows = state.rows.slice();
      rows[idx] = { ...original };
      const dirty = { ...state.dirty };
      delete dirty[action.id];
      return { ...state, rows, dirty };
    }
    case "UNDO_LAST": {
      if (state.history.length === 0) return state;
      const history = state.history.slice();
      const last = history.pop();
      const idx = state.rows.findIndex((r) => r.id === last.id);
      if (idx === -1) return { ...state, history };
      const rows = state.rows.slice();
      rows[idx] = last.prevRow;
      const dirty = { ...state.dirty };
      if (rowIsDirty(last.prevRow, state.originals[last.id])) {
        dirty[last.id] = true;
      } else {
        delete dirty[last.id];
      }
      return { ...state, rows, dirty, history };
    }
    case "DISCARD_ALL_CHANGES": {
      const rows = state.rows.map((r) => ({ ...state.originals[r.id] }));
      return { ...state, rows, dirty: {}, history: [] };
    }
    case "SET_TEXT_FILTER":
      return {
        ...state,
        filters: { ...state.filters, [action.key]: action.value },
        page: 1,
      };
    case "SET_RANGE_FILTER":
      return {
        ...state,
        filters: {
          ...state.filters,
          [action.key]: { ...state.filters[action.key], [action.bound]: action.value },
        },
        page: 1,
      };
    case "CLEAR_FILTERS":
      return { ...state, filters: initialFilters, page: 1 };
    case "TOGGLE_SORT": {
      const { key, additive } = action;
      let sort = state.sort.slice();
      const idx = sort.findIndex((s) => s.key === key);
      if (!additive) {
        if (sort.length === 1 && idx === 0) {
          if (sort[0].dir === "asc") {
            sort = [{ key, dir: "desc" }];
          } else {
            sort = [];
          }
        } else {
          sort = [{ key, dir: "asc" }];
        }
      } else {
        if (idx === -1) {
          sort.push({ key, dir: "asc" });
        } else if (sort[idx].dir === "asc") {
          sort[idx] = { key, dir: "desc" };
        } else {
          sort.splice(idx, 1);
        }
      }
      return { ...state, sort };
    }
    case "SET_MODE":
      return { ...state, mode: action.mode, page: 1 };
    case "SET_PAGE":
      return { ...state, page: action.page };
    case "SET_PAGE_SIZE":
      return { ...state, pageSize: action.pageSize, page: 1 };
    default:
      return state;
  }
}

function TableProvider({ children, initialRows }) {
  const [state, dispatch] = useReducer(tableReducer, initialRows, initTableState);
  return (
    <TableStateContext.Provider value={state}>
      <TableDispatchContext.Provider value={dispatch}>
        {children}
      </TableDispatchContext.Provider>
    </TableStateContext.Provider>
  );
}

function useTableState() {
  return useContext(TableStateContext);
}
function useTableDispatch() {
  return useContext(TableDispatchContext);
}

/* ------------------------------------------------------------------ */
/*  Filtering + sorting                                                */
/* ------------------------------------------------------------------ */

function applyFilters(rows, filters) {
  const nameQ = filters.name.trim().toLowerCase();
  const emailQ = filters.email.trim().toLowerCase();
  const roleQ = filters.role.trim().toLowerCase();
  const { department, status } = filters;
  const salaryMin = filters.salary.min === "" ? null : Number(filters.salary.min);
  const salaryMax = filters.salary.max === "" ? null : Number(filters.salary.max);
  const qtyMin = filters.quantity.min === "" ? null : Number(filters.quantity.min);
  const qtyMax = filters.quantity.max === "" ? null : Number(filters.quantity.max);

  return rows.filter((r) => {
    if (nameQ && !r.name.toLowerCase().includes(nameQ)) return false;
    if (emailQ && !r.email.toLowerCase().includes(emailQ)) return false;
    if (roleQ && !r.role.toLowerCase().includes(roleQ)) return false;
    if (department && r.department !== department) return false;
    if (status && r.status !== status) return false;
    if (salaryMin !== null && r.salary < salaryMin) return false;
    if (salaryMax !== null && r.salary > salaryMax) return false;
    if (qtyMin !== null && r.quantity < qtyMin) return false;
    if (qtyMax !== null && r.quantity > qtyMax) return false;
    return true;
  });
}

function applySort(rows, sort) {
  if (sort.length === 0) return rows;
  const numericKeys = new Set(["salary", "quantity", "id"]);
  const sorted = rows.slice();
  sorted.sort((a, b) => {
    for (const { key, dir } of sort) {
      let cmp;
      if (numericKeys.has(key)) {
        cmp = a[key] - b[key];
      } else {
        cmp = String(a[key]).localeCompare(String(b[key]));
      }
      if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
    }
    return 0;
  });
  return sorted;
}

/* ------------------------------------------------------------------ */
/*  Small presentational pieces                                        */
/* ------------------------------------------------------------------ */

function StatusPill({ status }) {
  const cls =
    status === "Active"
      ? "pill pill-active"
      : status === "On Leave"
      ? "pill pill-leave"
      : "pill pill-inactive";
  return <span className={cls}>{status}</span>;
}

function SortIcon({ dir }) {
  if (dir === "asc") return <ArrowUp size={14} />;
  if (dir === "desc") return <ArrowDown size={14} />;
  return <ArrowUpDown size={14} className="sort-icon-idle" />;
}

function HeaderCell({ col, sort, onSort }) {
  const entry = sort.find((s) => s.key === col.key);
  const priority = sort.length > 1 && entry ? sort.indexOf(entry) + 1 : null;
  if (!col.sortable) {
    return (
      <th style={{ width: col.width }} className="th">
        <span className="th-label">{col.label}</span>
      </th>
    );
  }
  return (
    <th style={{ width: col.width }} className="th">
      <button
        className="th-sort-btn"
        onClick={(e) => onSort(col.key, e.shiftKey)}
        title="Click to sort. Shift+click to add a secondary sort."
      >
        <span className="th-label">{col.label}</span>
        <SortIcon dir={entry ? entry.dir : null} />
        {priority && <span className="sort-badge">{priority}</span>}
      </button>
    </th>
  );
}

function FilterCell({ col, filters, dispatch }) {
  if (col.filterType === "none") return <td className="filter-td" />;
  if (col.filterType === "text") {
    return (
      <td className="filter-td">
        <input
          className="filter-input"
          type="text"
          placeholder={`Filter ${col.label.toLowerCase()}…`}
          value={filters[col.key]}
          onChange={(e) =>
            dispatch({ type: "SET_TEXT_FILTER", key: col.key, value: e.target.value })
          }
        />
      </td>
    );
  }
  if (col.filterType === "select") {
    const options = col.key === "department" ? DEPARTMENTS : ["Active", "On Leave", "Inactive"];
    return (
      <td className="filter-td">
        <select
          className="filter-select"
          value={filters[col.key]}
          onChange={(e) =>
            dispatch({ type: "SET_TEXT_FILTER", key: col.key, value: e.target.value })
          }
        >
          <option value="">All</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </td>
    );
  }
  if (col.filterType === "range") {
    const range = filters[col.key];
    return (
      <td className="filter-td">
        <div className="range-filter">
          <input
            className="filter-input filter-input-range"
            type="number"
            placeholder="Min"
            value={range.min}
            onChange={(e) =>
              dispatch({
                type: "SET_RANGE_FILTER",
                key: col.key,
                bound: "min",
                value: e.target.value,
              })
            }
          />
          <span className="range-dash">–</span>
          <input
            className="filter-input filter-input-range"
            type="number"
            placeholder="Max"
            value={range.max}
            onChange={(e) =>
              dispatch({
                type: "SET_RANGE_FILTER",
                key: col.key,
                bound: "max",
                value: e.target.value,
              })
            }
          />
        </div>
      </td>
    );
  }
  return <td className="filter-td" />;
}

/* ------------------------------------------------------------------ */
/*  Row                                                                 */
/* ------------------------------------------------------------------ */

function DataRow({ row, isEditing, draft, isDirty, onStartEdit, onSave, onCancel, onUndo }) {
  const dispatch = useTableDispatch();

  const draftInvalid =
    isEditing &&
    ((Number.isNaN(Number(draft.salary)) || Number(draft.salary) < 0) ||
      (Number.isNaN(Number(draft.quantity)) || Number(draft.quantity) < 0) ||
      draft.name.trim() === "" ||
      draft.email.trim() === "");

  return (
    <tr className={`data-row ${isDirty ? "row-dirty" : ""} ${isEditing ? "row-editing" : ""}`}>
      <td className="td td-id">{row.id}</td>
      <td className="td">
        {isEditing ? (
          <input
            className="cell-input"
            value={draft.name}
            onChange={(e) => dispatch({ type: "DRAFT_CHANGE", field: "name", value: e.target.value })}
          />
        ) : (
          row.name
        )}
      </td>
      <td className="td">
        {isEditing ? (
          <input
            className="cell-input"
            type="email"
            value={draft.email}
            onChange={(e) => dispatch({ type: "DRAFT_CHANGE", field: "email", value: e.target.value })}
          />
        ) : (
          <span className="mono-cell email-cell">{row.email}</span>
        )}
      </td>
      <td className="td">{row.department}</td>
      <td className="td">
        {isEditing ? (
          <input
            className="cell-input"
            value={draft.role}
            onChange={(e) => dispatch({ type: "DRAFT_CHANGE", field: "role", value: e.target.value })}
          />
        ) : (
          row.role
        )}
      </td>
      <td className="td td-numeric">
        {isEditing ? (
          <input
            className="cell-input cell-input-numeric"
            type="number"
            value={draft.salary}
            onChange={(e) => dispatch({ type: "DRAFT_CHANGE", field: "salary", value: e.target.value })}
          />
        ) : (
          <span className="mono-cell">{formatCurrency(row.salary)}</span>
        )}
      </td>
      <td className="td td-numeric">
        {isEditing ? (
          <input
            className="cell-input cell-input-numeric"
            type="number"
            value={draft.quantity}
            onChange={(e) => dispatch({ type: "DRAFT_CHANGE", field: "quantity", value: e.target.value })}
          />
        ) : (
          <span className="mono-cell">{row.quantity}</span>
        )}
      </td>
      <td className="td">
        <StatusPill status={row.status} />
      </td>
      <td className="td td-actions">
        {isEditing ? (
          <div className="action-group">
            <button
              className="icon-btn icon-btn-save"
              disabled={draftInvalid}
              title="Save"
              onClick={onSave}
            >
              <Check size={15} />
            </button>
            <button className="icon-btn icon-btn-cancel" title="Cancel" onClick={onCancel}>
              <X size={15} />
            </button>
          </div>
        ) : (
          <div className="action-group">
            <button className="icon-btn" title="Edit row" onClick={onStartEdit}>
              <Pencil size={15} />
            </button>
            {isDirty && (
              <button className="icon-btn icon-btn-undo" title="Revert to original" onClick={onUndo}>
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}

/* ------------------------------------------------------------------ */
/*  Main table (virtualized or paginated)                               */
/* ------------------------------------------------------------------ */

function DataTableApp() {
  const state = useTableState();
  const dispatch = useTableDispatch();
  const scrollRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);

  const filtered = useMemo(() => applyFilters(state.rows, state.filters), [state.rows, state.filters]);
  const sortedFiltered = useMemo(() => applySort(filtered, state.sort), [filtered, state.sort]);

  const dirtyCount = Object.keys(state.dirty).length;
  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (state.filters.name) n++;
    if (state.filters.email) n++;
    if (state.filters.role) n++;
    if (state.filters.department) n++;
    if (state.filters.status) n++;
    if (state.filters.salary.min !== "" || state.filters.salary.max !== "") n++;
    if (state.filters.quantity.min !== "" || state.filters.quantity.max !== "") n++;
    return n;
  }, [state.filters]);

  useEffect(() => {
    const handler = (e) => {
      if (dirtyCount > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyCount]);

  const handleScroll = useCallback((e) => {
    setScrollTop(e.target.scrollTop);
  }, []);

  const total = sortedFiltered.length;
  const visibleCount = Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT);
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER_ROWS);
  const endIndex = Math.min(total, startIndex + visibleCount + BUFFER_ROWS * 2);

  const pageCount = Math.max(1, Math.ceil(total / state.pageSize));
  const currentPage = Math.min(state.page, pageCount);
  const pageStart = (currentPage - 1) * state.pageSize;
  const pageEnd = Math.min(total, pageStart + state.pageSize);

  const visibleRows =
    state.mode === "virtual"
      ? sortedFiltered.slice(startIndex, endIndex)
      : sortedFiltered.slice(pageStart, pageEnd);

  const topSpacerHeight = state.mode === "virtual" ? startIndex * ROW_HEIGHT : 0;
  const bottomSpacerHeight = state.mode === "virtual" ? (total - endIndex) * ROW_HEIGHT : 0;

  const handleSort = useCallback(
    (key, shiftKey) => dispatch({ type: "TOGGLE_SORT", key, additive: shiftKey }),
    [dispatch]
  );

  const handleExportCsv = useCallback(() => {
    const csvRows = sortedFiltered.map((r) => ({
      ID: r.id,
      Name: r.name,
      Email: r.email,
      Department: r.department,
      Role: r.role,
      Salary: r.salary,
      Quantity: r.quantity,
      Status: r.status,
    }));
    const csv = Papa.unparse(csvRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "employee-data.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [sortedFiltered]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-title-block">
          <span className="app-eyebrow">Workforce Console</span>
          <h1 className="app-title">Employee Records</h1>
          <p className="app-subtitle">
            {total.toLocaleString()} of {state.rows.length.toLocaleString()} rows
            {activeFilterCount > 0 ? ` · ${activeFilterCount} filter${activeFilterCount > 1 ? "s" : ""} active` : ""}
          </p>
        </div>

        <div className="toolbar">
          <div className="mode-toggle" role="tablist" aria-label="Rendering mode">
            <button
              className={`mode-btn ${state.mode === "virtual" ? "mode-btn-active" : ""}`}
              onClick={() => dispatch({ type: "SET_MODE", mode: "virtual" })}
            >
              <Rows3 size={14} />
              Virtual scroll
            </button>
            <button
              className={`mode-btn ${state.mode === "pagination" ? "mode-btn-active" : ""}`}
              onClick={() => dispatch({ type: "SET_MODE", mode: "pagination" })}
            >
              <LayoutList size={14} />
              Pagination
            </button>
          </div>

          <button className="btn btn-ghost" onClick={() => dispatch({ type: "CLEAR_FILTERS" })}>
            <FilterX size={14} />
            Clear filters
          </button>

          <button
            className="btn btn-ghost"
            disabled={state.history.length === 0}
            onClick={() => dispatch({ type: "UNDO_LAST" })}
          >
            <Undo2 size={14} />
            Undo last save
          </button>

          <button className="btn btn-primary" onClick={handleExportCsv}>
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </header>

      {dirtyCount > 0 && (
        <div className="unsaved-banner">
          <AlertTriangle size={15} />
          <span>
            {dirtyCount} row{dirtyCount > 1 ? "s" : ""} with unsaved changes since load.
          </span>
          <button className="link-btn" onClick={() => dispatch({ type: "DISCARD_ALL_CHANGES" })}>
            Discard all
          </button>
        </div>
      )}

      <div className="table-frame">
        <div
          className="table-scroll"
          ref={scrollRef}
          onScroll={state.mode === "virtual" ? handleScroll : undefined}
          style={{ height: VIEWPORT_HEIGHT }}
        >
          <table className="data-table" style={{ tableLayout: "fixed" }}>
            <thead className="thead-sticky">
              <tr>
                {COLUMNS.map((col) => (
                  <HeaderCell key={col.key} col={col} sort={state.sort} onSort={handleSort} />
                ))}
                <th style={{ width: 110 }} className="th">
                  <span className="th-label">Actions</span>
                </th>
              </tr>
              <tr className="filter-row">
                {COLUMNS.map((col) => (
                  <FilterCell key={col.key} col={col} filters={state.filters} dispatch={dispatch} />
                ))}
                <td className="filter-td" />
              </tr>
            </thead>
            <tbody>
              {state.mode === "virtual" && topSpacerHeight > 0 && (
                <tr style={{ height: topSpacerHeight }} aria-hidden="true">
                  <td colSpan={COLUMNS.length + 1} style={{ padding: 0, border: "none" }} />
                </tr>
              )}

              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className="empty-state">
                    No rows match the current filters.
                  </td>
                </tr>
              )}

              {visibleRows.map((row) => {
                const isEditing = state.editingId === row.id;
                const isDirty = !!state.dirty[row.id];
                return (
                  <DataRow
                    key={row.id}
                    row={row}
                    isEditing={isEditing}
                    draft={isEditing ? state.draft : null}
                    isDirty={isDirty}
                    onStartEdit={() => dispatch({ type: "START_EDIT", id: row.id })}
                    onSave={() => dispatch({ type: "SAVE_EDIT" })}
                    onCancel={() => dispatch({ type: "CANCEL_EDIT" })}
                    onUndo={() => dispatch({ type: "UNDO_ROW", id: row.id })}
                  />
                );
              })}

              {state.mode === "virtual" && bottomSpacerHeight > 0 && (
                <tr style={{ height: bottomSpacerHeight }} aria-hidden="true">
                  <td colSpan={COLUMNS.length + 1} style={{ padding: 0, border: "none" }} />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {state.mode === "pagination" && (
        <div className="pagination-bar">
          <div className="page-size">
            <label>
              Rows per page
              <select
                value={state.pageSize}
                onChange={(e) => dispatch({ type: "SET_PAGE_SIZE", pageSize: Number(e.target.value) })}
              >
                {[25, 50, 100, 200].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="page-controls">
            <button
              className="icon-btn"
              disabled={currentPage <= 1}
              onClick={() => dispatch({ type: "SET_PAGE", page: currentPage - 1 })}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-status">
              Page {currentPage} of {pageCount} · {total === 0 ? 0 : pageStart + 1}–{pageEnd} of {total}
            </span>
            <button
              className="icon-btn"
              disabled={currentPage >= pageCount}
              onClick={() => dispatch({ type: "SET_PAGE", page: currentPage + 1 })}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      <style>{`
        * { box-sizing: border-box; }
        .app-shell {
          --bg: #f4f6f8;
          --surface: #ffffff;
          --border: #e2e8f0;
          --text: #1e293b;
          --text-muted: #64748b;
          --accent: #0f766e;
          --accent-soft: #ccfbf1;
          --warn: #d97706;
          --warn-soft: #fef3c7;
          --danger: #e11d48;
          font-family: ui-sans-serif, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          background: var(--bg);
          color: var(--text);
          padding: 28px;
          border-radius: 16px;
          max-width: 1180px;
          margin: 0 auto;
        }
        .app-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 18px;
        }
        .app-eyebrow {
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-size: 11px;
          font-weight: 600;
          color: var(--accent);
        }
        .app-title {
          font-size: 26px;
          font-weight: 700;
          margin: 4px 0 2px;
          letter-spacing: -0.01em;
        }
        .app-subtitle {
          font-size: 13px;
          color: var(--text-muted);
          margin: 0;
        }
        .toolbar {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .mode-toggle {
          display: flex;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 3px;
          gap: 2px;
        }
        .mode-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          border: none;
          background: transparent;
          color: var(--text-muted);
          font-size: 12.5px;
          font-weight: 600;
          padding: 6px 10px;
          border-radius: 7px;
          cursor: pointer;
        }
        .mode-btn-active {
          background: var(--text);
          color: #fff;
        }
        .btn {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12.5px;
          font-weight: 600;
          padding: 8px 12px;
          border-radius: 9px;
          border: 1px solid var(--border);
          cursor: pointer;
          background: var(--surface);
          color: var(--text);
        }
        .btn:disabled { opacity: 0.45; cursor: not-allowed; }
        .btn-ghost:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
        .btn-primary {
          background: var(--accent);
          border-color: var(--accent);
          color: #fff;
        }
        .btn-primary:hover { background: #0d6058; }
        .unsaved-banner {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--warn-soft);
          color: #92400e;
          border: 1px solid #fde68a;
          padding: 9px 14px;
          border-radius: 10px;
          font-size: 13px;
          margin-bottom: 14px;
        }
        .link-btn {
          margin-left: auto;
          background: none;
          border: none;
          color: #92400e;
          text-decoration: underline;
          font-weight: 600;
          font-size: 13px;
          cursor: pointer;
        }
        .table-frame {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          overflow: hidden;
        }
        .table-scroll {
          overflow-y: auto;
          overflow-x: auto;
        }
        .data-table {
          border-collapse: collapse;
          width: 100%;
          font-size: 13.5px;
        }
        .thead-sticky { position: sticky; top: 0; z-index: 2; }
        .th {
          background: #f8fafc;
          border-bottom: 1px solid var(--border);
          text-align: left;
          padding: 0;
          height: 40px;
        }
        .th-sort-btn {
          display: flex;
          align-items: center;
          gap: 5px;
          width: 100%;
          height: 40px;
          padding: 0 10px;
          background: none;
          border: none;
          cursor: pointer;
          font: inherit;
          font-weight: 600;
          color: var(--text);
          position: relative;
        }
        .th-sort-btn:hover { background: #eef2f6; }
        .th-label {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          color: var(--text-muted);
        }
        .th-sort-btn:hover .th-label { color: var(--text); }
        .sort-icon-idle { opacity: 0.35; }
        .sort-badge {
          font-size: 10px;
          background: var(--accent);
          color: #fff;
          border-radius: 999px;
          width: 15px;
          height: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: 2px;
        }
        .filter-row .filter-td {
          background: #fbfcfd;
          border-bottom: 1px solid var(--border);
          padding: 6px 8px;
        }
        .filter-input, .filter-select {
          width: 100%;
          font-size: 12.5px;
          padding: 5px 7px;
          border: 1px solid var(--border);
          border-radius: 6px;
          background: #fff;
          color: var(--text);
        }
        .filter-input:focus, .filter-select:focus, .cell-input:focus {
          outline: 2px solid var(--accent);
          outline-offset: 0;
          border-color: var(--accent);
        }
        .range-filter { display: flex; align-items: center; gap: 4px; }
        .filter-input-range { width: 100%; min-width: 0; }
        .range-dash { color: var(--text-muted); font-size: 11px; }
        .td {
          padding: 0 10px;
          height: ${ROW_HEIGHT}px;
          border-bottom: 1px solid var(--border);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .td-id { color: var(--text-muted); font-variant-numeric: tabular-nums; }
        .td-numeric { text-align: right; }
        .mono-cell {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 12.5px;
        }
        .email-cell { color: var(--text-muted); }
        .data-row:hover { background: #f8fafc; }
        .row-dirty { box-shadow: inset 3px 0 0 var(--warn); }
        .row-editing { background: var(--accent-soft); }
        .row-editing:hover { background: var(--accent-soft); }
        .cell-input {
          width: 100%;
          font: inherit;
          padding: 5px 7px;
          border: 1px solid var(--border);
          border-radius: 6px;
        }
        .cell-input-numeric { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
        .td-actions { width: 110px; }
        .action-group { display: flex; gap: 4px; }
        .icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border-radius: 7px;
          border: 1px solid var(--border);
          background: #fff;
          color: var(--text-muted);
          cursor: pointer;
        }
        .icon-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
        .icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .icon-btn-save:hover:not(:disabled) { border-color: #16a34a; color: #16a34a; }
        .icon-btn-cancel:hover { border-color: var(--danger); color: var(--danger); }
        .icon-btn-undo { color: var(--warn); border-color: #fde68a; }
        .pill {
          display: inline-block;
          font-size: 11.5px;
          font-weight: 600;
          padding: 3px 9px;
          border-radius: 999px;
        }
        .pill-active { background: #dcfce7; color: #166534; }
        .pill-leave { background: #fef3c7; color: #92400e; }
        .pill-inactive { background: #f1f5f9; color: #475569; }
        .empty-state {
          text-align: center;
          padding: 40px 10px;
          color: var(--text-muted);
          font-size: 13px;
        }
        .pagination-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 14px;
          font-size: 13px;
          color: var(--text-muted);
        }
        .page-size select {
          margin-left: 8px;
          border: 1px solid var(--border);
          border-radius: 6px;
          padding: 4px 6px;
          font-size: 12.5px;
        }
        .page-controls { display: flex; align-items: center; gap: 10px; }
        .page-status { font-variant-numeric: tabular-nums; }
      `}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Root export                                                        */
/* ------------------------------------------------------------------ */

const Home = () => {
  const initialRows = useMemo(() => generateRows(ROW_COUNT), []);
  return (
    <TableProvider initialRows={initialRows}>
      <DataTableApp />
    </TableProvider>
  );
};

export default Home;