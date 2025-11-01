-- Optional: Add foreign key to link results.problem_id to problems.id
-- Run this in Supabase SQL Editor if you want to enforce referential integrity.
-- The dashboard-data API now fetches results and problems separately, so this FK
-- is not required for the app to work, but it is recommended for data integrity.
--
-- If you get a conflict (e.g. constraint already exists), first check:
--   SELECT conname FROM pg_constraint WHERE conrelid = 'public.results'::regclass;

ALTER TABLE public.results
ADD CONSTRAINT results_problem_id_fkey 
FOREIGN KEY (problem_id) REFERENCES public.problems(id) ON DELETE CASCADE;
