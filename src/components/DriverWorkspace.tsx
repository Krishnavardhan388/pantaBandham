import React, { useState, useEffect } from 'react';
import { useBioGrid } from '../context/BioGridContext.tsx';
import LeafletMap from './LeafletMap.tsx';
import { Truck, MapPin, PackageCheck, QrCode, Navigation, CheckCircle2 } from 'lucide-react';

export default function DriverWorkspace() {
  const { clusters, farms, pushTrace, refreshAll } = useBioGrid();
  const [selectedId, setSelectedId] = useState<string>('');
  const [baleInput, setBaleInput] = useState<Record<string, number>>({});
  const [generatedQr, setGeneratedQr] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState(false);

  useEffect(() => {
    if (!selectedId && clusters.length > 0) {
      setSelectedId(clusters[0].id);
    }
  }, [clusters, selectedId]);

  const selectedCluster = clusters.find((c) => c.id === selectedId) || clusters[0];
  const clusterFarms = farms.filter((f) => f.clusterId === selectedCluster?.id);

  const handleCheckIn = async (farmId: string, estTonnes: number) => {
    if (!selectedCluster) return;
    const bales = baleInput[farmId] || Math.round(estTonnes * 40);
    const res = await fetch('/api/clusters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CHECK_IN_FARM',
        clusterId: selectedCluster.id,
        farmId,
        bales,
      }),
    }).then((r) => r.json());

    if (res.ok) {
      await refreshAll();
      pushTrace({
        action: 'Geofenced Farm Check-In',
        engineLabel: 'GPS Geofence Verify + Bale Tally + 2G SMS Alert',
        pipeline: ['Driver GPS Lock', 'Bale Count Recorded', 'Farmer SMS Alert'],
        payload: { cluster: selectedCluster.clusterCode, farmId, balesLoaded: bales },
        latencyMs: res.latencyMs,
      });
    }
  };

  const handleDispatchLot = async () => {
    if (!selectedCluster) return;
    setDispatching(true);
    try {
      const res = await fetch('/api/clusters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DISPATCH_LOT_PASSPORT',
          clusterId: selectedCluster.id,
        }),
      }).then((r) => r.json());

      if (res.ok) {
        setGeneratedQr(res.lot.qrCode);
        await refreshAll();
        pushTrace({
          action: 'Plant Dispatch & QR Lot Passport',
          engineLabel: 'VRP Complete + Farm-to-Digester QR Passport Minting',
          pipeline: [
            'Cluster Sealed',
            'QR Passport Created',
            'Methane & Fire Risk Scored',
            'CBG Plant Synced',
          ],
          payload: {
            qrCode: res.lot.qrCode,
            weightKg: res.lot.actualWeightKg,
            backhaulFomTonnes: res.lot.fomDispatchedTonnes,
          },
          latencyMs: res.latencyMs,
        });
      }
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <section className="bg-slate-900 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">
              డ్రైవర్ &amp; బేలర్ యాప్ · Consolidated Cluster Dispatch
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Driver: S. Raju · Vehicle: AP-05-TC-4821 (12T Flatbed + Tractor Baler Unit)
            </p>
          </div>
        </div>

        {selectedCluster && (
          <div className="px-4 py-3 rounded-xl bg-emerald-950/90 border border-emerald-500/40 text-xs text-emerald-100 tabular-nums">
            <span className="font-bold text-amber-300">Backhaul Load Required:</span> Load{' '}
            <strong className="text-white">{selectedCluster.backhaulFomTonnes}T FOM Manure Bags</strong>{' '}
            at Konaseema CBG Plant before outbound dispatch.
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Cluster Queue */}
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-xs font-bold text-slate-500">
            Assigned Village Clusters ({clusters.length})
          </h2>

          {clusters.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-sm text-slate-500">
              No active clusters queued yet.
            </div>
          ) : (
            clusters.map((cl) => {
              const isSelected = selectedCluster?.id === cl.id;
              return (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(cl.id);
                    setGeneratedQr(null);
                  }}
                  className={`w-full text-left p-5 rounded-2xl border transition-colors ${
                    isSelected
                      ? 'bg-white border-emerald-600 ring-1 ring-emerald-600'
                      : 'bg-white border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-slate-900 text-sm">
                      {cl.villageName} · <span className="font-mono">{cl.clusterCode}</span>
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                      {cl.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {cl.farmIds.length} Farms · <strong>{cl.currentTonnes}T</strong> / {cl.targetTonnes}T ·{' '}
                    {cl.scheduledDate}
                  </p>
                  <p className="text-xs text-amber-800 font-semibold mt-1.5 tabular-nums">
                    Backhaul FOM Drop: {cl.backhaulFomTonnes}T (Zero Empty Miles)
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Right Column: Route Map + Geofenced Stops */}
        <div className="lg:col-span-8 space-y-6">
          {selectedCluster && (
            <>
              <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      AI Optimised Multi-Stop Farm Bund Route ({selectedCluster.clusterCode})
                    </span>
                  </h2>
                  <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                    Nearest-Neighbour VRP · Saves 14.2 km diesel
                  </span>
                </div>
                <LeafletMap farms={clusterFarms} cluster={selectedCluster} height="300px" />
              </section>

              <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Geofenced Farm Stops &amp; Bale Tally</span>
                  </h2>
                  <button
                    type="button"
                    onClick={handleDispatchLot}
                    disabled={dispatching}
                    className="touch-btn px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>
                      {dispatching ? 'Minting Passport...' : 'Seal Lorry & Generate QR Lot Passport'}
                    </span>
                  </button>
                </div>

                {generatedQr && (
                  <div
                    role="status"
                    className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      QR Lot Passport Generated:{' '}
                      <code className="font-mono font-bold text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-200">
                        {generatedQr}
                      </code>{' '}
                      — Synced to CBG Plant Operations.
                    </span>
                  </div>
                )}

                <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
                  {clusterFarms.map((f, idx) => (
                    <div
                      key={f.id}
                      className="p-4 bg-white flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                          <span>
                            Stop #{idx + 1}: {f.farmerName} ({f.farmerNameTe})
                          </span>
                          {f.rainRushAlert && (
                            <span className="text-xs font-bold text-red-700">
                              · Rain-Rush Priority
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums">
                          {f.cropType} · {f.acreage} ac (~{f.estimatedTonnes}T) · Grade {f.moistureGrade}{' '}
                          · FOM Drop: {f.manureBarterPct}% barter
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <label className="sr-only" htmlFor={`bales-${f.id}`}>
                          Bales count
                        </label>
                        <input
                          id={`bales-${f.id}`}
                          type="number"
                          min={1}
                          value={
                            baleInput[f.id] ?? f.balesCollected ?? Math.round(f.estimatedTonnes * 40)
                          }
                          onChange={(e) =>
                            setBaleInput((prev) => ({ ...prev, [f.id]: Number(e.target.value) }))
                          }
                          className="w-20 h-11 px-2 rounded-lg border border-stone-300 bg-[#FAFAF8] text-sm font-bold font-mono text-center tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleCheckIn(f.id, f.estimatedTonnes)}
                          className={`touch-btn px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            f.checkedIn
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : 'bg-amber-600 hover:bg-amber-700 text-white'
                          }`}
                        >
                          {f.checkedIn ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>Loaded</span>
                            </>
                          ) : (
                            <>
                              <PackageCheck className="w-4 h-4 shrink-0" />
                              <span>Arrived at Farm</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
