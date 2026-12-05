CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE user_role AS ENUM ('FARMER', 'DRIVER', 'PLANT_MANAGER', 'ADMIN');
CREATE TYPE digester_priority AS ENUM ('HIGH', 'MEDIUM', 'NORMAL');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(15) UNIQUE NOT NULL,
  role user_role NOT NULL DEFAULT 'FARMER',
  village VARCHAR(100) NOT NULL,
  mandal VARCHAR(100) NOT NULL,
  language_pref VARCHAR(10) NOT NULL DEFAULT 'te',
  upi_id VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE farm_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id UUID NOT NULL REFERENCES users(id),
  geom GEOMETRY(Point, 4326) NOT NULL,
  crop_type VARCHAR(60) NOT NULL,
  acreage NUMERIC(6,2) NOT NULL,
  harvest_date DATE NOT NULL,
  estimated_tonnes NUMERIC(6,2) NOT NULL,
  moisture_grade VARCHAR(10) NOT NULL DEFAULT 'A',
  optimal_bale_date DATE NOT NULL,
  rain_rush_alert BOOLEAN DEFAULT FALSE,
  manure_barter_pct INTEGER DEFAULT 0 CHECK (manure_barter_pct BETWEEN 0 AND 40),
  cluster_id UUID,
  status VARCHAR(30) DEFAULT 'CLUSTERED',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_farm_listings_geom ON farm_listings USING GIST (geom);
CREATE INDEX idx_farm_listings_harvest ON farm_listings (harvest_date);

CREATE TABLE pickup_clusters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cluster_code VARCHAR(40) UNIQUE NOT NULL,
  village_name VARCHAR(100) NOT NULL,
  center_geom GEOMETRY(Point, 4326) NOT NULL,
  target_tonnes NUMERIC(6,2) DEFAULT 10.00,
  current_tonnes NUMERIC(6,2) DEFAULT 0.00,
  assigned_driver_id UUID REFERENCES users(id),
  scheduled_date DATE NOT NULL,
  backhaul_fom_tonnes NUMERIC(6,2) DEFAULT 0.00,
  optimized_route_geojson JSONB,
  status VARCHAR(30) DEFAULT 'FILLING',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pickup_clusters_geom ON pickup_clusters USING GIST (center_geom);

CREATE TABLE lot_passports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cluster_id UUID NOT NULL REFERENCES pickup_clusters(id),
  qr_code VARCHAR(80) UNIQUE NOT NULL,
  actual_weight_kg INTEGER NOT NULL,
  moisture_pct NUMERIC(4,1) NOT NULL,
  ash_risk VARCHAR(20) NOT NULL DEFAULT 'LOW',
  stack_temp_c NUMERIC(4,1) NOT NULL DEFAULT 31.0,
  digester_priority digester_priority NOT NULL DEFAULT 'NORMAL',
  methane_est_nm3 INTEGER NOT NULL,
  settled_at TIMESTAMPTZ
);

CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lot_id UUID NOT NULL REFERENCES lot_passports(id),
  farmer_id UUID NOT NULL REFERENCES users(id),
  gross_amount NUMERIC(10,2) NOT NULL,
  baling_cost NUMERIC(10,2) NOT NULL,
  transport_cost NUMERIC(10,2) NOT NULL,
  dry_bonus NUMERIC(10,2) NOT NULL,
  green_credit_bonus NUMERIC(10,2) NOT NULL,
  fom_barter_value NUMERIC(10,2) NOT NULL,
  net_upi_payout NUMERIC(10,2) NOT NULL,
  upi_ref_no VARCHAR(80),
  status VARCHAR(30) DEFAULT 'SETTLED',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE green_credits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id UUID NOT NULL REFERENCES users(id),
  lot_id UUID NOT NULL REFERENCES lot_passports(id),
  acres_unburned NUMERIC(6,2) NOT NULL,
  co2_saved_kg NUMERIC(10,2) NOT NULL,
  cert_hash VARCHAR(120) UNIQUE NOT NULL,
  issued_at TIMESTAMPTZ DEFAULT NOW()
);
