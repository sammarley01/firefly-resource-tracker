import { useRef, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { STATUS_OPTIONS, STANCE_OPTIONS } from './constants.js';

// ─── Cell ────────────────────────────────────────────────────────────────────

function Cell({ value, type, editing, onStartEdit, onSave, onCancel }) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (!editing || !inputRef.current) return;
    inputRef.current.focus();
    if (typeof inputRef.current.select === 'function' && type === 'text') {
      inputRef.current.select();
    }
  }, [editing, type]);

  // ── Status ──
  if (type === 'status') {
    const current = STATUS_OPTIONS.find(s => s.value === value) ?? STATUS_OPTIONS[0];
    if (editing) {
      return (
        <select
          ref={inputRef}
          value={value ?? 'green'}
          onChange={(e) => onSave(e.target.value)}
          onBlur={onCancel}
          className="text-sm border border-gray-300 rounded px-1.5 py-1 outline-none bg-white cursor-pointer shadow-sm"
          autoFocus
        >
          {STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      );
    }
    return (
      <button
        onClick={onStartEdit}
        className="flex items-center gap-2 hover:opacity-75 transition-opacity"
      >
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: current.color }}
        />
        <span className="text-sm text-gray-600">{current.label}</span>
      </button>
    );
  }

  // ── Stance ──
  if (type === 'stance') {
    const current = STANCE_OPTIONS.find(s => s.value === value);
    if (editing) {
      return (
        <select
          ref={inputRef}
          value={value ?? 'no-pov'}
          onChange={(e) => onSave(e.target.value)}
          onBlur={onCancel}
          className="text-sm border border-gray-300 rounded px-1.5 py-1 outline-none bg-white cursor-pointer shadow-sm"
          autoFocus
        >
          {STANCE_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      );
    }
    return (
      <button onClick={onStartEdit}>
        {current ? (
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${current.style}`}>
            {current.label}
          </span>
        ) : (
          <span className="text-gray-300 text-sm">—</span>
        )}
      </button>
    );
  }

  // ── Date ──
  if (type === 'date') {
    if (editing) {
      return (
        <input
          ref={inputRef}
          type="date"
          defaultValue={value ?? ''}
          onBlur={(e) => onSave(e.target.value || null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur();
            if (e.key === 'Escape') onCancel();
          }}
          className="text-sm outline-none border border-blue-400 rounded px-1.5 py-0.5 bg-blue-50 focus:ring-1 focus:ring-blue-400"
        />
      );
    }
    const display = value
      ? new Date(value + 'T00:00:00').toLocaleDateString('en-US', {
          month: 'short', day: 'numeric', year: 'numeric',
        })
      : null;
    return (
      <button onClick={onStartEdit} className="text-sm text-gray-700 hover:text-gray-900">
        {display ?? <span className="text-gray-300">—</span>}
      </button>
    );
  }

  // ── Currency ──
  if (type === 'currency') {
    if (editing) {
      return (
        <input
          ref={inputRef}
          type="number"
          defaultValue={value ?? ''}
          placeholder="0"
          min="0"
          onBlur={(e) => onSave(e.target.value !== '' ? Number(e.target.value) : null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur();
            if (e.key === 'Escape') onCancel();
          }}
          className="text-sm outline-none border border-blue-400 rounded px-1.5 py-0.5 bg-blue-50 focus:ring-1 focus:ring-blue-400 w-28"
        />
      );
    }
    const display = value != null
      ? new Intl.NumberFormat('en-US', {
          style: 'currency', currency: 'USD', maximumFractionDigits: 0,
        }).format(value)
      : null;
    return (
      <button onClick={onStartEdit} className="text-sm text-gray-700 hover:text-gray-900">
        {display ?? <span className="text-gray-300">—</span>}
      </button>
    );
  }

  // ── Text (default) ──
  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        defaultValue={value ?? ''}
        onBlur={(e) => onSave(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.target.blur();
          if (e.key === 'Escape') onCancel();
        }}
        className="w-full text-sm outline-none border border-blue-400 rounded px-1.5 py-0.5 bg-blue-50 focus:ring-1 focus:ring-blue-400"
        style={{ minWidth: 80 }}
      />
    );
  }
  return (
    <button
      onClick={onStartEdit}
      className="text-sm text-gray-700 hover:text-gray-900 text-left w-full block"
    >
      {value || <span className="text-gray-300">—</span>}
    </button>
  );
}

// ─── Drag Handle Icon ─────────────────────────────────────────────────────────

function DragHandle(props) {
  return (
    <svg {...props} width="12" height="16" viewBox="0 0 12 16" fill="currentColor">
      <circle cx="3.5" cy="3.5"  r="1.4"/>
      <circle cx="8.5" cy="3.5"  r="1.4"/>
      <circle cx="3.5" cy="8"    r="1.4"/>
      <circle cx="8.5" cy="8"    r="1.4"/>
      <circle cx="3.5" cy="12.5" r="1.4"/>
      <circle cx="8.5" cy="12.5" r="1.4"/>
    </svg>
  );
}

// ─── Sortable Row ─────────────────────────────────────────────────────────────

export default function SortableRow({ row, columns, editingCell, onStartEdit, onSaveCell, onCancelEdit, onDelete }) {
  const {
    attributes, listeners, setNodeRef,
    transform, transition, isDragging,
  } = useSortable({ id: row.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`border-b border-gray-100 group transition-colors ${
        isDragging ? 'bg-blue-50 shadow-lg z-50' : 'hover:bg-gray-50/70'
      }`}
    >
      {/* Drag handle */}
      <td className="pl-3 pr-0 py-3 w-8">
        <button
          {...attributes}
          {...listeners}
          className="text-gray-300 hover:text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing touch-none select-none"
          title="Drag to reorder"
        >
          <DragHandle />
        </button>
      </td>

      {columns.map(col => {
        const isEditing = editingCell?.rowId === row.id && editingCell?.colKey === col.key;
        return (
          <td key={col.key} className="px-3 py-2.5" style={{ minWidth: col.minW }}>
            <Cell
              value={row[col.key]}
              type={col.type}
              editing={isEditing}
              onStartEdit={() => onStartEdit(row.id, col.key)}
              onSave={(val) => onSaveCell(row.id, col.key, val)}
              onCancel={onCancelEdit}
            />
          </td>
        );
      })}

      {/* Delete — always visible, subtle until hovered */}
      <td className="pr-3 pl-0 py-3 w-10">
        <button
          onClick={() => onDelete(row.id)}
          className="text-gray-300 hover:text-red-500 hover:bg-red-50 rounded p-1 transition-colors"
          title="Delete initiative"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <polyline points="2,4 12,4"/>
            <path d="M5,4V2.5a.5.5,0,0,1,.5-.5h3a.5.5,0,0,1,.5.5V4"/>
            <rect x="3" y="4" width="8" height="8" rx="1"/>
            <line x1="5.5" y1="7" x2="5.5" y2="10"/>
            <line x1="8.5" y1="7" x2="8.5" y2="10"/>
          </svg>
        </button>
      </td>
    </tr>
  );
}
