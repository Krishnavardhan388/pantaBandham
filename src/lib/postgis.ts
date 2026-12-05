/**
 * Production PostgreSQL + PostGIS Spatial Query Templates
 * Executed when USE_POSTGRES=true; mirrored mathematically in engines.ts for Demo Mode.
 */

export const POSTGIS_FIND_CLUSTER_SQL = `
SELECT
  pc.id,
  pc.cluster_code,
  pc.village_name,
  pc.current_tonnes,
  pc.target_tonnes,
  ST_Distance(
    pc.center_geom::geography,
    ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
  ) AS distance_meters
FROM pickup_clusters pc
WHERE pc.status IN ('FILLING', 'READY_FOR_PICKUP')
  AND ST_DWithin(
    pc.center_geom::geography,
    ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
    5000 -- 5 km radius
  )
  AND pc.scheduled_date BETWEEN ($3::date - INTERVAL '3 days') AND ($3::date + INTERVAL '3 days')
  AND pc.current_tonnes < pc.target_tonnes + 2.5
ORDER BY distance_meters ASC
LIMIT 1;
`;

export const POSTGIS_INSERT_FARM_SQL = `
INSERT INTO farm_listings (
  farmer_id, geom, crop_type, acreage, harvest_date,
  estimated_tonnes, moisture_grade, optimal_bale_date,
  rain_rush_alert, manure_barter_pct, cluster_id
)
VALUES (
  $1, ST_SetSRID(ST_MakePoint($2, $3), 4326), $4, $5, $6,
  $7, $8, $9, $10, $11, $12
)
RETURNING id;
`;
