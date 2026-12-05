import type {
  CropType,
  DigesterPriority,
  GeoPoint,
  MoistureGrade,
  PricingBreakdown,
  WeatherDay,
} from '../types/biogrid.ts';

export const AP_VILLAGE_COORDS: Record<string, { lat: number; lng: number; mandal: string }> = {
  Amalapuram: { lat: 16.5775, lng: 82.0031, mandal: 'Konaseema' },
  Mummidivaram: { lat: 16.643, lng: 82.113, mandal: 'Konaseema' },
  Ravulapalem: { lat: 16.766, lng: 81.838, mandal: 'Konaseema' },
  Kakinada: { lat: 16.9891, lng: 82.2475, mandal: 'Kakinada' },
  Rajahmundry: { lat: 17.0005, lng: 81.804, mandal: 'East Godavari' },
  Guntur: { lat: 16.3067, lng: 80.4365, mandal: 'Guntur' },
  Tenali: { lat: 16.2428, lng: 80.64, mandal: 'Guntur' },
  Vuyyuru: { lat: 16.3652, lng: 80.8442, mandal: 'Krishna' },
};

export const KONASEEMA_CBG_PLANT: GeoPoint = { lat: 16.612, lng: 82.055 };

// 1. TELUGU + ENGLISH NLP VOICE INTENT PARSER
export interface ParsedVoiceIntent {
  village: string;
  cropType: CropType;
  acreage: number;
  harvestDate: string;
  confidence: number;
  rawTranscript: string;
}

export function parseTeluguVoiceTranscript(transcript: string): ParsedVoiceIntent {
  const safeTranscript = String(transcript || '').slice(0, 400);
  const text = safeTranscript.toLowerCase();

  let village = 'Amalapuram';
  if (text.includes('కాకినాడ') || text.includes('kakinada')) village = 'Kakinada';
  else if (text.includes('రాజమండ్రి') || text.includes('rajahmundry')) village = 'Rajahmundry';
  else if (text.includes('గుంటూరు') || text.includes('guntur')) village = 'Guntur';
  else if (text.includes('రావులపాలెం') || text.includes('ravulapalem')) village = 'Ravulapalem';
  else if (text.includes('ముమ్మిడివరం') || text.includes('mummidivaram')) village = 'Mummidivaram';
  else if (text.includes('తెనాలి') || text.includes('tenali')) village = 'Tenali';
  else if (text.includes('ఉయ్యూరు') || text.includes('vuyyuru')) village = 'Vuyyuru';
  else if (text.includes('అమలాపురం') || text.includes('amalapuram')) village = 'Amalapuram';

  let cropType: CropType = 'Paddy Straw';
  if (text.includes('కొబ్బరి') || text.includes('coconut')) cropType = 'Coconut Husk';
  else if (text.includes('చెరకు') || text.includes('sugarcane')) cropType = 'Sugarcane Trash';
  else if (text.includes('పత్తి') || text.includes('cotton')) cropType = 'Cotton Stalk';

  let acreage = 3.0;
  const digitMatch = text.match(/(\d+(\.\d+)?)\s*(ఎకర|acre|ekar)/i) || text.match(/\b(\d+(\.\d+)?)\b/);
  if (digitMatch) {
    acreage = Math.min(25, Math.max(0.5, parseFloat(digitMatch[1])));
  } else if (text.includes('రెండు') || text.includes('rendu')) acreage = 2;
  else if (text.includes('మూడు') || text.includes('moodu')) acreage = 3;
  else if (text.includes('నాలుగు') || text.includes('nalugu')) acreage = 4;
  else if (text.includes('ఐదు') || text.includes('aidu')) acreage = 5;

  const base = new Date();
  let offsetDays = 1;
  if (text.includes('ఈరోజు') || text.includes('today')) offsetDays = 0;
  else if (text.includes('రేపు') || text.includes('tomorrow')) offsetDays = 1;
  else if (text.includes('ఎల్లుండి') || text.includes('day after')) offsetDays = 2;
  else if (text.includes('నిన్న') || text.includes('yesterday')) offsetDays = -1;

  base.setDate(base.getDate() + offsetDays);
  const harvestDate = base.toISOString().split('T')[0];

  return {
    village,
    cropType,
    acreage,
    harvestDate,
    confidence: 0.96,
    rawTranscript: safeTranscript,
  };
}

// 2. AI YIELD & DRY-WINDOW / CYCLONE SHIELD ENGINE
const CROP_YIELD_FACTOR: Record<CropType, { min: number; max: number; baseRateInr: number }> = {
  'Paddy Straw': { min: 1.1, max: 1.45, baseRateInr: 1650 },
  'Coconut Husk': { min: 1.3, max: 1.7, baseRateInr: 1900 },
  'Sugarcane Trash': { min: 1.5, max: 2.0, baseRateInr: 1750 },
  'Cotton Stalk': { min: 0.9, max: 1.25, baseRateInr: 1550 },
};

export function isValidCropType(val: unknown): val is CropType {
  return typeof val === 'string' && val in CROP_YIELD_FACTOR;
}

export function estimateBiomassYield(cropType: CropType, acreage: number) {
  const factor = CROP_YIELD_FACTOR[cropType] ?? CROP_YIELD_FACTOR['Paddy Straw'];
  const minTonnes = Number((acreage * factor.min).toFixed(2));
  const maxTonnes = Number((acreage * factor.max).toFixed(2));
  const expectedTonnes = Number(((minTonnes + maxTonnes) / 2).toFixed(2));
  return { minTonnes, maxTonnes, expectedTonnes, baseRateInr: factor.baseRateInr };
}

export function computeDryWindowSchedule(
  harvestDateStr: string,
  forecast: WeatherDay[],
  simulateCyclone = false
) {
  const days = forecast.map((d, idx) => {
    if (simulateCyclone && idx === 1) {
      return { ...d, rainProb: 88, humidity: 91, tempMax: 27, isOptimal: false };
    }
    if (simulateCyclone && idx === 2) {
      return { ...d, rainProb: 94, humidity: 94, tempMax: 26, isOptimal: false };
    }
    return d;
  });

  const rainRushAlert = days.slice(0, 3).some((d) => d.rainProb >= 65);

  let optimalIdx = 4;
  if (rainRushAlert) {
    optimalIdx = 0;
  } else {
    const dryCandidate = days.findIndex((d, i) => i >= 3 && i <= 5 && d.rainProb < 30);
    optimalIdx = dryCandidate !== -1 ? dryCandidate : 4;
  }

  const markedForecast = days.map((d, idx) => ({
    ...d,
    isOptimal: idx === optimalIdx,
  }));

  return {
    rainRushAlert,
    optimalBaleDate: markedForecast[optimalIdx]?.date || harvestDateStr,
    expectedMoisturePct: rainRushAlert ? 19.5 : 16.8,
    forecast: markedForecast,
  };
}

// 3. TRANSPARENT NET-IN-HAND + CIRCULAR BACKHAUL FOM MANURE BARTER ENGINE
export function calculateNetPricing(params: {
  cropType: CropType;
  tonnes: number;
  moistureGrade: MoistureGrade;
  clusterJoined: boolean;
  manureBarterPct: number;
  acreage: number;
}): PricingBreakdown {
  const factor = CROP_YIELD_FACTOR[params.cropType] ?? CROP_YIELD_FACTOR['Paddy Straw'];
  const baseRatePerTonne = factor.baseRateInr;
  const gradeMultiplier = params.moistureGrade === 'A' ? 1.0 : params.moistureGrade === 'B' ? 0.92 : 0.78;
  const grossStrawValue = Math.round(params.tonnes * baseRatePerTonne * gradeMultiplier);

  const dryStrawBonus = params.moistureGrade === 'A' ? Math.round(params.tonnes * 150) : 0;
  const greenCreditBonus = Math.round(params.acreage * 120);

  const soloBalerCost = Math.round(params.tonnes * 480);
  const sharedBalerFee = params.clusterJoined ? Math.round(params.tonnes * 260) : soloBalerCost;

  const soloTransportCost = Math.round(params.tonnes * 520);
  let sharedTransportFee = params.clusterJoined ? Math.round(params.tonnes * 280) : soloTransportCost;

  let backhaulDiscountInr = 0;
  if (params.manureBarterPct >= 20) {
    backhaulDiscountInr = Math.round(sharedTransportFee * 0.35);
    sharedTransportFee -= backhaulDiscountInr;
  }

  const preBarterNet = Math.max(
    0,
    grossStrawValue + dryStrawBonus + greenCreditBonus - sharedBalerFee - sharedTransportFee
  );

  const fomBarterValue = Math.round(preBarterNet * (params.manureBarterPct / 100));
  const fomTonnesReceived = Number((fomBarterValue / 1800).toFixed(2));
  const netCashPayout = preBarterNet - fomBarterValue;

  return {
    tonnes: params.tonnes,
    baseRatePerTonne,
    grossStrawValue,
    dryStrawBonus,
    greenCreditBonus,
    soloBalerCost,
    sharedBalerFee,
    soloTransportCost,
    sharedTransportFee,
    backhaulDiscountInr,
    fomBarterValue,
    fomTonnesReceived,
    netCashPayout,
    totalFarmerBenefit: preBarterNet,
  };
}

// 4. SPATIAL DISTANCE & VRP MULTI-STOP ROUTE
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function optimizeVrpRoute(plant: GeoPoint, stops: GeoPoint[]): [number, number][] {
  const remaining = [...stops];
  const ordered: [number, number][] = [[plant.lat, plant.lng]];
  let current = plant;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    remaining.forEach((pt, idx) => {
      const d = haversineKm(current, pt);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    const next = remaining.splice(bestIdx, 1)[0];
    ordered.push([next.lat, next.lng]);
    current = next;
  }

  ordered.push([plant.lat, plant.lng]);
  return ordered;
}

// 5. SMARTPHONE VISUAL MOISTURE & QUALITY BAND CLASSIFIER
export interface MoistureCheckResult {
  grade: MoistureGrade;
  moisturePct: number;
  label: string;
  labelTe: string;
  ashRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  guaranteeMsg: string;
}

export function analyzeStrawColorSample(
  sampleType: 'GOLDEN_DRY' | 'GREEN_WET' | 'SOIL_MIXED' | 'CUSTOM_RGB',
  avgRgb?: { r: number; g: number; b: number }
): MoistureCheckResult {
  if (sampleType === 'CUSTOM_RGB' && avgRgb) {
    const { r, g, b } = avgRgb;
    if (r > 155 && g > 120 && b < 95) sampleType = 'GOLDEN_DRY';
    else if (g > r + 10) sampleType = 'GREEN_WET';
    else sampleType = 'SOIL_MIXED';
  }

  if (sampleType === 'GOLDEN_DRY') {
    return {
      grade: 'A',
      moisturePct: 16.4,
      label: 'Grade A — Golden Optimal (<20% Moisture)',
      labelTe: 'గ్రేడ్ A — బంగారు ఎండు గడ్డి (<20% తేమ)',
      ashRisk: 'LOW',
      guaranteeMsg: 'Pre-Verified Lock: Eligible for +₹150/T Dry Bonus. Weighbridge deduction blocked.',
    };
  }
  if (sampleType === 'GREEN_WET') {
    return {
      grade: 'B',
      moisturePct: 26.8,
      label: 'Grade B — Green/Wet (>25% Moisture)',
      labelTe: 'గ్రేడ్ B — పచ్చి / తడి గడ్డి (>25% తేమ)',
      ashRisk: 'LOW',
      guaranteeMsg: 'Tip: Sun-dry 2 more days to upgrade to Grade A and earn +₹150/T bonus.',
    };
  }
  return {
    grade: 'C',
    moisturePct: 21.5,
    label: 'Grade C — Soil-Mixed / High Ash Risk',
    labelTe: 'గ్రేడ్ C — మట్టి కలిసిన గడ్డి (అధిక బూడిద రిస్క్)',
    ashRisk: 'HIGH',
    guaranteeMsg: 'Shake soil off before baling to avoid digester ash penalty.',
  };
}

// 6. YARD FIRE & METHANE GUARD ENGINE
export function evaluateDigesterPriority(
  moisturePct: number,
  stackTempC: number,
  weightKg: number
): { priority: DigesterPriority; methaneEstNm3: number; alertReason: string } {
  const dryTonnes = (weightKg / 1000) * (1 - moisturePct / 100);
  const methaneEstNm3 = Math.round(dryTonnes * 245);

  if (moisturePct > 22 || stackTempC >= 42) {
    return {
      priority: 'HIGH',
      methaneEstNm3,
      alertReason:
        stackTempC >= 42
          ? `Heating Stack (${stackTempC}°C) — Fire & Volatile Solid Loss Risk! Feed First.`
          : `High Moisture (${moisturePct}%) — Microbial Heating Risk! Feed First.`,
    };
  }
  if (moisturePct > 19 || stackTempC >= 36) {
    return {
      priority: 'MEDIUM',
      methaneEstNm3,
      alertReason: 'Moderate warming — schedule within 48 hours.',
    };
  }
  return {
    priority: 'NORMAL',
    methaneEstNm3,
    alertReason: 'Stable dry stack — safe for 30-day yard storage.',
  };
}
