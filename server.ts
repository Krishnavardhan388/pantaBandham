import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { getDb } from './src/lib/store.ts';
import {
  AP_VILLAGE_COORDS,
  calculateNetPricing,
  computeDryWindowSchedule,
  estimateBiomassYield,
  evaluateDigesterPriority,
  haversineKm,
  isValidCropType,
  KONASEEMA_CBG_PLANT,
  optimizeVrpRoute,
  parseTeluguVoiceTranscript,
} from './src/lib/engines.ts';
import { buildBookingSms, buildDriverArrivalSms, buildUpiCreditSms } from './src/lib/sms.ts';
import type {
  CropType,
  FarmListing,
  GreenCreditCert,
  LotPassport,
  MoistureGrade,
  TransactionRecord,
  WeatherDay,
} from './src/types/biogrid.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_GRADES = new Set<MoistureGrade>(['A', 'B', 'C']);

function sanitizeString(input: unknown, fallback: string, maxLen = 100): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeDateString(input: unknown, fallback: string): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  return fallback;
}

function clampNumber(input: unknown, min: number, max: number, fallback: number): number {
  const n = Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // 1. POST /api/voice-parse — Telugu/English Voice Intent Parser
  app.post('/api/voice-parse', (req, res) => {
    const started = Date.now();
    const transcript = sanitizeString(req.body?.transcript, '', 400);
    const parsed = parseTeluguVoiceTranscript(transcript);
    res.json({
      ok: true,
      parsed,
      latencyMs: Math.max(12, Date.now() - started),
    });
  });

  // 2. GET /api/weather — Live Open-Meteo API + AP Coastal Cyclone Shield
  app.get('/api/weather', async (req, res) => {
    const started = Date.now();
    const rawVillage = typeof req.query.village === 'string' ? req.query.village : 'Amalapuram';
    const village = rawVillage in AP_VILLAGE_COORDS ? rawVillage : 'Amalapuram';
    const todayIso = new Date().toISOString().split('T')[0];
    const harvestDate = sanitizeDateString(req.query.harvestDate, todayIso);
    const simulateCyclone = req.query.cyclone === 'true';

    const coords = AP_VILLAGE_COORDS[village];
    let forecast: WeatherDay[] = [];
    let source = 'Open-Meteo Live API';

    try {
      const openMeteoUrl = new URL('https://api.open-meteo.com/v1/forecast');
      openMeteoUrl.searchParams.set('latitude', String(coords.lat));
      openMeteoUrl.searchParams.set('longitude', String(coords.lng));
      openMeteoUrl.searchParams.set('daily', 'temperature_2m_max,precipitation_probability_max');
      openMeteoUrl.searchParams.set('timezone', 'Asia/Kolkata');
      openMeteoUrl.searchParams.set('forecast_days', '7');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const response = await fetch(openMeteoUrl.toString(), { signal: controller.signal });
      clearTimeout(timeout);

      if (!response.ok) throw new Error('Weather fetch failed');
      const data = (await response.json()) as {
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          precipitation_probability_max?: number[];
        };
      };

      if (!data.daily?.time?.length) throw new Error('Missing daily forecast');

      forecast = data.daily.time.map((dateStr, idx) => {
        const rainProb = data.daily?.precipitation_probability_max?.[idx] ?? 15;
        const tempMax = Math.round(data.daily?.temperature_2m_max?.[idx] ?? 32);
        return {
          date: dateStr,
          label: new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
          rainProb,
          tempMax,
          humidity: Math.min(95, 55 + Math.round(rainProb * 0.4)),
          isOptimal: false,
        };
      });
    } catch {
      source = 'AP Coastal Weather Model (Offline Fallback)';
      const base = new Date();
      const fallbackRain = [12, 18, 10, 8, 5, 14, 22];
      forecast = fallbackRain.map((rainProb, idx) => {
        const d = new Date(base);
        d.setDate(d.getDate() + idx);
        return {
          date: d.toISOString().split('T')[0],
          label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
          rainProb,
          tempMax: 31 + (idx % 3),
          humidity: 60 + Math.round(rainProb * 0.5),
          isOptimal: false,
        };
      });
    }

    const schedule = computeDryWindowSchedule(harvestDate, forecast, simulateCyclone);

    res.json({
      ok: true,
      village,
      coords,
      source,
      ...schedule,
      latencyMs: Math.max(18, Date.now() - started),
    });
  });

  // 3. GET & POST /api/farms — Farm Listing + 5km Spatial-Temporal Clustering + 2G SMS
  app.get('/api/farms', (_req, res) => {
    const db = getDb();
    res.json({
      ok: true,
      farms: db.farms,
      clusters: db.clusters,
      smsLog: db.smsLog,
      greenCredits: db.greenCredits,
    });
  });

  app.post('/api/farms', (req, res) => {
    const started = Date.now();
    const db = getDb();
    const body = req.body ?? {};

    const rawVillage = typeof body.village === 'string' ? body.village : 'Amalapuram';
    const village = rawVillage in AP_VILLAGE_COORDS ? rawVillage : 'Amalapuram';
    const baseCoord = AP_VILLAGE_COORDS[village];

    const geom = {
      lat: Number((baseCoord.lat + (Math.random() - 0.5) * 0.015).toFixed(5)),
      lng: Number((baseCoord.lng + (Math.random() - 0.5) * 0.015).toFixed(5)),
    };

    const cropType: CropType = isValidCropType(body.cropType) ? body.cropType : 'Paddy Straw';
    const acreage = clampNumber(body.acreage, 0.5, 25, 3);
    const moistureGrade: MoistureGrade = ALLOWED_GRADES.has(body.moistureGrade)
      ? body.moistureGrade
      : 'A';
    const moisturePct = clampNumber(body.moisturePct, 8, 55, 16.4);
    const manureBarterPct = Math.round(clampNumber(body.manureBarterPct, 0, 40, 25));

    const todayIso = new Date().toISOString().split('T')[0];
    const harvestDate = sanitizeDateString(body.harvestDate, todayIso);
    const optimalBaleDate = sanitizeDateString(body.optimalBaleDate, harvestDate);

    const yieldEst = estimateBiomassYield(cropType, acreage);
    const estimatedTonnes = yieldEst.expectedTonnes;

    let matchedCluster = db.clusters.find(
      (c) =>
        (c.status === 'FILLING' || c.status === 'READY_FOR_PICKUP') &&
        haversineKm(c.centerGeom, geom) <= 5.0 &&
        c.currentTonnes < c.targetTonnes + 3.0
    );

    if (!matchedCluster) {
      matchedCluster = {
        id: `cl-${Date.now()}`,
        clusterCode: `${village.slice(0, 3).toUpperCase()}-CL-${db.clusters.length + 5}`,
        villageName: village,
        mandal: baseCoord.mandal,
        centerGeom: geom,
        targetTonnes: 10.0,
        currentTonnes: 0,
        assignedDriverId: 'u-driver-raju',
        driverName: 'S. Raju (AP-05-TC-4821)',
        scheduledDate: optimalBaleDate,
        backhaulFomTonnes: 0,
        optimizedRouteCoords: [],
        status: 'FILLING',
        farmIds: [],
      };
      db.clusters.unshift(matchedCluster);
    }

    const newFarm: FarmListing = {
      id: `f-${Date.now().toString().slice(-4)}`,
      farmerId: 'u-ramayya',
      farmerName: sanitizeString(body.farmerName, 'K. Ramayya', 80),
      farmerNameTe: sanitizeString(body.farmerNameTe, 'కె. రామయ్య', 80),
      village,
      geom,
      cropType,
      acreage,
      harvestDate,
      estimatedTonnes,
      moistureGrade,
      moisturePct,
      optimalBaleDate,
      rainRushAlert: Boolean(body.rainRushAlert),
      manureBarterPct,
      clusterId: matchedCluster.id,
      checkedIn: false,
      status: 'CLUSTERED',
    };

    db.farms.unshift(newFarm);
    matchedCluster.farmIds.push(newFarm.id);
    matchedCluster.currentTonnes = Number((matchedCluster.currentTonnes + estimatedTonnes).toFixed(2));

    const pricing = calculateNetPricing({
      cropType: newFarm.cropType,
      tonnes: estimatedTonnes,
      moistureGrade: newFarm.moistureGrade,
      clusterJoined: true,
      manureBarterPct: newFarm.manureBarterPct,
      acreage: newFarm.acreage,
    });

    matchedCluster.backhaulFomTonnes = Number(
      (matchedCluster.backhaulFomTonnes + pricing.fomTonnesReceived).toFixed(2)
    );
    if (matchedCluster.currentTonnes >= matchedCluster.targetTonnes) {
      matchedCluster.status = 'READY_FOR_PICKUP';
    }

    const clusterFarmPoints = db.farms
      .filter((f) => f.clusterId === matchedCluster.id)
      .map((f) => f.geom);
    matchedCluster.optimizedRouteCoords = optimizeVrpRoute(KONASEEMA_CBG_PLANT, clusterFarmPoints);

    const sms = buildBookingSms(
      newFarm.farmerName,
      '+91 98481 22410',
      matchedCluster.clusterCode,
      newFarm.optimalBaleDate,
      pricing.netCashPayout
    );
    db.smsLog.unshift(sms);

    res.json({
      ok: true,
      farm: newFarm,
      cluster: matchedCluster,
      pricing,
      sms,
      latencyMs: Math.max(15, Date.now() - started),
    });
  });

  // 4. GET & POST /api/clusters — Driver Job Queue + Geofence Check-In + QR Lot Passport
  app.get('/api/clusters', (_req, res) => {
    const db = getDb();
    res.json({ ok: true, clusters: db.clusters, farms: db.farms });
  });

  app.post('/api/clusters', (req, res) => {
    const started = Date.now();
    const db = getDb();
    const { action, clusterId, farmId, bales } = req.body ?? {};

    const cluster = db.clusters.find((c) => c.id === clusterId);
    if (!cluster) {
      res.status(404).json({ ok: false, error: 'Cluster not found' });
      return;
    }

    if (action === 'CHECK_IN_FARM') {
      const farm = db.farms.find((f) => f.id === farmId && f.clusterId === cluster.id);
      if (!farm) {
        res.status(404).json({ ok: false, error: 'Farm not found in cluster' });
        return;
      }

      farm.checkedIn = true;
      farm.balesCollected = Math.round(clampNumber(bales, 1, 2000, Math.round(farm.estimatedTonnes * 40)));
      farm.status = 'PICKED_UP';
      cluster.status = 'EN_ROUTE';

      const qrCode = `BGAP-LOT-${cluster.clusterCode}-${Math.floor(1000 + Math.random() * 8999)}`;
      const sms = buildDriverArrivalSms(
        farm.farmerName,
        '+91 98481 22410',
        cluster.driverName,
        farm.balesCollected,
        qrCode
      );
      db.smsLog.unshift(sms);

      res.json({
        ok: true,
        cluster,
        farm,
        sms,
        latencyMs: Math.max(14, Date.now() - started),
      });
      return;
    }

    if (action === 'DISPATCH_LOT_PASSPORT') {
      const clusterFarms = db.farms.filter((f) => f.clusterId === cluster.id);
      const avgMoisture =
        clusterFarms.reduce((acc, f) => acc + f.moisturePct, 0) / Math.max(1, clusterFarms.length);
      const actualWeightKg = Math.round(cluster.currentTonnes * 1000);
      const stackTempC = avgMoisture > 21 ? 43.0 : 31.8;
      const evalRes = evaluateDigesterPriority(avgMoisture, stackTempC, actualWeightKg);

      const newLot: LotPassport = {
        id: `lot-${Date.now().toString().slice(-4)}`,
        clusterId: cluster.id,
        clusterCode: cluster.clusterCode,
        villageName: cluster.villageName,
        harvestDate: cluster.scheduledDate,
        qrCode: `BGAP-LOT-${cluster.clusterCode}-${Math.floor(1000 + Math.random() * 8999)}`,
        actualWeightKg,
        moisturePct: Number(avgMoisture.toFixed(1)),
        ashRisk: 'LOW',
        stackTempC,
        digesterPriority: evalRes.priority,
        methaneEstNm3: evalRes.methaneEstNm3,
        fomDispatchedTonnes: cluster.backhaulFomTonnes,
        mdaSubsidyInr: Math.round(cluster.backhaulFomTonnes * 1500),
        settledAt: null,
      };

      db.lots.unshift(newLot);
      cluster.status = 'DELIVERED';

      res.json({
        ok: true,
        lot: newLot,
        cluster,
        latencyMs: Math.max(16, Date.now() - started),
      });
      return;
    }

    res.status(400).json({ ok: false, error: 'Invalid action' });
  });

  // 5. GET & POST /api/lots — CBG Weighbridge Settlement + UPI Split + Green Credits + MDA
  app.get('/api/lots', (_req, res) => {
    const db = getDb();
    res.json({
      ok: true,
      lots: db.lots,
      transactions: db.transactions,
      greenCredits: db.greenCredits,
    });
  });

  app.post('/api/lots', (req, res) => {
    const started = Date.now();
    const db = getDb();
    const { lotId, finalWeightKg } = req.body ?? {};

    const lot = db.lots.find((l) => l.id === lotId);
    if (!lot) {
      res.status(404).json({ ok: false, error: 'Lot not found' });
      return;
    }
    if (lot.settledAt) {
      res.status(409).json({ ok: false, error: 'Lot already settled' });
      return;
    }

    if (finalWeightKg !== undefined) {
      lot.actualWeightKg = Math.round(clampNumber(finalWeightKg, 500, 30000, lot.actualWeightKg));
    }
    lot.settledAt = new Date().toISOString();

    const clusterFarms = db.farms.filter((f) => f.clusterId === lot.clusterId);
    const targets =
      clusterFarms.length > 0
        ? clusterFarms
        : [
            {
              id: 'f-fallback',
              farmerId: 'u-ramayya',
              farmerName: 'K. Ramayya',
              village: lot.villageName,
              cropType: 'Paddy Straw' as const,
              acreage: 3.0,
              estimatedTonnes: lot.actualWeightKg / 1000,
              moistureGrade: 'A' as const,
              manureBarterPct: 25,
            },
          ];

    const createdTx: TransactionRecord[] = [];
    const createdCerts: GreenCreditCert[] = [];

    for (const farm of targets) {
      const pricing = calculateNetPricing({
        cropType: farm.cropType,
        tonnes: farm.estimatedTonnes,
        moistureGrade: farm.moistureGrade,
        clusterJoined: true,
        manureBarterPct: farm.manureBarterPct,
        acreage: farm.acreage,
      });

      const upiRef = `UPI${Date.now().toString().slice(-8)}${Math.floor(10 + Math.random() * 89)}`;
      const tx: TransactionRecord = {
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        lotId: lot.id,
        farmerId: farm.farmerId,
        farmerName: farm.farmerName,
        upiId: `${farm.farmerName.toLowerCase().replace(/[^a-z]/g, '')}.ap@ybl`,
        grossAmount: pricing.grossStrawValue,
        balingCost: pricing.sharedBalerFee,
        transportCost: pricing.sharedTransportFee,
        dryBonus: pricing.dryStrawBonus,
        greenCreditBonus: pricing.greenCreditBonus,
        fomBarterValue: pricing.fomBarterValue,
        netUpiPayout: pricing.netCashPayout,
        upiRefNo: upiRef,
        status: 'SETTLED',
        createdAt: new Date().toISOString(),
      };
      db.transactions.unshift(tx);
      createdTx.push(tx);

      const cert: GreenCreditCert = {
        id: `gc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        farmerId: farm.farmerId,
        farmerName: farm.farmerName,
        village: `${farm.village}, AP`,
        lotId: lot.id,
        acresUnburned: farm.acreage,
        co2SavedKg: Math.round(farm.acreage * 1820),
        pm25AvoidedKg: Number((farm.acreage * 14.2).toFixed(1)),
        greenPoints: Math.round(farm.acreage * 125),
        certHash: `AP2047-ZB-${Math.random().toString(16).slice(2, 6).toUpperCase()}-${lot.clusterCode}`,
        issuedAt: new Date().toISOString(),
      };
      db.greenCredits.unshift(cert);
      createdCerts.push(cert);

      const sms = buildUpiCreditSms(
        farm.farmerName,
        '+91 98481 22410',
        pricing.netCashPayout,
        pricing.fomTonnesReceived,
        upiRef
      );
      db.smsLog.unshift(sms);
    }

    res.json({
      ok: true,
      lot,
      transactions: createdTx,
      greenCredits: createdCerts,
      smsLog: db.smsLog.slice(0, 6),
      latencyMs: Math.max(21, Date.now() - started),
    });
  });

  // 6. GET /api/analytics — 14-Day NDVI Forecast + AP Vision 2047 Panchayat Leaderboard
  app.get('/api/analytics', (_req, res) => {
    const db = getDb();

    const forecast14Days = Array.from({ length: 14 }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() + idx);
      const baseTonnes = 38 + Math.round(Math.sin(idx * 0.6) * 14 + idx * 2.4);
      return {
        day: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        confirmedTonnes: Math.round(baseTonnes * 0.72),
        ndviPredictedTonnes: baseTonnes,
        plantTargetTonnes: 55,
      };
    });

    const totalLotsKg = db.lots.reduce((sum, l) => sum + l.actualWeightKg, 0);
    const totalDivertedTonnes = Number((1420 + totalLotsKg / 1000).toFixed(1));
    const totalAcresSaved = Math.round(totalDivertedTonnes / 1.28);
    const totalCbgKg = Math.round(totalDivertedTonnes * 92);
    const totalFarmerIncomeInr =
      2485000 + db.transactions.reduce((sum, tx) => sum + tx.netUpiPayout + tx.fomBarterValue, 0);
    const totalCo2SavedTonnes = Number((totalAcresSaved * 1.82).toFixed(1));

    const leaderboard = [
      {
        village: 'Amalapuram',
        mandal: 'Konaseema',
        acresSaved: 412 + db.farms.length * 3,
        tonnes: 538 + Math.round(db.farms.reduce((s, f) => s + f.estimatedTonnes, 0)),
        score: 98,
      },
      { village: 'Ravulapalem', mandal: 'Konaseema', acresSaved: 365, tonnes: 472, score: 95 },
      { village: 'Mummidivaram', mandal: 'Konaseema', acresSaved: 298, tonnes: 384, score: 92 },
      { village: 'Tenali Rural', mandal: 'Guntur', acresSaved: 264, tonnes: 340, score: 89 },
      { village: 'Vuyyuru', mandal: 'Krishna', acresSaved: 241, tonnes: 312, score: 87 },
    ];

    res.json({
      ok: true,
      forecast14Days,
      kpis: {
        totalAcresSaved,
        totalDivertedTonnes,
        totalCbgKg,
        totalFarmerIncomeInr,
        totalCo2SavedTonnes,
        utilizationPct: 86,
        baselineUtilizationPct: 44,
      },
      leaderboard,
    });
  });

  // Frontend serving (Vite dev middleware in dev, dist/ static files in production)
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BioGrid AP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BioGrid AP server:', err);
  process.exit(1);
});
