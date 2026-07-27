-- review_submission: one user submission
CREATE TABLE IF NOT EXISTS review_submission (
  id TEXT PRIMARY KEY,
  client_session_id TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_label TEXT,
  language TEXT,
  github_url TEXT,
  github_repo_full_name TEXT,
  github_pr_number INTEGER,
  code_content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- review_run: one AI execution per submission (MVP: 1:1)
CREATE TABLE IF NOT EXISTS review_run (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES review_submission(id),
  status TEXT NOT NULL,
  model TEXT NOT NULL,
  error_message TEXT,
  ai_summary TEXT,
  started_at TEXT,
  completed_at TEXT
);

-- finding: normalized AI output row
CREATE TABLE IF NOT EXISTS finding (
  id TEXT PRIMARY KEY,
  review_run_id TEXT NOT NULL REFERENCES review_run(id),
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  line_start INTEGER,
  line_end INTEGER,
  suggestion_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_submission_session ON review_submission(client_session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_finding_run ON finding(review_run_id);
CREATE INDEX IF NOT EXISTS idx_finding_category ON finding(category);

CREATE TABLE IF NOT EXISTS pr_comment_post (
  id TEXT PRIMARY KEY,
  review_run_id TEXT NOT NULL REFERENCES review_run(id),
  github_repo_full_name TEXT NOT NULL,
  github_pr_number INTEGER NOT NULL,
  github_comment_id INTEGER,
  github_review_id INTEGER,
  status TEXT NOT NULL,
  error_message TEXT,
  posted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_pr_comment_post_run ON pr_comment_post(review_run_id);
