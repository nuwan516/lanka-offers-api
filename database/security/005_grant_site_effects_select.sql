-- =============================================================================
-- Migration: 005_grant_site_effects_select.sql
-- Purpose:   Grant public API role SELECT on site_effects_config (read-only)
-- Role:      lanka_offers_public_api
-- =============================================================================

GRANT SELECT ON TABLE public.site_effects_config TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.site_effects_config FROM lanka_offers_public_api;
