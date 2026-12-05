import React, { useEffect, useState } from 'react';
import { useBioGrid } from '../context/BioGridContext.tsx';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  Factory,
  Flame,
  IndianRupee,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
} from 'lucide-react';

interface ForecastPoint {
  day: string;
  confirmedTonnes: number;
  ndviPredictedTonnes: number;
  plantTargetTonnes: number;
}

export default function PlantWorkspace() {
  const { lots, transactions, pushTrace, refreshAll } = useBioGrid();
  const [forecast, setForecast] = useState<ForecastPoint[]>([]);
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [weightEdits, setWeightEdits] = useState<Record<string, number>>({});
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'HIGH' | 'PENDING'>('ALL');

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setForecast(res.forecast14Days);
      });
  }, []);

  const handleSettleLot = async (lotId: string, defaultWeightKg: number) => {
    setSettlingId(lotId);
    const finalWeightKg = weightEdits[lotId] || defaultWeightKg;
    try {
      const res = await fetch('/api/lots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lotId, finalWeightKg }),
      }).then((r) => r.json());

      if (res.ok) {
        await refreshAll();
        pushTrace({
          action: 'Weighbridge Settlement & UPI Payout',
          engineLabel: 'Lot QR Verify + Split UPI Webhook + Green Cert + MDA Log',
          pipeline: [
            'Weighbridge Confirmed',
            'Cluster Split Engine',
            'Instant UPI Payout',
            'iFMS MDA ₹1,500/MT',
          ],
          payload: {
            lotQr: res.lot.qrCode,
            finalWeightKg,
            farmersPaid: res.transactions.length,
            totalUpiDisbursed: res.transactions.reduce(
              (a: number, b: { netUpiPayout: number }) => a + b.netUpiPayout,
              0
            ),
          },
          latencyMs: res.latencyMs,
        });
      }
    } finally {
      setSettlingId(null);
    }
  };

  const totalFomDispatched = lots.reduce((s, l) => s + l.fomDispatchedTonnes, 0);
  const totalMdaClaim = lots.reduce((s, l) => s + l.mdaSubsidyInr, 0);
  const highRiskCount = lots.filter((l) => l.digesterPriority === 'HIGH').length;

  const filteredLots = lots.filter((l) => {
    if (priorityFilter === 'HIGH') return l.digesterPriority === 'HIGH';
    if (priorityFilter === 'PENDING') return !l.settledAt;
    return true;
  });

  return (
    <div className="space-y-8 pb-16">
      {/* KPI Header Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <p className="text-xs font-semibold text-slate-500">CBG Capacity Utilisation</p>
          <p className="text-3xl font-extrabold text-emerald-700 mt-1 font-mono tabular-nums">86%</p>
          <p className="text-xs text-slate-600 mt-1">Up from 44% national baseline via clustering</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <p className="text-xs font-semibold text-slate-500">Active Yard Lots (QR Tracked)</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">
            {lots.length}
          </p>
          <p className="text-xs text-red-700 font-semibold mt-1 tabular-nums">
            {highRiskCount} High-Risk Stack(s) Flagged
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <p className="text-xs font-semibold text-slate-500">FOM Organic Manure Dispatched</p>
          <p className="text-3xl font-extrabold text-amber-700 mt-1 font-mono tabular-nums">
            {totalFomDispatched.toFixed(1)} MT
          </p>
          <p className="text-xs text-slate-600 mt-1">100% via Backhaul Lorry Swap</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-emerald-200">
          <p className="text-xs font-semibold text-emerald-800">GOBARdhan MDA Claimable</p>
          <p className="text-3xl font-extrabold text-emerald-900 mt-1 font-mono tabular-nums">
            ₹{totalMdaClaim.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-emerald-700 mt-1">Auto-logged for iFMS @ ₹1,500/MT</p>
        </div>
      </div>

      {/* 1. 14-DAY BIOMASS SUPPLY FORECAST */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Factory className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>14-Day Biomass Supply Forecast (NDVI + Harvest Calendar)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Konaseema BioEnergy CBG Plant · Target Feedstock: 55 Tonnes/Day
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-800">Feedstock Security: High</span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={forecast} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="T" />
              <Tooltip />
              <ReferenceLine
                y={55}
                stroke="#D97706"
                strokeDasharray="4 4"
                label={{ value: '55T Target', fill: '#B45309', fontSize: 11 }}
              />
              <Area
                type="monotone"
                dataKey="ndviPredictedTonnes"
                name="NDVI Predicted (T)"
                stroke="#047857"
                fill="#10B981"
                fillOpacity={0.18}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="confirmedTonnes"
                name="Confirmed Clusters (T)"
                stroke="#D97706"
                fill="#F59E0B"
                fillOpacity={0.28}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 2. YARD FIRE & METHANE GUARD + WEIGHBRIDGE UPI SETTLEMENT */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Flame className="w-5 h-5 text-red-600 shrink-0" />
              <span>Yard Fire &amp; Methane Guard + Weighbridge Instant UPI Settlement</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Stacks with moisture &gt;22% or temperature &ge;42°C are auto-flagged for immediate digester feeding.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
            {(
              [
                { key: 'ALL', label: 'All Lots' },
                { key: 'HIGH', label: 'Feed First' },
                { key: 'PENDING', label: 'Unsettled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPriorityFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  priorityFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredLots.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 border border-stone-200 rounded-xl">
              No yard lots match this filter.
            </div>
          ) : (
            filteredLots.map((lot) => {
              const isHigh = lot.digesterPriority === 'HIGH';
              return (
                <div
                  key={lot.id}
                  className={`p-5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isHigh
                      ? 'bg-red-50/70 border-red-300'
                      : lot.digesterPriority === 'MEDIUM'
                      ? 'bg-amber-50/50 border-amber-300'
                      : 'bg-[#FAFAF8] border-stone-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-slate-900">
                        <QrCode className="w-3.5 h-3.5 text-slate-600" />
                        {lot.qrCode}
                      </span>
                      <span aria-hidden="true" className="text-stone-400">
                        ·
                      </span>
                      <span className="font-bold text-slate-900">
                        {lot.villageName} ({lot.clusterCode})
                      </span>
                      {isHigh && (
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          FEED FIRST TO DIGESTER
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700 font-medium tabular-nums">
                      <span>
                        Moisture:{' '}
                        <strong className={lot.moisturePct > 22 ? 'text-red-700' : 'text-slate-900'}>
                          {lot.moisturePct}%
                        </strong>
                      </span>
                      <span>
                        Stack Temp:{' '}
                        <strong className={lot.stackTempC >= 42 ? 'text-red-700' : 'text-slate-900'}>
                          {lot.stackTempC}°C
                        </strong>
                      </span>
                      <span>
                        Ash Risk: <strong className="text-slate-900">{lot.ashRisk}</strong>
                      </span>
                      <span>
                        Est. Methane:{' '}
                        <strong className="text-emerald-800 font-mono">{lot.methaneEstNm3} Nm³</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="flex items-center gap-1.5 bg-white border border-stone-300 rounded-lg px-3 h-11">
                      <label htmlFor={`wt-${lot.id}`} className="text-xs text-slate-500 font-semibold">
                        kg
                      </label>
                      <input
                        id={`wt-${lot.id}`}
                        type="number"
                        value={weightEdits[lot.id] ?? lot.actualWeightKg}
                        disabled={Boolean(lot.settledAt)}
                        onChange={(e) =>
                          setWeightEdits((prev) => ({ ...prev, [lot.id]: Number(e.target.value) }))
                        }
                        className="w-20 text-sm font-bold font-mono text-slate-900 text-right tabular-nums focus:outline-none disabled:text-slate-500"
                      />
                    </div>

                    {lot.settledAt ? (
                      <span className="h-11 px-4 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 border border-emerald-300 whitespace-nowrap">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>UPI &amp; FOM Settled</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSettleLot(lot.id, lot.actualWeightKg)}
                        disabled={settlingId === lot.id}
                        className="touch-btn px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <IndianRupee className="w-4 h-4 shrink-0" />
                        <span>
                          {settlingId === lot.id
                            ? 'Settling...'
                            : 'Approve & Release UPI + FOM Credit'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 3. RECENT UPI PAYOUTS & MDA iFMS LEDGER */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-amber-600 shrink-0" />
          <span>Live Farmer UPI Split Settlements &amp; MDA iFMS Ledger</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-slate-500 font-semibold">
                <th className="py-3 pr-4">Farmer</th>
                <th className="py-3 px-4">UPI ID</th>
                <th className="py-3 px-4 text-right">Gross + Bonus</th>
                <th className="py-3 px-4 text-right">FOM Barter</th>
                <th className="py-3 px-4 text-right">Net UPI Paid</th>
                <th className="py-3 pl-4 text-right">UPI Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-stone-50/80 transition-colors">
                  <td className="py-3 pr-4 font-bold text-slate-900">{tx.farmerName}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{tx.upiId}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                    ₹{(tx.grossAmount + tx.dryBonus + tx.greenCreditBonus).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-800 font-semibold">
                    ₹{tx.fomBarterValue.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-extrabold">
                    ₹{tx.netUpiPayout.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pl-4 text-right font-mono text-[11px] text-slate-700">
                    {tx.upiRefNo}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
