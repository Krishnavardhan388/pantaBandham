export type Language = 'te' | 'en';
export type UserRole = 'FARMER' | 'DRIVER' | 'PLANT_MANAGER' | 'ADMIN';
export type CropType = 'Paddy Straw' | 'Coconut Husk' | 'Sugarcane Trash' | 'Cotton Stalk';
export type MoistureGrade = 'A' | 'B' | 'C';
export type DigesterPriority = 'HIGH' | 'MEDIUM' | 'NORMAL';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface User {
  id: string;
  name: string;
  nameTe: string;
  phone: string;
  role: UserRole;
  village: string;
  mandal: string;
  languagePref: Language;
  upiId: string;
}

export interface FarmListing {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerNameTe: string;
  village: string;
  geom: GeoPoint;
  cropType: CropType;
  acreage: number;
  harvestDate: string;
  estimatedTonnes: number;
  moistureGrade: MoistureGrade;
  moisturePct: number;
  optimalBaleDate: string;
  rainRushAlert: boolean;
  manureBarterPct: number;
  clusterId: string;
  balesCollected?: number;
  checkedIn?: boolean;
  status: 'CLUSTERED' | 'BALING' | 'PICKED_UP' | 'SETTLED';
}

export interface PickupCluster {
  id: string;
  clusterCode: string;
  villageName: string;
  mandal: string;
  centerGeom: GeoPoint;
  targetTonnes: number;
  currentTonnes: number;
  assignedDriverId: string;
  driverName: string;
  scheduledDate: string;
  backhaulFomTonnes: number;
  optimizedRouteCoords: [number, number][];
  status: 'FILLING' | 'READY_FOR_PICKUP' | 'EN_ROUTE' | 'DELIVERED';
  farmIds: string[];
}

export interface LotPassport {
  id: string;
  clusterId: string;
  clusterCode: string;
  villageName: string;
  harvestDate: string;
  qrCode: string;
  actualWeightKg: number;
  moisturePct: number;
  ashRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  stackTempC: number;
  digesterPriority: DigesterPriority;
  methaneEstNm3: number;
  fomDispatchedTonnes: number;
  mdaSubsidyInr: number;
  settledAt: string | null;
}

export interface TransactionRecord {
  id: string;
  lotId: string;
  farmerId: string;
  farmerName: string;
  upiId: string;
  grossAmount: number;
  balingCost: number;
  transportCost: number;
  dryBonus: number;
  greenCreditBonus: number;
  fomBarterValue: number;
  netUpiPayout: number;
  upiRefNo: string;
  status: 'PENDING' | 'SETTLED';
  createdAt: string;
}

export interface GreenCreditCert {
  id: string;
  farmerId: string;
  farmerName: string;
  village: string;
  lotId: string;
  acresUnburned: number;
  co2SavedKg: number;
  pm25AvoidedKg: number;
  greenPoints: number;
  certHash: string;
  issuedAt: string;
}

export interface SmsAlert {
  id: string;
  phone: string;
  recipient: string;
  timestamp: string;
  type: 'BOOKING' | 'BALER_ETA' | 'LORRY_ETA' | 'UPI_CREDIT';
  messageTe: string;
  messageEn: string;
}

export interface XRayTraceEvent {
  id: string;
  timestamp: string;
  action: string;
  pipeline: string[];
  engineLabel: string;
  sqlOrFormula?: string;
  payload: Record<string, unknown>;
  latencyMs: number;
}

export interface WeatherDay {
  date: string;
  label: string;
  rainProb: number;
  tempMax: number;
  humidity: number;
  isOptimal: boolean;
}

export interface PricingBreakdown {
  tonnes: number;
  baseRatePerTonne: number;
  grossStrawValue: number;
  dryStrawBonus: number;
  greenCreditBonus: number;
  soloBalerCost: number;
  sharedBalerFee: number;
  soloTransportCost: number;
  sharedTransportFee: number;
  backhaulDiscountInr: number;
  fomBarterValue: number;
  fomTonnesReceived: number;
  netCashPayout: number;
  totalFarmerBenefit: number;
}
