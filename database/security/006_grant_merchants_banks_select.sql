-- Grant read access for public merchant/bank logo enrichment.
-- Role: lanka_offers_public_api (SELECT only)

GRANT SELECT ON TABLE public.merchants TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.merchants FROM lanka_offers_public_api;

GRANT SELECT ON TABLE public.merchant_aliases TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.merchant_aliases FROM lanka_offers_public_api;

GRANT SELECT ON TABLE public.banks TO lanka_offers_public_api;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.banks FROM lanka_offers_public_api;
