-- Add linkedin_url and public_email columns to users table
-- Run this in Supabase SQL Editor
-- User provides exactly one during onboarding (either LinkedIn profile URL or public email)

ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS linkedin_url TEXT,
ADD COLUMN IF NOT EXISTS public_email TEXT;
