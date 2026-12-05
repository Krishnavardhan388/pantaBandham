import type { SmsAlert } from '../types/biogrid.ts';

export function buildBookingSms(
  farmerName: string,
  phone: string,
  clusterCode: string,
  baleDate: string,
  estNetInr: number
): SmsAlert {
  return {
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phone,
    recipient: farmerName,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    type: 'BOOKING',
    messageTe: `పంట బంధం (BioGrid AP): నమస్కారం ${farmerName}! మీ బుకింగ్ ఖరారైంది. క్లస్టర్: ${clusterCode}. బేలర్ తేదీ: ${baleDate}. అంచనా నికర ఆదాయం: ₹${estNetInr.toLocaleString('en-IN')}. సహాయానికి 1800-425-2047 కు మిస్డ్ కాల్ ఇవ్వండి.`,
    messageEn: `BioGrid AP: Confirmed for ${farmerName}! Cluster ${clusterCode}. Baler arrival: ${baleDate}. Est. Net Cash: ₹${estNetInr.toLocaleString('en-IN')}. Missed call 1800-425-2047 for help.`,
  };
}

export function buildDriverArrivalSms(
  farmerName: string,
  phone: string,
  driverName: string,
  bales: number,
  qrCode: string
): SmsAlert {
  return {
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phone,
    recipient: farmerName,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    type: 'LORRY_ETA',
    messageTe: `పంట బంధం: డ్రైవర్ ${driverName} మీ పొలం వద్ద ${bales} బేల్స్ లోడ్ చేశారు. QR లాట్ కోడ్: ${qrCode}. CBG ప్లాంట్‌లో తూకం వేసిన వెంటనే UPI డబ్బు జమ అవుతుంది.`,
    messageEn: `BioGrid AP: Driver ${driverName} loaded ${bales} bales at your farm. QR Lot: ${qrCode}. Instant UPI payout will trigger upon CBG plant weighbridge check.`,
  };
}

export function buildUpiCreditSms(
  farmerName: string,
  phone: string,
  netCash: number,
  fomTonnes: number,
  upiRef: string
): SmsAlert {
  return {
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phone,
    recipient: farmerName,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    type: 'UPI_CREDIT',
    messageTe: `₹${netCash.toLocaleString('en-IN')} మీ UPI ఖాతాలో జమ అయింది! (Ref: ${upiRef}). ${fomTonnes > 0 ? `+ ${fomTonnes.toFixed(2)} టన్నుల FOM సేంద్రీయ ఎరువు క్రెడిట్. ` : ''}గడ్డి కాల్చకుండా ఆంధ్రప్రదేశ్‌ను కాపాడినందుకు ధన్యవాదాలు!`,
    messageEn: `₹${netCash.toLocaleString('en-IN')} credited to your UPI! (Ref: ${upiRef}). ${fomTonnes > 0 ? `+ ${fomTonnes.toFixed(2)}T FOM Organic Manure delivered. ` : ''}Thank you for Zero-Burn farming!`,
  };
}
