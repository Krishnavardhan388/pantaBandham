import type {
  FarmListing,
  GreenCreditCert,
  LotPassport,
  PickupCluster,
  SmsAlert,
  TransactionRecord,
  User,
} from '../types/biogrid.ts';
import { KONASEEMA_CBG_PLANT, optimizeVrpRoute } from './engines.ts';

export interface BioGridDatabase {
  users: User[];
  farms: FarmListing[];
  clusters: PickupCluster[];
  lots: LotPassport[];
  transactions: TransactionRecord[];
  greenCredits: GreenCreditCert[];
  smsLog: SmsAlert[];
}

function createInitialSeed(): BioGridDatabase {
  const users: User[] = [
    {
      id: 'u-ramayya',
      name: 'K. Ramayya',
      nameTe: 'కె. రామయ్య',
      phone: '+91 98481 22410',
      role: 'FARMER',
      village: 'Amalapuram',
      mandal: 'Konaseema',
      languagePref: 'te',
      upiId: 'ramayya.ap@ybl',
    },
    {
      id: 'u-venkanna',
      name: 'P. Venkanna',
      nameTe: 'పి. వెంకన్న',
      phone: '+91 94401 33512',
      role: 'FARMER',
      village: 'Amalapuram',
      mandal: 'Konaseema',
      languagePref: 'te',
      upiId: 'venkanna.konaseema@oksbi',
    },
    {
      id: 'u-padma',
      name: 'M. Padma',
      nameTe: 'ఎం. పద్మ',
      phone: '+91 99890 11842',
      role: 'FARMER',
      village: 'Amalapuram',
      mandal: 'Konaseema',
      languagePref: 'te',
      upiId: 'padma.rythu@okaxis',
    },
    {
      id: 'u-subbarao',
      name: 'G. Subba Rao',
      nameTe: 'జి. సుబ్బారావు',
      phone: '+91 98662 44911',
      role: 'FARMER',
      village: 'Mummidivaram',
      mandal: 'Konaseema',
      languagePref: 'te',
      upiId: 'subbarao.ap@paytm',
    },
    {
      id: 'u-driver-raju',
      name: 'S. Raju (Baler & Lorry AP-05-TC-4821)',
      nameTe: 'ఎస్. రాజు (బేలర్ & లారీ)',
      phone: '+91 90001 77421',
      role: 'DRIVER',
      village: 'Amalapuram',
      mandal: 'Konaseema',
      languagePref: 'te',
      upiId: 'raju.driver@ybl',
    },
    {
      id: 'u-plant-mgr',
      name: 'Dr. Srinivas Rao (Konaseema BioEnergy CBG)',
      nameTe: 'డా. శ్రీనివాస్ రావు (కోనసీమ CBG ప్లాంట్)',
      phone: '+91 98490 88210',
      role: 'PLANT_MANAGER',
      village: 'Amalapuram',
      mandal: 'Konaseema',
      languagePref: 'en',
      upiId: 'konaseemacbg@icici',
    },
  ];

  const today = new Date();
  const plusDays = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d.toISOString().split('T')[0];
  };

  const farms: FarmListing[] = [
    {
      id: 'f-101',
      farmerId: 'u-venkanna',
      farmerName: 'P. Venkanna',
      farmerNameTe: 'పి. వెంకన్న',
      village: 'Amalapuram',
      geom: { lat: 16.5825, lng: 82.0085 },
      cropType: 'Paddy Straw',
      acreage: 2.5,
      harvestDate: plusDays(0),
      estimatedTonnes: 3.2,
      moistureGrade: 'A',
      moisturePct: 16.5,
      optimalBaleDate: plusDays(4),
      rainRushAlert: false,
      manureBarterPct: 25,
      clusterId: 'cl-aml-4',
      balesCollected: 128,
      checkedIn: false,
      status: 'CLUSTERED',
    },
    {
      id: 'f-102',
      farmerId: 'u-padma',
      farmerName: 'M. Padma',
      farmerNameTe: 'ఎం. పద్మ',
      village: 'Amalapuram',
      geom: { lat: 16.5712, lng: 81.9965 },
      cropType: 'Paddy Straw',
      acreage: 2.0,
      harvestDate: plusDays(1),
      estimatedTonnes: 2.6,
      moistureGrade: 'A',
      moisturePct: 17.2,
      optimalBaleDate: plusDays(4),
      rainRushAlert: false,
      manureBarterPct: 30,
      clusterId: 'cl-aml-4',
      balesCollected: 104,
      checkedIn: false,
      status: 'CLUSTERED',
    },
    {
      id: 'f-103',
      farmerId: 'u-subbarao',
      farmerName: 'G. Subba Rao',
      farmerNameTe: 'జి. సుబ్బారావు',
      village: 'Amalapuram',
      geom: { lat: 16.589, lng: 82.019 },
      cropType: 'Coconut Husk',
      acreage: 1.5,
      harvestDate: plusDays(0),
      estimatedTonnes: 1.7,
      moistureGrade: 'A',
      moisturePct: 15.8,
      optimalBaleDate: plusDays(4),
      rainRushAlert: false,
      manureBarterPct: 20,
      clusterId: 'cl-aml-4',
      balesCollected: 68,
      checkedIn: false,
      status: 'CLUSTERED',
    },
    {
      id: 'f-201',
      farmerId: 'u-subbarao',
      farmerName: 'D. Narayana',
      farmerNameTe: 'డి. నారాయణ',
      village: 'Ravulapalem',
      geom: { lat: 16.766, lng: 81.838 },
      cropType: 'Paddy Straw',
      acreage: 4.5,
      harvestDate: plusDays(-2),
      estimatedTonnes: 5.8,
      moistureGrade: 'B',
      moisturePct: 24.5,
      optimalBaleDate: plusDays(2),
      rainRushAlert: true,
      manureBarterPct: 25,
      clusterId: 'cl-rvp-2',
      balesCollected: 230,
      checkedIn: true,
      status: 'PICKED_UP',
    },
    {
      id: 'f-202',
      farmerId: 'u-padma',
      farmerName: 'S. Lakshmi',
      farmerNameTe: 'ఎస్. లక్ష్మి',
      village: 'Ravulapalem',
      geom: { lat: 16.759, lng: 81.849 },
      cropType: 'Paddy Straw',
      acreage: 4.0,
      harvestDate: plusDays(-2),
      estimatedTonnes: 5.1,
      moistureGrade: 'A',
      moisturePct: 17.0,
      optimalBaleDate: plusDays(2),
      rainRushAlert: false,
      manureBarterPct: 30,
      clusterId: 'cl-rvp-2',
      balesCollected: 204,
      checkedIn: true,
      status: 'PICKED_UP',
    },
  ];

  const amlStops = farms.filter((f) => f.clusterId === 'cl-aml-4').map((f) => f.geom);
  const rvpStops = farms.filter((f) => f.clusterId === 'cl-rvp-2').map((f) => f.geom);

  const clusters: PickupCluster[] = [
    {
      id: 'cl-aml-4',
      clusterCode: 'AML-CL-04',
      villageName: 'Amalapuram',
      mandal: 'Konaseema',
      centerGeom: { lat: 16.5775, lng: 82.0031 },
      targetTonnes: 10.0,
      currentTonnes: 7.5,
      assignedDriverId: 'u-driver-raju',
      driverName: 'S. Raju (AP-05-TC-4821)',
      scheduledDate: plusDays(4),
      backhaulFomTonnes: 2.1,
      optimizedRouteCoords: optimizeVrpRoute(KONASEEMA_CBG_PLANT, amlStops),
      status: 'FILLING',
      farmIds: ['f-101', 'f-102', 'f-103'],
    },
    {
      id: 'cl-rvp-2',
      clusterCode: 'RVP-CL-02',
      villageName: 'Ravulapalem',
      mandal: 'Konaseema',
      centerGeom: { lat: 16.762, lng: 81.843 },
      targetTonnes: 10.0,
      currentTonnes: 10.9,
      assignedDriverId: 'u-driver-raju',
      driverName: 'S. Raju (AP-05-TC-4821)',
      scheduledDate: plusDays(1),
      backhaulFomTonnes: 2.8,
      optimizedRouteCoords: optimizeVrpRoute(KONASEEMA_CBG_PLANT, rvpStops),
      status: 'READY_FOR_PICKUP',
      farmIds: ['f-201', 'f-202'],
    },
  ];

  const lots: LotPassport[] = [
    {
      id: 'lot-001',
      clusterId: 'cl-rvp-2',
      clusterCode: 'RVP-CL-02',
      villageName: 'Ravulapalem',
      harvestDate: plusDays(-2),
      qrCode: 'BGAP-LOT-RVP-9041',
      actualWeightKg: 10840,
      moisturePct: 24.8,
      ashRisk: 'LOW',
      stackTempC: 44.2,
      digesterPriority: 'HIGH',
      methaneEstNm3: 1998,
      fomDispatchedTonnes: 2.8,
      mdaSubsidyInr: 4200,
      settledAt: null,
    },
    {
      id: 'lot-002',
      clusterId: 'cl-aml-4',
      clusterCode: 'KKD-CL-09',
      villageName: 'Kakinada Rural',
      harvestDate: plusDays(-5),
      qrCode: 'BGAP-LOT-KKD-8812',
      actualWeightKg: 11420,
      moisturePct: 16.2,
      ashRisk: 'LOW',
      stackTempC: 30.5,
      digesterPriority: 'NORMAL',
      methaneEstNm3: 2345,
      fomDispatchedTonnes: 3.1,
      mdaSubsidyInr: 4650,
      settledAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'lot-003',
      clusterId: 'cl-aml-4',
      clusterCode: 'MUM-CL-07',
      villageName: 'Mummidivaram',
      harvestDate: plusDays(-3),
      qrCode: 'BGAP-LOT-MUM-7721',
      actualWeightKg: 9650,
      moisturePct: 20.8,
      ashRisk: 'MEDIUM',
      stackTempC: 38.4,
      digesterPriority: 'MEDIUM',
      methaneEstNm3: 1872,
      fomDispatchedTonnes: 2.4,
      mdaSubsidyInr: 3600,
      settledAt: null,
    },
  ];

  const transactions: TransactionRecord[] = [
    {
      id: 'tx-881',
      lotId: 'lot-002',
      farmerId: 'u-ramayya',
      farmerName: 'K. Ramayya',
      upiId: 'ramayya.ap@ybl',
      grossAmount: 6270,
      balingCost: 988,
      transportCost: 691,
      dryBonus: 570,
      greenCreditBonus: 360,
      fomBarterValue: 1380,
      netUpiPayout: 4141,
      upiRefNo: 'UPI43219804122',
      status: 'SETTLED',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  const greenCredits: GreenCreditCert[] = [
    {
      id: 'gc-101',
      farmerId: 'u-ramayya',
      farmerName: 'K. Ramayya',
      village: 'Amalapuram, Konaseema',
      lotId: 'lot-002',
      acresUnburned: 3.0,
      co2SavedKg: 5460,
      pm25AvoidedKg: 42.5,
      greenPoints: 380,
      certHash: 'AP2047-ZB-9F8A-441C-AMLP',
      issuedAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  const smsLog: SmsAlert[] = [
    {
      id: 'sms-init-1',
      phone: '+91 98481 22410',
      recipient: 'K. Ramayya',
      timestamp: '09:15 AM',
      type: 'UPI_CREDIT',
      messageTe:
        'పంట బంధం (BioGrid AP): ₹4,141 మీ UPI ఖాతాలో జమ అయింది! (Ref: UPI43219804122). + 0.77 టన్నుల FOM సేంద్రీయ ఎరువు మీ పొలానికి చేరింది. జీరో-బర్న్ రైతుగా ధన్యవాదాలు!',
      messageEn:
        'BioGrid AP: ₹4,141 credited to UPI (Ref: UPI43219804122) + 0.77T FOM Manure delivered. Thank you for Zero-Burn farming!',
    },
  ];

  return { users, farms, clusters, lots, transactions, greenCredits, smsLog };
}

const globalForBioGrid = globalThis as unknown as { __biogridDb?: BioGridDatabase };

export function getDb(): BioGridDatabase {
  if (!globalForBioGrid.__biogridDb) {
    globalForBioGrid.__biogridDb = createInitialSeed();
  }
  return globalForBioGrid.__biogridDb;
}
