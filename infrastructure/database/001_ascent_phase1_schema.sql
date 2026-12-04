-- Phase 1 / Phase 3 Ascent Commerce Extension Tables (PostgreSQL 15+)
-- Owned by Ascent custom modules; linked to Medusa product/variant/order IDs without modifying Medusa core tables.

CREATE TABLE IF NOT EXISTS ascent_garment_templates (
  id TEXT PRIMARY KEY,
  medusa_product_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  garment_type TEXT NOT NULL,
  printable_zones JSONB NOT NULL,
  glb_asset_key TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_templates_product
  ON ascent_garment_templates (medusa_product_id);

CREATE TABLE IF NOT EXISTS ascent_design_projects (
  id UUID PRIMARY KEY,
  customer_id TEXT,
  guest_token TEXT,
  medusa_product_id TEXT NOT NULL,
  medusa_variant_id TEXT NOT NULL,
  garment_template_id TEXT NOT NULL REFERENCES ascent_garment_templates (id),
  template_version INTEGER NOT NULL,
  layers JSONB NOT NULL DEFAULT '[]'::jsonb,
  preview_image_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_design_projects_customer
  ON ascent_design_projects (customer_id);
CREATE INDEX IF NOT EXISTS idx_ascent_design_projects_guest
  ON ascent_design_projects (guest_token);

CREATE TABLE IF NOT EXISTS ascent_exchange_rates (
  id BIGSERIAL PRIMARY KEY,
  base_currency TEXT NOT NULL DEFAULT 'USD',
  quote_currency TEXT NOT NULL DEFAULT 'IQD',
  iqd_per_usd INTEGER NOT NULL CHECK (iqd_per_usd > 0),
  iqd_rounding_step INTEGER NOT NULL DEFAULT 250 CHECK (iqd_rounding_step >= 1),
  updated_by_admin_id TEXT NOT NULL,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ascent_exchange_rates_active
  ON ascent_exchange_rates (is_active, created_at DESC);

CREATE TABLE IF NOT EXISTS ascent_order_design_snapshots (
  id UUID PRIMARY KEY,
  medusa_order_id TEXT NOT NULL,
  medusa_line_item_id TEXT NOT NULL,
  source_design_project_id UUID REFERENCES ascent_design_projects (id) ON DELETE SET NULL,
  garment_template_id TEXT NOT NULL,
  template_version INTEGER NOT NULL,
  variant_snapshot JSONB NOT NULL,
  layers_snapshot JSONB NOT NULL,
  pricing_snapshot JSONB NOT NULL,
  currency_code TEXT NOT NULL CHECK (currency_code IN ('USD', 'IQD')),
  exchange_rate_id BIGINT REFERENCES ascent_exchange_rates (id),
  exchange_rate_iqd_per_usd INTEGER NOT NULL,
  preview_image_key TEXT NOT NULL,
  production_file_key TEXT,
  production_status TEXT NOT NULL DEFAULT 'pending_render'
    CHECK (production_status IN ('pending_render', 'ready', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ascent_snapshot_order_line
  ON ascent_order_design_snapshots (medusa_order_id, medusa_line_item_id);

-- These tables are managed through the server-side Medusa connection. Keep
-- direct Supabase Data API roles from reading or changing customer designs
-- and order snapshots; no anon/authenticated policies are intentionally added.
ALTER TABLE ascent_garment_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_design_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE ascent_order_design_snapshots ENABLE ROW LEVEL SECURITY;
