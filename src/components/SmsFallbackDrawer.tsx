import React from 'react';
import { useBioGrid } from '../context/BioGridContext.tsx';
import { PhoneCall, SignalLow, X, MessageSquare } from 'lucide-react';

export default function SmsFallbackDrawer() {
  const { smsOpen, setSmsOpen, smsLog } = useBioGrid();
  if (!smsOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="2G SMS and Missed-Call Simulator"
      className="fixed inset-0 z-50 bg-slate-950/45 flex justify-end"
    >
      <div className="w-full max-w-md bg-[#F8F8F5] h-full shadow-2xl flex flex-col border-l border-stone-200">
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SignalLow className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h3 className="text-sm font-bold">2G / Offline SMS & Missed-Call Feed</h3>
              <p className="text-xs text-slate-300">Feature-Phone Telugu Alerts · Zero Internet</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSmsOpen(false)}
            aria-label="Close SMS drawer"
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex items-center gap-2.5 text-xs text-amber-950 font-medium">
          <PhoneCall className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Toll-Free Missed Call Booking: <strong className="font-mono">1800-425-2047</strong>{' '}
            (Telugu IVR callback)
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {smsLog.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-500">
              No SMS dispatches yet. Confirm a farmer booking to see instant Telugu 2G SMS alerts.
            </div>
          ) : (
            smsLog.map((sms) => (
              <article
                key={sms.id}
                className="bg-white rounded-xl border border-stone-200 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    TD-BIOGRID · {sms.recipient}
                  </span>
                  <span className="font-mono tabular-nums">{sms.timestamp}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500">{sms.phone}</div>
                <p className="text-sm text-slate-900 font-medium leading-relaxed">{sms.messageTe}</p>
                <p className="text-xs text-slate-600 border-t border-stone-100 pt-2">
                  EN: {sms.messageEn}
                </p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
