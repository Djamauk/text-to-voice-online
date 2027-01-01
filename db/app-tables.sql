CREATE TABLE IF NOT EXISTS subscriptions (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  plan text NOT NULL,
  daily_quota integer NOT NULL,
  stripe_customer_id text,
  expires_at timestamptz
);
CREATE TABLE IF NOT EXISTS usage (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  usage_date date NOT NULL,
  generation_count integer NOT NULL DEFAULT 0,
  characters_used integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, usage_date)
);
CREATE TABLE IF NOT EXISTS history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  text_snippet text NOT NULL,
  full_text text NOT NULL,
  voice text NOT NULL,
  speed numeric NOT NULL,
  language text NOT NULL,
  audio bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS history_user_created ON history (user_id, created_at DESC);
-- One free trial per mailbox. No link to "user", so the record outlives the account.
CREATE TABLE IF NOT EXISTS trial_emails (
  email_key text PRIMARY KEY,
  user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- name+tag@ addresses, and dots in Gmail names, all reach the same mailbox.
CREATE OR REPLACE FUNCTION email_key(address text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN host IN ('gmail.com', 'googlemail.com') THEN replace(name, '.', '') || '@gmail.com' ELSE name || '@' || host END
  FROM (SELECT split_part(split_part(lower(trim(address)), '@', 1), '+', 1) AS name,
               split_part(lower(trim(address)), '@', 2) AS host) AS parts
$$;
INSERT INTO trial_emails (email_key, user_id)
  SELECT email_key(email), id FROM "user" ORDER BY "createdAt" ON CONFLICT (email_key) DO NOTHING;
