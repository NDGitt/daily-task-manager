-- Fix RLS Policies - Version 2
-- The WITH CHECK conditions need to be properly set

-- Drop all existing policies first
DROP POLICY IF EXISTS "Users can insert their own analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "Users can view their own analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "Users can update their own analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "System can create AI analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "System can update AI analytics" ON public.ai_task_analytics;
DROP POLICY IF EXISTS "Users can view own AI analytics" ON public.ai_task_analytics;

DROP POLICY IF EXISTS "Users can insert their own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can view their own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can update their own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can create AI suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can update AI suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Users can view own AI suggestions" ON public.ai_suggestions;

-- Create proper INSERT policy for ai_task_analytics with explicit WITH CHECK
CREATE POLICY "ai_task_analytics_insert_policy" ON public.ai_task_analytics
    FOR INSERT
    TO public
    WITH CHECK (auth.uid() = user_id);

-- Create SELECT policy for ai_task_analytics
CREATE POLICY "ai_task_analytics_select_policy" ON public.ai_task_analytics
    FOR SELECT
    TO public
    USING (auth.uid() = user_id);

-- Create UPDATE policy for ai_task_analytics
CREATE POLICY "ai_task_analytics_update_policy" ON public.ai_task_analytics
    FOR UPDATE
    TO public
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Create INSERT policy for ai_suggestions with explicit WITH CHECK
CREATE POLICY "ai_suggestions_insert_policy" ON public.ai_suggestions
    FOR INSERT
    TO public
    WITH CHECK (auth.uid() = user_id);

-- Create SELECT policy for ai_suggestions
CREATE POLICY "ai_suggestions_select_policy" ON public.ai_suggestions
    FOR SELECT
    TO public
    USING (auth.uid() = user_id);

-- Create UPDATE policy for ai_suggestions
CREATE POLICY "ai_suggestions_update_policy" ON public.ai_suggestions
    FOR UPDATE
    TO public
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Verify the policies are created correctly
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename IN ('ai_task_analytics', 'ai_suggestions')
ORDER BY tablename, policyname;