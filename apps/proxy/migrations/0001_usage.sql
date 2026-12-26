CREATE TABLE api_usage (
  request_id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  cached_tokens INTEGER NOT NULL,
  cache_write_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  -- Returned again if the phone repeats the request. Cleared after a day.
  response TEXT
);
CREATE INDEX api_usage_day ON api_usage (day);
