-- Outgoing email via the configured send provider (optional). The Worker
-- also creates this table idempotently on first use, so this migration is
-- mainly for template/local use and schema documentation. The threading
-- column is named `refs` because REFERENCES is a SQL keyword.
CREATE TABLE IF NOT EXISTS sent_emails (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'resend',
  provider_id TEXT,
  from_addr TEXT NOT NULL,
  to_addrs TEXT NOT NULL DEFAULT '[]',
  subject TEXT NOT NULL DEFAULT '(No subject)',
  body_text TEXT NOT NULL DEFAULT '',
  in_reply_to TEXT,
  refs TEXT,
  token_id TEXT,
  token_name TEXT,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_sent_created ON sent_emails(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sent_token ON sent_emails(token_id, created_at DESC);
