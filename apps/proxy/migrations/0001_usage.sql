-- One row for each paid attempt.
CREATE TABLE api_usage (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL,
  day TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  cached_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  -- The highest possible cost until the call is finished, then the real one.
  cost_usd REAL NOT NULL,
  -- Returned again if the phone repeats the request. Cleared after a day.
  response TEXT
);
CREATE INDEX api_usage_day ON api_usage (day);
CREATE INDEX api_usage_request ON api_usage (request_key);
