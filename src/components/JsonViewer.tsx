interface Props {
  data: unknown;
  collapsed?: boolean;
}

function colorize(value: unknown): string {
  if (value === null) return 'text-slate-500';
  if (typeof value === 'boolean') return 'text-violet-400';
  if (typeof value === 'number') return 'text-orange-300';
  if (typeof value === 'string') return 'text-sky-300';
  return 'text-slate-200';
}

function renderValue(value: unknown, depth: number): React.ReactNode {
  if (value === null) return <span className="text-slate-500">null</span>;
  if (typeof value === 'boolean') return <span className="text-violet-400">{String(value)}</span>;
  if (typeof value === 'number') return <span className="text-orange-300">{value}</span>;
  if (typeof value === 'string') return <span className="text-sky-300">"{value}"</span>;

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-slate-400">[]</span>;
    if (value.every((v) => typeof v !== 'object' || v === null)) {
      return (
        <span>
          <span className="text-slate-400">[</span>
          {value.map((v, i) => (
            <span key={i}>
              <span className={colorize(v)}>{JSON.stringify(v)}</span>
              {i < value.length - 1 && <span className="text-slate-500">, </span>}
            </span>
          ))}
          <span className="text-slate-400">]</span>
        </span>
      );
    }
    return (
      <span>
        <span className="text-slate-400">{'['}</span>
        {value.map((v, i) => (
          <div key={i} style={{ paddingLeft: `${(depth + 1) * 16}px` }}>
            {renderValue(v, depth + 1)}
            {i < value.length - 1 && <span className="text-slate-500">,</span>}
          </div>
        ))}
        <div style={{ paddingLeft: `${depth * 16}px` }}>
          <span className="text-slate-400">{']'}</span>
        </div>
      </span>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return <span className="text-slate-400">{'{}'}</span>;
    return (
      <span>
        <span className="text-slate-400">{'{'}</span>
        {entries.map(([k, v], i) => (
          <div key={k} style={{ paddingLeft: `${(depth + 1) * 16}px` }}>
            <span className="text-emerald-400">"{k}"</span>
            <span className="text-slate-400">: </span>
            {renderValue(v, depth + 1)}
            {i < entries.length - 1 && <span className="text-slate-500">,</span>}
          </div>
        ))}
        <div style={{ paddingLeft: `${depth * 16}px` }}>
          <span className="text-slate-400">{'}'}</span>
        </div>
      </span>
    );
  }

  return <span className="text-slate-200">{String(value)}</span>;
}

import type React from 'react';

export function JsonViewer({ data }: Props) {
  return (
    <div className="font-mono text-xs leading-5 overflow-auto">
      {renderValue(data, 0)}
    </div>
  );
}
