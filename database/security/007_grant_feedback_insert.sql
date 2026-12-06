-- Grant anonymous feedback submissions for the vote / feedback drawer.
GRANT INSERT ON TABLE public.consumer_feedback_responses TO lanka_offers_public_api;
REVOKE SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.consumer_feedback_responses FROM lanka_offers_public_api;
