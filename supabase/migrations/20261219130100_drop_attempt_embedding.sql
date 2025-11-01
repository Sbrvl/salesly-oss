-- Nothing reads attempts.embedding: progress memory compares scenarios, not answers, and an
-- embedding needs a job (D5). Dropping the column also drops the coach's update grant on it.
alter table public.attempts drop column embedding;
