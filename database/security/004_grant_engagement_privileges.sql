-- =============================================================================
-- Migration: 004_grant_engagement_privileges.sql
-- Purpose:   Grant carefully scoped privileges for banners + push engagement
-- Role:      lanka_offers_public_api
--
-- SELECT: consumer_banners, push_notifications, submit_offer_prompt_config
-- INSERT/UPDATE: device_tokens
-- INSERT: notification_reads
-- NEVER grant mutation on offers / scraper / audit tables.
-- =============================================================================

-- Banners (read-only public)
GRANT SELECT ON TABLE public.consumer_banners TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.consumer_banners FROM lanka_offers_public_api;

-- Submit-offer prompt config (read-only public)
GRANT SELECT ON TABLE public.submit_offer_prompt_config TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.submit_offer_prompt_config FROM lanka_offers_public_api;

-- Push notification campaigns (read-only public)
GRANT SELECT ON TABLE public.push_notifications TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.push_notifications FROM lanka_offers_public_api;

-- Anonymous FCM device registration (upsert by token)
GRANT SELECT, INSERT, UPDATE ON TABLE public.device_tokens TO lanka_offers_public_api;
REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.device_tokens FROM lanka_offers_public_api;

-- Read receipts (insert only; updates not required)
GRANT SELECT, INSERT ON TABLE public.notification_reads TO lanka_offers_public_api;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.notification_reads FROM lanka_offers_public_api;

-- Defense in depth: still no mutation on offers
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.offers FROM lanka_offers_public_api;
