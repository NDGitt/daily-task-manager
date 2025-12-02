-- Fix Row-Level Security Policies for AI Analytics Tables
-- This fixes the "new row violates row-level security policy" error

-- Enable RLS on ai_task_analytics (if not already enabled)
ALTER TABLE public.ai_task_analytics ENABLE ROW LEVEL SECURITY;

-- Enable RLS on ai_suggestions (if not already enabled)
ALTER TABLE public.ai_suggestions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can insert their own analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "Users can view their own analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "Users can update their own analytics" ON public.ai_task_analytics;

DROP POLICY IF EXISTS "Users can insert their own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can view their own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can update their own suggestions" ON public.ai_suggestions;

-- Create INSERT policy for ai_task_analytics
CREATE POLICY "Users can insert their own analytics" ON public.ai_task_analytics
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Create SELECT policy for ai_task_analytics
CREATE POLICY "Users can view their own analytics" ON public.ai_task_analytics
    FOR SELECT
    USING (auth.uid() = user_id);

-- Create UPDATE policy for ai_task_analytics (in case needed)
CREATE POLICY "Users can update their own analytics" ON public.ai_task_analytics
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Create INSERT policy for ai_suggestions
CREATE POLICY "Users can insert their own suggestions" ON public.ai_suggestions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Create SELECT policy for ai_suggestions
CREATE POLICY "Users can view their own suggestions" ON public.ai_suggestions
    FOR SELECT
    USING (auth.uid() = user_id);

-- Create UPDATE policy for ai_suggestions (for marking accepted/rejected)
CREATE POLICY "Users can update their own suggestions" ON public.ai_suggestions
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Verify policies are created
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename IN ('ai_task_analytics', 'ai_suggestions')
ORDER BY tablename, policyname;