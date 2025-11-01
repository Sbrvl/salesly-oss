-- Add average_grade column to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS average_grade FLOAT DEFAULT 0;

-- Create or replace function to update user statistics
CREATE OR REPLACE FUNCTION update_user_statistics()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.users
  SET 
    total_points = (
      SELECT COALESCE(SUM(score), 0)
      FROM public.results
      WHERE user_id = NEW.user_id
    ),
    average_grade = (
      SELECT COALESCE(AVG(score), 0)
      FROM public.results
      WHERE user_id = NEW.user_id
    )
  WHERE id = NEW.user_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_total_points_trigger ON public.results;

-- Create trigger to update user statistics when a result is inserted
CREATE TRIGGER update_total_points_trigger
AFTER INSERT ON public.results
FOR EACH ROW
EXECUTE FUNCTION update_user_statistics();

-- Note: If your results table uses a different column name for user_id (e.g., user_id, auth0_id, etc.),
-- you may need to adjust the references above accordingly.
-- Also, if the score column has a different name, update it in the function above.
