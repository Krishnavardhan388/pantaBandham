import React, { useEffect, useState, useRef } from 'react';
import { useBioGrid } from '../context/BioGridContext.tsx';
import { t } from '../lib/i18n.ts';
import {
  analyzeStrawColorSample,
  calculateNetPricing,
  estimateBiomassYield,
} from '../lib/engines.ts';
import type { MoistureCheckResult } from '../lib/engines.ts';
import type { CropType, WeatherDay } from '../types/biogrid.ts';
import LeafletMap from './LeafletMap.tsx';
import {
  Mic,
  Volume2,
  CloudRain,
  Sun,
  Users,
  Camera,
  CheckCircle2,
  XCircle,
  Award,
  Recycle,
  ShieldCheck,
  HelpCircle,
  QrCode,
  AlertTriangle,
} from 'lucide-react';

interface StrawSampleOption {
  key: 'GOLDEN_DRY' | 'GREEN_WET' | 'SOIL_MIXED';
  title: string;
  sub: string;
  imageUrl: string;
  fallbackGradient: string;
}

const STRAW_SAMPLES: StrawSampleOption[] = [
  {
    key: 'GOLDEN_DRY',
    title: 'Golden Dry',
    sub: '<18% Moisture',
    imageUrl: '/images/straw_golden_dry.jpg',
    fallbackGradient: 'from-amber-300 via-yellow-400 to-amber-500',
  },
  {
    key: 'GREEN_WET',
    title: 'Green Wet',
    sub: '>25% Moisture',
    imageUrl: '/images/straw_green_wet.jpg',
    fallbackGradient: 'from-lime-500 via-green-600 to-emerald-700',
  },
  {
    key: 'SOIL_MIXED',
    title: 'Soil-Mixed',
    sub: 'High Ash Risk',
    imageUrl: '/images/straw_soil_mixed.jpg',
    fallbackGradient: 'from-stone-500 via-amber-800 to-stone-700',
  },
];

export default function FarmerWorkspace() {
  const { lang, farms, clusters, greenCredits, pushTrace, refreshAll } = useBioGrid();
  const copy = t(lang).farmer;

  // Voice & Farm Card State
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [village, setVillage] = useState('Amalapuram');
  const [cropType, setCropType] = useState<CropType>('Paddy Straw');
  const [acreage, setAcreage] = useState<number>(3);
  const [harvestDate, setHarvestDate] = useState<string>(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );

  // Weather & Cyclone Shield State
  const [cycloneMode, setCycloneMode] = useState(false);
  const [weatherDays, setWeatherDays] = useState<WeatherDay[]>([]);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [optimalBaleDate, setOptimalBaleDate] = useState(
    new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0]
  );
  const [rainRushAlert, setRainRushAlert] = useState(false);

  // Moisture Camera Check State
  const [qualityCheck, setQualityCheck] = useState<MoistureCheckResult>(
    analyzeStrawColorSample('GOLDEN_DRY')
  );
  const [activePhotoSample, setActivePhotoSample] = useState<
    'GOLDEN_DRY' | 'GREEN_WET' | 'SOIL_MIXED'
  >('GOLDEN_DRY');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Cluster & Barter State
  const [manureBarterPct, setManureBarterPct] = useState<number>(25);
  const [bookingStatus, setBookingStatus] = useState<'IDLE' | 'SAVING' | 'CONFIRMED' | 'DECLINED'>(
    'IDLE'
  );
  const [showCertModal, setShowCertModal] = useState(false);

  const yieldEst = estimateBiomassYield(cropType, acreage);
  const pricing = calculateNetPricing({
    cropType,
    tonnes: yieldEst.expectedTonnes,
    moistureGrade: qualityCheck.grade,
    clusterJoined: true,
    manureBarterPct,
    acreage,
  });

  const activeCluster = clusters.find((c) => c.villageName === village) || clusters[0];
  const clusterFarms = farms.filter((f) => f.clusterId === activeCluster?.id);
  const projectedTonnes = activeCluster
    ? Math.min(15, Number((activeCluster.currentTonnes + yieldEst.expectedTonnes).toFixed(1)))
    : yieldEst.expectedTonnes;

  const loadWeather = async (v: string, hDate: string, cyclone: boolean) => {
    setWeatherLoading(true);
    try {
      const res = await fetch(
        `/api/weather?village=${encodeURIComponent(v)}&harvestDate=${encodeURIComponent(
          hDate
        )}&cyclone=${cyclone}`
      ).then((r) => r.json());
      if (res.ok) {
        setWeatherDays(res.forecast);
        setOptimalBaleDate(res.optimalBaleDate);
        setRainRushAlert(res.rainRushAlert);
        pushTrace({
          action: cyclone ? 'Cyclone Shield Triggered' : 'Estimate Yield & Weather',
          engineLabel: `Yield Formula + ${res.source}`,
          pipeline: [
            'Crop Yield Model',
            'Open-Meteo 7D API',
            'Dry-Window (<20% Moisture)',
            'Cyclone Shield',
          ],
          sqlOrFormula: `Tonnes = ${acreage}ac x 1.275 = ${yieldEst.expectedTonnes}T | RainRush = ${res.rainRushAlert}`,
          payload: {
            village: v,
            optimalBaleDate: res.optimalBaleDate,
            rainRushAlert: res.rainRushAlert,
          },
          latencyMs: res.latencyMs,
        });
      }
    } finally {
      setWeatherLoading(false);
    }
  };

  useEffect(() => {
    loadWeather(village, harvestDate, cycloneMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [village, cycloneMode]);

  const startVoiceRecognition = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      runSimulatedVoice();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === 'te' ? 'te-IN' : 'en-IN';
    recognition.interimResults = false;

    setListening(true);
    recognition.onresult = async (event) => {
      const spoken = event.results[0][0].transcript;
      setListening(false);
      await parseVoiceText(spoken);
    };
    recognition.onerror = () => {
      setListening(false);
      runSimulatedVoice();
    };
    recognition.start();
  };

  const runSimulatedVoice = async () => {
    const sampleTelugu =
      'నమస్కారం, నా గ్రామం అమలాపురం. నాకు 3 ఎకరాల వరి గడ్డి ఉంది, రేపు కోత అవుతుంది.';
    await parseVoiceText(sampleTelugu);
  };

  const parseVoiceText = async (spoken: string) => {
    setTranscript(spoken);
    const res = await fetch('/api/voice-parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: spoken }),
    }).then((r) => r.json());

    if (res.ok) {
      setVillage(res.parsed.village);
      setCropType(res.parsed.cropType);
      setAcreage(res.parsed.acreage);
      setHarvestDate(res.parsed.harvestDate);
      setBookingStatus('IDLE');

      pushTrace({
        action: 'Mic Tap (Telugu Voice)',
        engineLabel: 'Web Speech te-IN + Agri-NLP Intent Parser',
        pipeline: ['Mic Audio', 'te-IN STT', 'Telugu NLP Extractor', 'Visual Farm Card'],
        payload: res.parsed,
        latencyMs: res.latencyMs,
      });
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 40;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, 40, 40);
      const data = ctx.getImageData(0, 0, 40, 40).data;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
      const px = data.length / 4;
      const result = analyzeStrawColorSample('CUSTOM_RGB', {
        r: Math.round(r / px),
        g: Math.round(g / px),
        b: Math.round(b / px),
      });
      setQualityCheck(result);
      URL.revokeObjectURL(objectUrl);
      pushTrace({
        action: 'Camera Bale Moisture Check',
        engineLabel: 'Smartphone RGB Spectral Moisture Classifier',
        pipeline: ['Camera Capture', '40x40 RGB Histogram', 'Grade Lock (Anti-Deduction)'],
        payload: { grade: result.grade, moisturePct: result.moisturePct, ashRisk: result.ashRisk },
        latencyMs: 32,
      });
    };
    img.src = objectUrl;
  };

  const selectSamplePhoto = (sample: 'GOLDEN_DRY' | 'GREEN_WET' | 'SOIL_MIXED') => {
    setActivePhotoSample(sample);
    const result = analyzeStrawColorSample(sample);
    setQualityCheck(result);
    pushTrace({
      action: 'Bale Quality Pre-Check',
      engineLabel: 'Visual Colour/Moisture Band Lock',
      pipeline: ['Field Photo', 'Golden vs Green/Soil CV', `Locked Grade ${result.grade}`],
      payload: { sample, grade: result.grade, moisturePct: result.moisturePct },
      latencyMs: 19,
    });
  };

  const handleConfirmPickup = async () => {
    setBookingStatus('SAVING');
    const res = await fetch('/api/farms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farmerName: 'K. Ramayya',
        farmerNameTe: 'కె. రామయ్య',
        village,
        cropType,
        acreage,
        harvestDate,
        optimalBaleDate,
        rainRushAlert,
        moistureGrade: qualityCheck.grade,
        moisturePct: qualityCheck.moisturePct,
        manureBarterPct,
      }),
    }).then((r) => r.json());

    if (res.ok) {
      setBookingStatus('CONFIRMED');
      await refreshAll();
      pushTrace({
        action: 'Confirm Pickup & Join Cluster',
        engineLabel: 'PostgreSQL + PostGIS ST_DWithin 5km + 2G SMS Gateway',
        pipeline: [
          'Farm Listing Saved',
          'PostGIS 5km ±3d Cluster',
          'VRP Route Re-Opt',
          'Telugu 2G SMS',
        ],
        sqlOrFormula:
          'SELECT id FROM pickup_clusters WHERE ST_DWithin(center_geom, ST_MakePoint(82.003,16.577), 5000);',
        payload: {
          farmId: res.farm.id,
          clusterCode: res.cluster.clusterCode,
          clusterLoad: `${res.cluster.currentTonnes}T / ${res.cluster.targetTonnes}T`,
          netCashPayout: res.pricing.netCashPayout,
          fomTonnes: res.pricing.fomTonnesReceived,
        },
        latencyMs: res.latencyMs,
      });
    } else {
      setBookingStatus('IDLE');
    }
  };

  const latestCert = greenCredits[0];
  const clusterSavingsInr =
    pricing.soloBalerCost +
    pricing.soloTransportCost -
    (pricing.sharedBalerFee + pricing.sharedTransportFee);

  return (
    <div className="space-y-8 pb-16">
      {/* 1. HERO VOICE-FIRST BOOKING BANNER */}
      <section className="relative rounded-2xl overflow-hidden border border-stone-200 bg-slate-900 text-white">
        {!failedImages.hero && (
          <img
            src="/images/konaseema_paddy_harvest.jpg"
            alt="Konaseema Andhra Pradesh golden paddy fields during harvest season"
            referrerPolicy="no-referrer"
            onError={() => setFailedImages((prev) => ({ ...prev, hero: true }))}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-emerald-950/82 to-slate-950/75"
        />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center lg:text-left max-w-2xl">
            <p className="text-xs font-semibold text-amber-300 tracking-wide">
              Voice-First Farmer App · శూన్య టైపింగ్ · Konaseema Delta
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance leading-tight">
              {copy.voiceTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{copy.voiceHint}</p>

            {transcript && (
              <div className="mt-3 bg-slate-950/75 border border-white/15 rounded-xl px-4 py-3 text-sm font-medium text-amber-100">
                “{transcript}”
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={startVoiceRecognition}
              className={`w-24 h-24 rounded-full flex flex-col items-center justify-center font-bold shadow-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                listening
                  ? 'bg-red-600 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 mic-glow'
              }`}
            >
              <Mic className="w-9 h-9" />
              <span className="text-[11px] mt-1 font-extrabold">
                {listening ? 'LISTENING' : lang === 'te' ? 'మాట్లాడండి' : 'SPEAK'}
              </span>
            </button>

            <button
              type="button"
              onClick={runSimulatedVoice}
              className="touch-btn px-4 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2 border border-white/20 transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{copy.demoVoiceBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. VISUAL FARM CARD (ZERO TYPING) */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">{copy.farmCardTitle}</h2>
          <span className="text-xs text-slate-500 font-medium">
            Farmer: K. Ramayya (కె. రామయ్య) · UPI: ramayya.ap@ybl
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="farm-village" className="text-xs font-semibold text-slate-600 block">
              {copy.village}
            </label>
            <select
              id="farm-village"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="w-full touch-btn px-3 rounded-lg bg-[#FAFAF8] border border-stone-300 font-semibold text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="Amalapuram">Amalapuram (అమలాపురం)</option>
              <option value="Mummidivaram">Mummidivaram (ముమ్మిడివరం)</option>
              <option value="Ravulapalem">Ravulapalem (రావులపాలెం)</option>
              <option value="Kakinada">Kakinada (కాకినాడ)</option>
              <option value="Rajahmundry">Rajahmundry (రాజమండ్రి)</option>
              <option value="Guntur">Guntur (గుంటూరు)</option>
              <option value="Tenali">Tenali (తెనాలి)</option>
              <option value="Vuyyuru">Vuyyuru (ఉయ్యూరు)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="farm-crop" className="text-xs font-semibold text-slate-600 block">
              {copy.crop}
            </label>
            <select
              id="farm-crop"
              value={cropType}
              onChange={(e) => setCropType(e.target.value as CropType)}
              className="w-full touch-btn px-3 rounded-lg bg-[#FAFAF8] border border-stone-300 font-semibold text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="Paddy Straw">Paddy Straw (వరి గడ్డి)</option>
              <option value="Coconut Husk">Coconut Husk (కొబ్బరి పీచు)</option>
              <option value="Sugarcane Trash">Sugarcane Trash (చెరకు చెత్త)</option>
              <option value="Cotton Stalk">Cotton Stalk (పత్తి కట్టెలు)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 block">{copy.acres}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease acreage"
                onClick={() => setAcreage(Math.max(1, Number((acreage - 0.5).toFixed(1))))}
                className="w-11 h-11 rounded-lg bg-[#FAFAF8] border border-stone-300 hover:bg-stone-100 font-bold text-lg text-slate-900"
              >
                -
              </button>
              <span className="flex-1 text-center text-lg font-extrabold text-slate-900 tabular-nums">
                {acreage} ac
              </span>
              <button
                type="button"
                aria-label="Increase acreage"
                onClick={() => setAcreage(Math.min(15, Number((acreage + 0.5).toFixed(1))))}
                className="w-11 h-11 rounded-lg bg-[#FAFAF8] border border-stone-300 hover:bg-stone-100 font-bold text-lg text-slate-900"
              >
                +
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="farm-harvest" className="text-xs font-semibold text-slate-600 block">
              {copy.harvestDate}
            </label>
            <input
              id="farm-harvest"
              type="date"
              value={harvestDate}
              onChange={(e) => setHarvestDate(e.target.value)}
              className="w-full touch-btn px-3 rounded-lg bg-[#FAFAF8] border border-stone-300 font-semibold text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 3. AI YIELD & DRY-WINDOW / CYCLONE SHIELD SCHEDULER */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              {rainRushAlert ? (
                <CloudRain className="w-5 h-5 text-red-600 shrink-0" />
              ) : (
                <Sun className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <span>{copy.weatherTitle}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {village} 7-Day Forecast · Open-Meteo Coastal AP Model
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCycloneMode(!cycloneMode)}
            className={`touch-btn px-4 rounded-lg text-xs font-bold flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 ${
              cycloneMode
                ? 'bg-red-600 text-white border-red-700 hover:bg-red-700'
                : 'bg-white text-red-700 border-red-300 hover:bg-red-50'
            }`}
          >
            <CloudRain className="w-4 h-4 shrink-0" />
            <span>
              {copy.cycloneSimulate}: {cycloneMode ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {rainRushAlert && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 text-sm font-semibold flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>{copy.cycloneAlert}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-3 p-4 rounded-xl bg-[#FAFAF8] border border-stone-200 flex flex-col justify-between">
            <p className="text-xs font-semibold text-slate-600">{copy.estStraw}</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {yieldEst.minTonnes}–{yieldEst.maxTonnes} T
            </p>
            <p className="text-xs text-slate-600 mt-1 tabular-nums">
              Expected: <strong className="text-slate-900">{yieldEst.expectedTonnes}T</strong> dry biomass
            </p>
          </div>

          <div className="lg:col-span-3 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col justify-between">
            <p className="text-xs font-semibold text-emerald-900">{copy.optBaleDay}</p>
            <p className="text-2xl font-extrabold text-emerald-950 mt-1 font-mono tabular-nums">
              {optimalBaleDate}
            </p>
            <p className="text-xs font-bold text-emerald-700 mt-1">{copy.dryBonusTag}</p>
          </div>

          <div className="lg:col-span-6 p-3 rounded-xl bg-[#FAFAF8] border border-stone-200 flex items-center gap-2 overflow-x-auto">
            {weatherLoading && weatherDays.length === 0 ? (
              <div className="w-full py-6 text-center text-xs text-slate-500">
                Loading coastal weather forecast...
              </div>
            ) : (
              weatherDays.map((d) => (
                <div
                  key={d.date}
                  className={`flex-1 min-w-[74px] p-2.5 rounded-lg text-center border transition-colors ${
                    d.isOptimal
                      ? 'bg-emerald-700 text-white border-emerald-800'
                      : d.rainProb >= 65
                      ? 'bg-red-50 text-red-900 border-red-300'
                      : 'bg-white text-slate-800 border-stone-200'
                  }`}
                >
                  <div className="text-[11px] font-semibold whitespace-nowrap">{d.label}</div>
                  <div className="text-sm font-extrabold my-1 tabular-nums">{d.tempMax}°C</div>
                  <div className="text-[11px] font-mono tabular-nums">Rain {d.rainProb}%</div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 4. HYPERLOCAL VILLAGE CLUSTER JOINER + CAMERA BALE MOISTURE PRE-CHECK */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Village Cluster Joiner */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span>{copy.clusterTitle}</span>
                </h2>
                <p className="text-xs text-slate-600 mt-1">{copy.clusterDesc}</p>
              </div>
              <span className="font-mono text-xs font-bold text-emerald-800 whitespace-nowrap shrink-0">
                {activeCluster?.clusterCode || 'AML-CL-04'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#FAFAF8] border border-stone-200 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 tabular-nums">
                <span>
                  {activeCluster?.currentTonnes ?? 7.5} / {activeCluster?.targetTonnes ?? 10} Tonnes Filled
                </span>
                <span className="text-emerald-700">{clusterFarms.length} Neighbours Joined</span>
              </div>
              <div className="w-full h-3 bg-stone-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${Math.min(100, (projectedTonnes / 10) * 100)}%` }}
                />
              </div>
              <p className="text-xs text-slate-700 tabular-nums">
                Adding your <strong>{yieldEst.expectedTonnes}T</strong> brings cluster load to{' '}
                <strong>{projectedTonnes}T</strong> — saving{' '}
                <strong className="text-emerald-700">
                  ₹{clusterSavingsInr.toLocaleString('en-IN')}
                </strong>{' '}
                versus solo baling &amp; transport.
              </p>
            </div>
          </div>

          <LeafletMap farms={clusterFarms} cluster={activeCluster} height="240px" />
        </section>

        {/* Smartphone Camera Bale & Moisture Pre-Check */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Camera className="w-5 h-5 text-amber-600 shrink-0" />
                <span>{copy.cameraTitle}</span>
              </h2>
              <p className="text-xs text-slate-600 mt-1">{copy.cameraDesc}</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {STRAW_SAMPLES.map((s) => {
                const selected = activePhotoSample === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => selectSamplePhoto(s.key)}
                    className={`rounded-xl border-2 text-left overflow-hidden transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50/40'
                        : 'border-stone-200 hover:border-amber-400 bg-white'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                      {failedImages[s.key] ? (
                        <div className={`w-full h-full bg-gradient-to-br ${s.fallbackGradient}`} />
                      ) : (
                        <img
                          src={s.imageUrl}
                          alt={`${s.title} paddy straw sample (${s.sub})`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [s.key]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-2.5">
                      <div className="text-xs font-bold text-slate-900 truncate">{s.title}</div>
                      <div className="text-[11px] text-slate-600 tabular-nums">{s.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full touch-btn rounded-xl border border-dashed border-amber-500 bg-amber-50/60 hover:bg-amber-50 text-amber-950 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Camera className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {lang === 'te'
                  ? 'కెమెరాతో గడ్డి ఫోటో తీయండి / అప్‌లోడ్ చేయండి'
                  : 'Capture or Upload Live Field Photo'}
              </span>
            </button>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              qualityCheck.grade === 'A'
                ? 'bg-emerald-50/70 border-emerald-300'
                : qualityCheck.grade === 'B'
                ? 'bg-amber-50/70 border-amber-300'
                : 'bg-red-50/70 border-red-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="text-sm font-extrabold text-slate-900">
                {lang === 'te' ? qualityCheck.labelTe : qualityCheck.label}
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                {qualityCheck.moisturePct}% Moisture · Ash: {qualityCheck.ashRisk}
              </span>
            </div>
            <p className="text-xs text-slate-700 font-medium flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{qualityCheck.guaranteeMsg}</span>
            </p>
          </div>
        </section>
      </div>

      {/* 5. TRANSPARENT NET-IN-HAND CALCULATOR + CIRCULAR FOM MANURE BARTER */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Recycle className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>{copy.netTitle}</span>
          </h2>
          <span className="text-xs font-semibold text-emerald-800 tabular-nums">
            Total Value: ₹{pricing.totalFarmerBenefit.toLocaleString('en-IN')}
          </span>
        </div>

        {/* Empty-Backhaul Manure Swap Slider */}
        <div className="p-5 rounded-xl bg-[#FAFAF8] border border-stone-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="fom-slider" className="text-sm font-bold text-slate-900">
              {copy.barterLabel}
            </label>
            <span className="text-xs font-bold text-emerald-800 font-mono tabular-nums">
              {manureBarterPct}% FOM ({pricing.fomTonnesReceived}T) · {100 - manureBarterPct}% UPI Cash
            </span>
          </div>

          <input
            id="fom-slider"
            type="range"
            min={0}
            max={40}
            step={5}
            value={manureBarterPct}
            onChange={(e) => {
              const val = Number(e.target.value);
              setManureBarterPct(val);
              pushTrace({
                action: 'FOM Manure Barter Slider',
                engineLabel: 'Transparent Pricing + Empty-Backhaul Cost Reducer',
                pipeline: [
                  'Gross Value',
                  'Shared Cluster Fee',
                  val >= 20 ? '35% Backhaul Discount' : 'Standard Transport',
                  'Net UPI',
                ],
                sqlOrFormula: `Transport = SharedFee x ${
                  val >= 20 ? '0.65 (35% Off)' : '1.00'
                } | FOM = ₹1,800/T`,
                payload: { barterPct: val, backhaulActive: val >= 20 },
                latencyMs: 6,
              });
            }}
            className="w-full accent-emerald-700 h-2.5 cursor-pointer"
          />

          <div className="flex justify-between text-xs font-medium text-slate-600">
            <span>0% (Full UPI Cash)</span>
            <span className="text-emerald-800 font-bold">20% (Unlocks 35% Lorry Discount)</span>
            <span>40% (Max FOM Soil Boost)</span>
          </div>

          {manureBarterPct >= 20 && (
            <p className="text-xs font-semibold text-emerald-800 pt-1 tabular-nums">
              {copy.barterSave} (Extra ₹{pricing.backhaulDiscountInr.toLocaleString('en-IN')} saved on transport)
            </p>
          )}
        </div>

        {/* Crystal-Clear Rupee Breakdown + Payout CTA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 divide-y divide-stone-200 border border-stone-200 rounded-xl bg-white px-5 py-2 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <span className="text-slate-600">
                Gross Straw Value ({pricing.tonnes}T × ₹{pricing.baseRatePerTonne.toLocaleString('en-IN')})
              </span>
              <span className="font-bold text-slate-900 font-mono tabular-nums">
                ₹{pricing.grossStrawValue.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="py-3 flex justify-between gap-4 text-emerald-800">
              <span>Dry-Straw Quality Bonus (Grade {qualityCheck.grade})</span>
              <span className="font-bold font-mono tabular-nums">
                + ₹{pricing.dryStrawBonus.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="py-3 flex justify-between gap-4 text-emerald-800">
              <span>No-Burn Green Credit ({acreage} acres)</span>
              <span className="font-bold font-mono tabular-nums">
                + ₹{pricing.greenCreditBonus.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="py-3 flex justify-between gap-4 text-rose-700">
              <span>Shared Cluster Baler Fee</span>
              <span className="font-bold font-mono tabular-nums">
                − ₹{pricing.sharedBalerFee.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="py-3 flex justify-between gap-4 text-rose-700">
              <span>
                Shared Transport{' '}
                {pricing.backhaulDiscountInr > 0 && '(35% Backhaul Discount Applied)'}
              </span>
              <span className="font-bold font-mono tabular-nums">
                − ₹{pricing.sharedTransportFee.toLocaleString('en-IN')}
              </span>
            </div>
            {pricing.fomBarterValue > 0 && (
              <div className="py-3 flex justify-between gap-4 text-amber-900">
                <span>FOM Organic Manure Delivered ({pricing.fomTonnesReceived}T)</span>
                <span className="font-bold font-mono tabular-nums">
                  ₹{pricing.fomBarterValue.toLocaleString('en-IN')}
                </span>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between p-6 rounded-xl bg-emerald-800 text-white">
            <div>
              <p className="text-xs font-semibold text-emerald-200">
                Guaranteed Net Cash to UPI · ramayya.ap@ybl
              </p>
              <p className="text-4xl font-extrabold mt-2 font-mono tabular-nums">
                ₹{pricing.netCashPayout.toLocaleString('en-IN')}
              </p>
              {pricing.fomTonnesReceived > 0 && (
                <p className="text-sm text-amber-200 font-semibold mt-2 tabular-nums">
                  + {pricing.fomTonnesReceived} Tonnes FOM Manure (Worth ₹
                  {pricing.fomBarterValue.toLocaleString('en-IN')})
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-6">
              <button
                type="button"
                onClick={handleConfirmPickup}
                disabled={bookingStatus === 'SAVING'}
                className="touch-btn rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-extrabold text-sm px-4 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{bookingStatus === 'SAVING' ? 'Saving...' : copy.confirmBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => setBookingStatus('DECLINED')}
                className="touch-btn rounded-lg bg-white/12 hover:bg-white/20 text-white font-bold text-sm px-4 flex items-center justify-center gap-1.5 border border-white/25 transition-colors whitespace-nowrap"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{copy.declineBtn}</span>
              </button>
            </div>
          </div>
        </div>

        {bookingStatus === 'CONFIRMED' && (
          <div
            role="status"
            className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm font-semibold"
          >
            బుకింగ్ ఖరారైంది — Your farm joined Cluster {activeCluster?.clusterCode} and a 2G Telugu SMS
            has been queued. Switch to the Baler &amp; Driver or CBG Plant Ops tab to complete pickup and
            UPI settlement.
          </div>
        )}
        {bookingStatus === 'DECLINED' && (
          <div className="p-4 rounded-xl bg-stone-100 border border-stone-300 text-slate-700 text-sm font-medium">
            Booking declined — you remain in complete control. Adjust barter percentage or baling date
            anytime.
          </div>
        )}
      </section>

      {/* 6. ZERO-BURN GREEN CERTIFICATE & GOVT SCHEME HELPER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white rounded-2xl border border-stone-200 p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>{copy.certTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Verifiable AP Vision @2047 No-Burn Carbon Credit &amp; Soil Health Card
            </p>
          </div>

          {latestCert ? (
            <div className="p-5 rounded-xl bg-slate-900 text-white flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs text-emerald-300 font-mono">{latestCert.certHash}</div>
                <div className="text-lg font-extrabold">{latestCert.farmerName}</div>
                <div className="text-xs text-slate-300 tabular-nums">
                  {latestCert.acresUnburned} Acres Unburned ·{' '}
                  <strong className="text-white">{latestCert.co2SavedKg.toLocaleString('en-IN')} kg CO₂</strong>{' '}
                  Prevented ·{' '}
                  <strong className="text-white">{latestCert.pm25AvoidedKg} kg PM2.5</strong> Avoided
                </div>
                <div className="text-xs font-bold text-amber-300 pt-1 tabular-nums">
                  {latestCert.greenPoints} Green Credit Points Verified
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCertModal(true)}
                className="p-3 rounded-xl bg-white text-slate-900 hover:bg-amber-50 flex flex-col items-center gap-1 shrink-0 transition-colors"
              >
                <QrCode className="w-7 h-7" />
                <span className="text-[11px] font-bold whitespace-nowrap">View QR</span>
              </button>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-[#FAFAF8] border border-stone-200 text-xs text-slate-600">
              Complete a weighbridge settlement to mint your first Zero-Burn Green Certificate.
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>ప్రభుత్వ పథకాల సహాయం (GOBARdhan 2026 &amp; AP Subsidies)</span>
          </h2>
          <div className="divide-y divide-stone-200 text-xs">
            <div className="pb-3.5">
              <p className="font-bold text-slate-900 text-sm">
                01. GOBARdhan 2026 &amp; MDA Organic Manure Subsidy (₹1,500/MT)
              </p>
              <p className="text-slate-600 mt-1 leading-relaxed">
                CBG ప్లాంట్ తయారు చేసే FOM/LFOM సేంద్రీయ ఎరువుపై కేంద్ర ప్రభుత్వం టన్నుకు ₹1,500 MDA
                ప్రోత్సాహకం ఇస్తుంది — అందుకే మీకు తక్కువ ధరకే నాణ్యమైన ఎరువు అందుతుంది.
              </p>
            </div>
            <div className="pt-3.5">
              <p className="font-bold text-slate-900 text-sm">
                02. Baler Machinery 50% Subsidy (SMAM / AP Agri)
              </p>
              <p className="text-slate-600 mt-1 leading-relaxed">
                రైతు సంఘాలు (FPOs) మరియు గ్రామీణ యువతకు బేలర్ &amp; రేక్ యంత్రాల కొనుగోలుపై 50% వరకు
                సబ్సిడీ అందుబాటులో ఉంది.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Certificate QR Modal */}
      {showCertModal && latestCert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zero-Burn Soil and Carbon Certificate"
          className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-emerald-600">
            <div className="text-center space-y-1">
              <p className="text-xs font-bold text-emerald-700">
                Swarna Andhra Vision @2047 · Verified Record
              </p>
              <h3 className="text-xl font-extrabold text-slate-900">
                Zero-Burn Soil &amp; Carbon Card
              </h3>
              <p className="text-xs font-mono text-slate-500">{latestCert.certHash}</p>
            </div>

            <div className="p-5 bg-[#FAFAF8] border border-stone-200 rounded-xl text-center space-y-3">
              <div>
                <p className="text-lg font-bold text-slate-900">{latestCert.farmerName}</p>
                <p className="text-xs text-slate-600">{latestCert.village}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 text-xs tabular-nums">
                <div className="bg-white border border-stone-200 p-3 rounded-lg">
                  <div className="text-slate-500">CO₂ Saved</div>
                  <div className="font-extrabold text-emerald-800 text-sm mt-0.5">
                    {latestCert.co2SavedKg.toLocaleString('en-IN')} kg
                  </div>
                </div>
                <div className="bg-white border border-stone-200 p-3 rounded-lg">
                  <div className="text-slate-500">PM2.5 Avoided</div>
                  <div className="font-extrabold text-emerald-800 text-sm mt-0.5">
                    {latestCert.pm25AvoidedKg} kg
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowCertModal(false)}
              className="w-full touch-btn rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm transition-colors"
            >
              Close Certificate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
