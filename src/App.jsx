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
  const [rows, setRows] = useState(() => {
    try {
      const saved = localStorage.getItem('ff-resource-tracker-v1');
      return saved ? JSON.parse(saved) : SAMPLE_DATA;
    } catch {
      return SAMPLE_DATA;
    }
  });

  const [sortConfig, setSortConfig] = useState(null); // { key, dir: 'asc'|'desc' }
  const [editingCell, setEditingCell] = useState(null); // { rowId, colKey }

  // Persist to localStorage on every change
  useEffect(() => {
    localStorage.setItem('ff-resource-tracker-v1', JSON.stringify(rows));
  }, [rows]);

  // Compute display order (sorted or natural)
  const displayRows = sortConfig
    ? [...rows].sort((a, b) => {
        const av = a[sortConfig.key] ?? '';
        const bv = b[sortConfig.key] ?? '';
        const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
        return sortConfig.dir === 'asc' ? cmp : -cmp;
      })
    : rows;

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback(({ active, over }) => {
    if (!over || active.id === over.id) return;
    setRows(prev => {
      // If sorted, operate on sorted order then commit that as the new base order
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
    setSortConfig(null); // clear sort after a drag
  }, [sortConfig]);

  const updateCell = useCallback((rowId, colKey, value) => {
    setRows(prev => prev.map(r => r.id === rowId ? { ...r, [colKey]: value } : r));
    setEditingCell(null);
  }, []);

  const addRow = useCallback(() => {
    const newRow = { ...DEFAULT_ROW, id: uuidv4() };
    setRows(prev => [...prev, newRow]);
    // Auto-focus the initiative cell after render
    setTimeout(() => setEditingCell({ rowId: newRow.id, colKey: 'initiative' }), 30);
  }, []);

  const deleteRow = useCallback((id) => {
    if (window.confirm('Delete this initiative?')) {
      setRows(prev => prev.filter(r => r.id !== id));
    }
  }, []);

  const handleSort = useCallback((colKey) => {
    setSortConfig(prev => {
      if (!prev || prev.key !== colKey) return { key: colKey, dir: 'asc' };
      if (prev.dir === 'asc') return { key: colKey, dir: 'desc' };
      return null; // third click clears sort
    });
  }, []);

  const handleExport = useCallback(() => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `firefly-initiatives-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [rows]);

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
          if (!Array.isArray(data)) throw new Error('Not an array');
          if (window.confirm(`Import ${data.length} initiatives? This replaces your current data.`)) {
            setRows(data);
          }
        } catch {
          alert('Invalid file — expected a Firefly initiatives JSON export.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, []);

  // Footer totals
  const totalMonthly = rows.reduce((s, r) => s + (r.monthlyCost ?? 0), 0);
  const totalInvested = rows.reduce((s, r) => s + (r.totalInvestment ?? 0), 0);

  // Header status summary
  const counts = {
    green:  rows.filter(r => r.status === 'green').length,
    yellow: rows.filter(r => r.status === 'yellow').length,
    red:    rows.filter(r => r.status === 'red').length,
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa]">

      {/* ── Top bar ── */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">

          {/* Left: title + pill summary */}
          <div className="flex items-center gap-5">
            <div>
              <h1 className="text-base font-semibold text-gray-900 leading-snug tracking-tight">
                Resource Allocation
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Firefly · {rows.length} initiative{rows.length !== 1 ? 's' : ''}
              </p>
            </div>

            {/* Status summary pills */}
            <div className="hidden sm:flex items-center gap-2 pl-5 border-l border-gray-100">
              {STATUS_OPTIONS.map(s => (
                <span
                  key={s.value}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-full px-2.5 py-0.5"
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                  {counts[s.value]} {s.label}
                </span>
              ))}
            </div>
          </div>

          {/* Right: actions */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleImport}
              className="text-sm text-gray-500 hover:text-gray-800 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Import
            </button>
            <button
              onClick={handleExport}
              className="text-sm text-gray-500 hover:text-gray-800 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Export
            </button>
            <button
              onClick={addRow}
              className="flex items-center gap-1.5 bg-black text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-gray-800 active:bg-gray-900 transition-colors ml-2"
            >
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
          <table className="w-full border-collapse" style={{ minWidth: 1240 }}>

            {/* Column headers */}
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="w-10 pl-3" />
                {COLUMNS.map(col => (
                  <th
                    key={col.key}
                    className="px-3 py-3 text-left cursor-pointer hover:bg-gray-100 transition-colors select-none group"
                    style={{ minWidth: col.minW }}
                    onClick={() => handleSort(col.key)}
                  >
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                        {col.label}
                      </span>
                      <span className={`text-xs transition-opacity ${
                        sortConfig?.key === col.key
                          ? 'text-gray-500 opacity-100'
                          : 'text-gray-300 opacity-0 group-hover:opacity-100'
                      }`}>
                        {sortConfig?.key === col.key
                          ? (sortConfig.dir === 'asc' ? '↑' : '↓')
                          : '↕'}
                      </span>
                    </div>
                  </th>
                ))}
                <th className="w-10 pr-3" />
              </tr>
            </thead>

            {/* Rows */}
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={displayRows.map(r => r.id)}
                strategy={verticalListSortingStrategy}
              >
                <tbody>
                  {displayRows.map(row => (
                    <SortableRow
                      key={row.id}
                      row={row}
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

            {/* Totals footer */}
            {rows.length > 0 && (totalMonthly > 0 || totalInvested > 0) && (
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50">
                  <td />
                  {COLUMNS.map(col => (
                    <td key={col.key} className="px-3 py-3">
                      {col.key === 'initiative' && (
                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                          Totals
                        </span>
                      )}
                      {col.key === 'monthlyCost' && totalMonthly > 0 && (
                        <span className="text-sm font-semibold text-gray-800">{fmt(totalMonthly)}</span>
                      )}
                      {col.key === 'totalInvestment' && totalInvested > 0 && (
                        <span className="text-sm font-semibold text-gray-800">{fmt(totalInvested)}</span>
                      )}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            )}
          </table>

          {/* Empty state */}
          {rows.length === 0 && (
            <div className="text-center py-20">
              <p className="text-sm text-gray-400">No initiatives yet.</p>
              <button
                onClick={addRow}
                className="mt-2 text-sm text-blue-600 hover:underline"
              >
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
