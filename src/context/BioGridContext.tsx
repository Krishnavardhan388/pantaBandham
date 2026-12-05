import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  FarmListing,
  GreenCreditCert,
  Language,
  LotPassport,
  PickupCluster,
  SmsAlert,
  TransactionRecord,
  UserRole,
  XRayTraceEvent,
} from '../types/biogrid.ts';

interface BioGridContextType {
  lang: Language;
  setLang: (l: Language) => void;
  role: UserRole;
  setRole: (r: UserRole) => void;
  xrayMode: boolean;
  setXrayMode: (v: boolean) => void;
  smsOpen: boolean;
  setSmsOpen: (v: boolean) => void;
  farms: FarmListing[];
  clusters: PickupCluster[];
  lots: LotPassport[];
  transactions: TransactionRecord[];
  greenCredits: GreenCreditCert[];
  smsLog: SmsAlert[];
  traces: XRayTraceEvent[];
  loading: boolean;
  error: string | null;
  pushTrace: (trace: Omit<XRayTraceEvent, 'id' | 'timestamp'>) => void;
  refreshAll: () => Promise<void>;
}

const BioGridContext = createContext<BioGridContextType | null>(null);

export function BioGridProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>('te');
  const [role, setRole] = useState<UserRole>('FARMER');
  const [xrayMode, setXrayMode] = useState<boolean>(false);
  const [smsOpen, setSmsOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [farms, setFarms] = useState<FarmListing[]>([]);
  const [clusters, setClusters] = useState<PickupCluster[]>([]);
  const [lots, setLots] = useState<LotPassport[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [greenCredits, setGreenCredits] = useState<GreenCreditCert[]>([]);
  const [smsLog, setSmsLog] = useState<SmsAlert[]>([]);
  const [traces, setTraces] = useState<XRayTraceEvent[]>([
    {
      id: 'init-trace',
      timestamp: new Date().toLocaleTimeString('en-IN'),
      action: 'System Boot',
      engineLabel: 'PostGIS Spatial Engine + AP Konaseema Seed Loaded',
      pipeline: ['Express REST API', 'PostGIS ST_DWithin Ready', 'Open-Meteo Weather Ready'],
      sqlOrFormula: 'CREATE INDEX idx_farm_listings_geom ON farm_listings USING GIST (geom);',
      payload: {
        region: 'Andhra Pradesh (Konaseema / Guntur / Krishna)',
        activeCbgPlant: 'Konaseema BioEnergy',
      },
      latencyMs: 14,
    },
  ]);

  const pushTrace = useCallback((trace: Omit<XRayTraceEvent, 'id' | 'timestamp'>) => {
    setTraces((prev) => [
      {
        ...trace,
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toLocaleTimeString('en-IN'),
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setError(null);
      const [farmsRes, lotsRes] = await Promise.all([
        fetch('/api/farms').then((r) => r.json()),
        fetch('/api/lots').then((r) => r.json()),
      ]);
      if (farmsRes.ok) {
        setFarms(farmsRes.farms);
        setClusters(farmsRes.clusters);
        setSmsLog(farmsRes.smsLog);
      }
      if (lotsRes.ok) {
        setLots(lotsRes.lots);
        setTransactions(lotsRes.transactions);
        setGreenCredits(lotsRes.greenCredits);
      }
    } catch {
      setError('Unable to reach BioGrid AP backend API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  return (
    <BioGridContext.Provider
      value={{
        lang,
        setLang,
        role,
        setRole,
        xrayMode,
        setXrayMode,
        smsOpen,
        setSmsOpen,
        farms,
        clusters,
        lots,
        transactions,
        greenCredits,
        smsLog,
        traces,
        loading,
        error,
        pushTrace,
        refreshAll,
      }}
    >
      {children}
    </BioGridContext.Provider>
  );
}

export function useBioGrid() {
  const ctx = useContext(BioGridContext);
  if (!ctx) throw new Error('useBioGrid must be used inside BioGridProvider');
  return ctx;
}
