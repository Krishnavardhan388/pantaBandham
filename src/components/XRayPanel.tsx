import React from 'react';
import { useBioGrid } from '../context/BioGridContext.tsx';
import { Database, Cpu, ArrowRight, Terminal, X } from 'lucide-react';

export default function XRayPanel() {
  const { traces, setXrayMode } = useBioGrid();

  return (
    <aside
      aria-label="Live Architecture Trace Stream"
      className="bg-slate-950 text-slate-100 border-l border-slate-800 h-[calc(100vh-105px)] sticky top-[105px] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-900">
        <div className="flex items-center gap-2.5 min-w-0">
          <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">Behind-the-Click X-Ray</h2>
            <p className="text-xs text-slate-400 truncate">PostGIS · AI Engines · UPI Trace</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setXrayMode(false)}
          aria-label="Close X-Ray Panel"
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {traces.map((tr, index) => (
          <div
            key={tr.id}
            className={`rounded-xl border p-4 transition-opacity ${
              index === 0
                ? 'border-emerald-500/70 bg-slate-900'
                : 'border-slate-800 bg-slate-900/60 opacity-85'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-bold text-amber-400">{tr.action}</span>
              <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                {tr.latencyMs}ms · {tr.timestamp}
              </span>
            </div>

            <p className="text-xs font-semibold text-white mb-3">{tr.engineLabel}</p>

            {/* Pipeline Flow */}
            <div className="flex flex-wrap items-center gap-1.5 mb-3 text-[11px] font-mono text-slate-300">
              {tr.pipeline.map((node, i) => (
                <React.Fragment key={`${tr.id}-${node}-${i}`}>
                  <span className="text-emerald-300">{node}</span>
                  {i < tr.pipeline.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* PostGIS / Formula Box */}
            {tr.sqlOrFormula && (
              <div className="mb-2.5 p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-sky-300 overflow-x-auto">
                <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                  <Database className="w-3 h-3" />
                  <span>Query / Formula</span>
                </div>
                <code>{tr.sqlOrFormula}</code>
              </div>
            )}

            {/* Live Payload */}
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-300 overflow-x-auto">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Terminal className="w-3 h-3" />
                <span>Payload</span>
              </div>
              <pre className="whitespace-pre-wrap break-words">
                {JSON.stringify(tr.payload, null, 2)}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
