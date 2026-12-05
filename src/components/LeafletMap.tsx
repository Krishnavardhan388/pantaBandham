import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { FarmListing, PickupCluster } from '../types/biogrid.ts';
import { KONASEEMA_CBG_PLANT } from '../lib/engines.ts';

interface Props {
  farms: FarmListing[];
  cluster?: PickupCluster;
  height?: string;
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function LeafletMap({ farms, cluster, height = '300px' }: Props) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    if (instanceRef.current) {
      instanceRef.current.remove();
      instanceRef.current = null;
    }

    const center: [number, number] = cluster
      ? [cluster.centerGeom.lat, cluster.centerGeom.lng]
      : [16.585, 82.01];

    const map = L.map(mapRef.current, {
      center,
      zoom: 12,
      scrollWheelZoom: false,
    });
    instanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    if (cluster) {
      L.circle([cluster.centerGeom.lat, cluster.centerGeom.lng], {
        radius: 5000,
        color: '#047857',
        fillColor: '#10B981',
        fillOpacity: 0.1,
        weight: 2,
        dashArray: '6, 6',
      })
        .addTo(map)
        .bindPopup(
          `<b>${escapeHtml(cluster.clusterCode)}</b><br/>5 km Village Pool (${cluster.currentTonnes}T / ${cluster.targetTonnes}T)`
        );
    }

    const plantIcon = L.divIcon({
      className: '',
      html: `<div style="background:#047857;color:#fff;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25)">CBG Plant</div>`,
    });
    L.marker([KONASEEMA_CBG_PLANT.lat, KONASEEMA_CBG_PLANT.lng], { icon: plantIcon })
      .addTo(map)
      .bindPopup('<b>Konaseema BioEnergy CBG Plant</b><br/>FOM Backhaul Dispatch Hub');

    farms.forEach((f, idx) => {
      const farmIcon = L.divIcon({
        className: '',
        html: `<div style="background:${
          f.rainRushAlert ? '#DC2626' : '#D97706'
        };color:#fff;width:28px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25)">${
          idx + 1
        }</div>`,
      });

      L.marker([f.geom.lat, f.geom.lng], { icon: farmIcon })
        .addTo(map)
        .bindPopup(
          `<b>${escapeHtml(f.farmerName)} (${escapeHtml(f.farmerNameTe)})</b><br/>${escapeHtml(
            f.cropType
          )} · ${f.acreage} Acres (~${f.estimatedTonnes}T)<br/>Grade ${escapeHtml(
            f.moistureGrade
          )} · FOM Barter: ${f.manureBarterPct}%`
        );
    });

    if (cluster && cluster.optimizedRouteCoords.length > 1) {
      L.polyline(cluster.optimizedRouteCoords, {
        color: '#D97706',
        weight: 3.5,
        opacity: 0.9,
      }).addTo(map);
    }

    return () => {
      map.remove();
      instanceRef.current = null;
    };
  }, [farms, cluster]);

  return (
    <div
      ref={mapRef}
      style={{ height }}
      className="w-full rounded-xl overflow-hidden border border-stone-200 z-0 bg-stone-100"
    />
  );
}
