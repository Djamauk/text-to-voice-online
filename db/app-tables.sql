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
