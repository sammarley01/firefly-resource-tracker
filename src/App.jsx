import { useState, useEffect, useCallback } from 'react';
import {
  DndContext, closestCenter,
  PointerSensor, KeyboardSensor,
  useSensor, useSensors,
} from '@dnd-kit/core';
import {
  SortableContext, verticalListSortingStrategy,
  arrayMove, sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { v4 as uuidv4 } from 'uuid';
import SortableRow from './Row.jsx';
import { COLUMNS, STATUS_OPTIONS, DEFAULT_ROW, SAMPLE_DATA } from './constants.js';

const fmt = (n) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0,
  }).format(n);

export default function App() {
  // ── Data state ────────────────────────────────────────────────────────────
  const [rows, setRows] = useState(() => {
    try {
      const saved = localStorage.getItem('ff-resource-tracker-v1');
      return saved ? JSON.parse(saved) : SAMPLE_DATA;
    } catch { return SAMPLE_DATA; }
  });

  // ── Column state (dynamic — can rename, add, delete) ──────────────────────
  const [columns, setColumns] = useState(() => {
    try {
      const saved = localStorage.getItem('ff-resource-tracker-cols-v1');
      return saved ? JSON.parse(saved) : COLUMNS;
    } catch { return COLUMNS; }
  });

  const [sortConfig, setSortConfig] = useState(null);
  const [editingCell, setEditingCell] = useState(null);
  const [editingHeader, setEditingHeader] = useState(null); // colKey being renamed

  // ── Persistence ───────────────────────────────────────────────────────────
  useEffect(() => {
    localStorage.setItem('ff-resource-tracker-v1', JSON.stringify(rows));
  }, [rows]);

  useEffect(() => {
    localStorage.setItem('ff-resource-tracker-cols-v1', JSON.stringify(columns));
  }, [columns]);

  // ── Display order (sorted or natural) ─────────────────────────────────────
  const displayRows = sortConfig
    ? [...rows].sort((a, b) => {
        const av = a[sortConfig.key] ?? '';
        const bv = b[sortConfig.key] ?? '';
        const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
        return sortConfig.dir === 'asc' ? cmp : -cmp;
      })
    : rows;

  // ── DnD ───────────────────────────────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback(({ active, over }) => {
    if (!over || active.id === over.id) return;
    setRows(prev => {
      const base = sortConfig
        ? [...prev].sort((a, b) => {
            const av = a[sortConfig.key] ?? '';
            const bv = b[sortConfig.key] ?? '';
            const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
            return sortConfig.dir === 'asc' ? cmp : -cmp;
          })
        : prev;
      const oldIdx = base.findIndex(r => r.id === active.id);
      const newIdx = base.findIndex(r => r.id === over.id);
      return arrayMove(base, oldIdx, newIdx);
    });
    setSortConfig(null);
  }, [sortConfig]);

  // ── Row CRUD ──────────────────────────────────────────────────────────────
  const updateCell = useCallback((rowId, colKey, value) => {
    setRows(prev => prev.map(r => r.id === rowId ? { ...r, [colKey]: value } : r));
    setEditingCell(null);
  }, []);

  const addRow = useCallback(() => {
    const newRow = { ...DEFAULT_ROW, id: uuidv4() };
    setRows(prev => [...prev, newRow]);
    setTimeout(() => setEditingCell({ rowId: newRow.id, colKey: columns[0]?.key ?? 'initiative' }), 30);
  }, [columns]);

  const deleteRow = useCallback((id) => {
    if (window.confirm('Delete this initiative?')) {
      setRows(prev => prev.filter(r => r.id !== id));
    }
  }, []);

  // ── Column CRUD ───────────────────────────────────────────────────────────
  const addColumn = useCallback(() => {
    const key = `col_${uuidv4().slice(0, 8)}`;
    setColumns(prev => [...prev, { key, label: 'New Column', type: 'text', minW: 130 }]);
    // Auto-rename the new column
    setTimeout(() => setEditingHeader(key), 30);
  }, []);

  const renameColumn = useCallback((key, label) => {
    setColumns(prev => prev.map(c => c.key === key ? { ...c, label } : c));
  }, []);

  const deleteColumn = useCallback((key) => {
    if (columns.length <= 1) return;
    if (window.confirm(`Delete the "${columns.find(c => c.key === key)?.label}" column? The data in this column will be hidden but not erased.`)) {
      setColumns(prev => prev.filter(c => c.key !== key));
    }
  }, [columns]);

  // ── Sort ──────────────────────────────────────────────────────────────────
  const handleSort = useCallback((colKey) => {
    setSortConfig(prev => {
      if (!prev || prev.key !== colKey) return { key: colKey, dir: 'asc' };
      if (prev.dir === 'asc') return { key: colKey, dir: 'desc' };
      return null;
    });
  }, []);

  // ── Export / Import ───────────────────────────────────────────────────────
  const handleExport = useCallback(() => {
    const payload = { columns, rows };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `firefly-initiatives-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [rows, columns]);

  const handleImport = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          // Support both old format (array) and new format ({ columns, rows })
          const importedRows = Array.isArray(data) ? data : data.rows;
          const importedCols = Array.isArray(data) ? null : data.columns;
          if (!Array.isArray(importedRows)) throw new Error();
          if (window.confirm(`Import ${importedRows.length} initiatives? This replaces your current data.`)) {
            setRows(importedRows);
            if (importedCols) setColumns(importedCols);
          }
        } catch {
          alert('Invalid file — expected a Firefly initiatives JSON export.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, []);

  // ── Totals ────────────────────────────────────────────────────────────────
  const totalMonthly  = rows.reduce((s, r) => s + (r.monthlyCost ?? 0), 0);
  const totalInvested = rows.reduce((s, r) => s + (r.totalInvestment ?? 0), 0);

  const counts = {
    green:  rows.filter(r => r.status === 'green').length,
    yellow: rows.filter(r => r.status === 'yellow').length,
    red:    rows.filter(r => r.status === 'red').length,
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#f8f9fa]">

      {/* ── Top bar ── */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-5">
            <div>
              <h1 className="text-base font-semibold text-gray-900 leading-snug tracking-tight">
                Resource Allocation
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Firefly · {rows.length} initiative{rows.length !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 pl-5 border-l border-gray-100">
              {STATUS_OPTIONS.map(s => (
                <span key={s.value}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-full px-2.5 py-0.5">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                  {counts[s.value]} {s.label}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={handleImport}
              className="text-sm text-gray-500 hover:text-gray-800 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              Import
            </button>
            <button onClick={handleExport}
              className="text-sm text-gray-500 hover:text-gray-800 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              Export
            </button>
            <button onClick={addRow}
              className="flex items-center gap-1.5 bg-black text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-gray-800 active:bg-gray-900 transition-colors ml-2">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="6" y1="1" x2="6" y2="11"/>
                <line x1="1" y1="6" x2="11" y2="6"/>
              </svg>
              Add Initiative
            </button>
          </div>
        </div>
      </header>

      {/* ── Table ── */}
      <main className="max-w-screen-2xl mx-auto px-6 py-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full border-collapse" style={{ minWidth: 900 }}>

            {/* ── Column headers ── */}
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {/* Drag handle spacer */}
                <th className="w-10 pl-3" />

                {columns.map(col => (
                  <th
                    key={col.key}
                    className="px-3 py-2.5 text-left select-none group/col"
                    style={{ minWidth: col.minW }}
                  >
                    {editingHeader === col.key ? (
                      /* ── Rename input ── */
                      <input
                        autoFocus
                        defaultValue={col.label}
                        onBlur={(e) => {
                          renameColumn(col.key, e.target.value.trim() || col.label);
                          setEditingHeader(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.target.blur();
                          if (e.key === 'Escape') setEditingHeader(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs font-semibold uppercase tracking-wider w-full outline-none border border-blue-400 rounded px-1.5 py-0.5 bg-blue-50"
                      />
                    ) : (
                      /* ── Normal header ── */
                      <div className="flex items-center gap-1 min-w-0">
                        {/* Label + sort arrow (clickable) */}
                        <button
                          onClick={() => handleSort(col.key)}
                          className="flex items-center gap-1 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 whitespace-nowrap transition-colors"
                        >
                          {col.label}
                          <span className={`text-xs transition-opacity ${
                            sortConfig?.key === col.key
                              ? 'text-gray-500 opacity-100'
                              : 'opacity-0 group-hover/col:opacity-50'
                          }`}>
                            {sortConfig?.key === col.key
                              ? (sortConfig.dir === 'asc' ? '↑' : '↓')
                              : '↕'}
                          </span>
                        </button>

                        {/* Rename + Delete icons (appear on hover) */}
                        <div className="flex items-center gap-0.5 opacity-0 group-hover/col:opacity-100 transition-opacity ml-1 flex-shrink-0">
                          {/* Rename */}
                          <button
                            onClick={(e) => { e.stopPropagation(); setEditingHeader(col.key); }}
                            className="text-gray-300 hover:text-gray-600 p-0.5 rounded hover:bg-gray-200 transition-colors"
                            title="Rename column"
                          >
                            <svg width="11" height="11" viewBox="0 0 11 11" fill="none"
                              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M7.5 1.5l2 2-6 6H1.5v-2l6-6z"/>
                            </svg>
                          </button>
                          {/* Delete column (not allowed if only 1 column left) */}
                          {columns.length > 1 && (
                            <button
                              onClick={(e) => { e.stopPropagation(); deleteColumn(col.key); }}
                              className="text-gray-300 hover:text-red-400 p-0.5 rounded hover:bg-red-50 transition-colors"
                              title="Delete column"
                            >
                              <svg width="11" height="11" viewBox="0 0 11 11" fill="none"
                                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                                <line x1="2" y1="2" x2="9" y2="9"/>
                                <line x1="9" y1="2" x2="2" y2="9"/>
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </th>
                ))}

                {/* Add column button */}
                <th className="px-2 py-2.5 w-10">
                  <button
                    onClick={addColumn}
                    className="flex items-center justify-center w-6 h-6 rounded text-gray-300 hover:text-gray-600 hover:bg-gray-200 transition-colors"
                    title="Add column"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="6" y1="1" x2="6" y2="11"/>
                      <line x1="1" y1="6" x2="11" y2="6"/>
                    </svg>
                  </button>
                </th>

                {/* Delete row column header */}
                <th className="w-10 pr-3" />
              </tr>
            </thead>

            {/* ── Rows ── */}
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={displayRows.map(r => r.id)} strategy={verticalListSortingStrategy}>
                <tbody>
                  {displayRows.map(row => (
                    <SortableRow
                      key={row.id}
                      row={row}
                      columns={columns}
                      editingCell={editingCell}
                      onStartEdit={(rowId, colKey) => setEditingCell({ rowId, colKey })}
                      onSaveCell={updateCell}
                      onCancelEdit={() => setEditingCell(null)}
                      onDelete={deleteRow}
                    />
                  ))}
                </tbody>
              </SortableContext>
            </DndContext>

            {/* ── Totals footer ── */}
            {rows.length > 0 && (totalMonthly > 0 || totalInvested > 0) && (
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50">
                  <td />
                  {columns.map(col => (
                    <td key={col.key} className="px-3 py-3">
                      {col.key === 'initiative' && (
                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Totals</span>
                      )}
                      {col.key === 'monthlyCost' && totalMonthly > 0 && (
                        <span className="text-sm font-semibold text-gray-800">{fmt(totalMonthly)}</span>
                      )}
                      {col.key === 'totalInvestment' && totalInvested > 0 && (
                        <span className="text-sm font-semibold text-gray-800">{fmt(totalInvested)}</span>
                      )}
                    </td>
                  ))}
                  <td /><td />
                </tr>
              </tfoot>
            )}
          </table>

          {/* Empty state */}
          {rows.length === 0 && (
            <div className="text-center py-20">
              <p className="text-sm text-gray-400">No initiatives yet.</p>
              <button onClick={addRow} className="mt-2 text-sm text-blue-600 hover:underline">
                Add your first initiative →
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-gray-400 mt-3 text-center">
          Data saved in your browser · Use Export / Import to share with the team
        </p>
      </main>
    </div>
  );
}
