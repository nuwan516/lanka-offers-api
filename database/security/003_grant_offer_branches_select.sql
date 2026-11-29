-- =============================================================================
-- Migration: 003_grant_offer_branches_select.sql
-- Purpose:   Grant read-only SELECT on rewrite nearby table offer_branches
-- Role:      lanka_offers_public_api (least privilege — SELECT only)
-- =============================================================================

GRANT SELECT ON TABLE public.offer_branches TO lanka_offers_public_api;

-- Defense in depth: never allow mutation via the public role
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.offer_branches FROM lanka_offers_public_api;
