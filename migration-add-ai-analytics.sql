-- AI Analytics Migration
-- Add AI-powered task analysis and suggestion tables

-- Add AI analytics table with enhanced weekly/monthly analysis
CREATE TABLE public.ai_task_analytics (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  analysis_period TEXT NOT NULL CHECK (analysis_period IN ('weekly', 'monthly')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  completion_patterns JSONB,
  carry_over_patterns JSONB, -- Track task abandonment and carry-over trends
  task_abandonment_patterns JSONB, -- Analyze what types of tasks get dropped
  struggling_areas JSONB,
  success_patterns JSONB,
  ai_recommendations JSONB,
  user_activity_days INTEGER NOT NULL, -- Track actual active days in period
  minimum_activity_met BOOLEAN DEFAULT FALSE, -- 7+ day threshold check
  ai_model_used TEXT DEFAULT 'gpt-5', -- Track which model generated analysis
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add AI suggestions table for real-time task enhancement
CREATE TABLE public.ai_suggestions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  original_task_content TEXT NOT NULL,
  suggested_content TEXT NOT NULL,
  suggestion_type VARCHAR(50) NOT NULL, -- 'structure', 'clarity', 'actionability', 'specificity'
  confidence_score FLOAT CHECK (confidence_score >= 0 AND confidence_score <= 1),
  shown_to_user BOOLEAN DEFAULT FALSE,
  user_accepted BOOLEAN DEFAULT NULL,
  ai_model_used TEXT DEFAULT 'gemini-2.5-flash-lite', -- Track model performance
  response_time_ms INTEGER, -- Monitor real-time performance
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_ai_analytics_user_period ON public.ai_task_analytics(user_id, analysis_period, period_start);
CREATE INDEX idx_ai_analytics_activity ON public.ai_task_analytics(minimum_activity_met, analysis_period);
CREATE INDEX idx_ai_suggestions_user ON public.ai_suggestions(user_id, created_at);
CREATE INDEX idx_ai_suggestions_performance ON public.ai_suggestions(ai_model_used, response_time_ms);

-- Row Level Security for AI tables
ALTER TABLE public.ai_task_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_suggestions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for AI analytics
CREATE POLICY "Users can view own AI analytics" ON public.ai_task_analytics
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can create AI analytics" ON public.ai_task_analytics
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "System can update AI analytics" ON public.ai_task_analytics
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS Policies for AI suggestions
CREATE POLICY "Users can view own AI suggestions" ON public.ai_suggestions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create AI suggestions" ON public.ai_suggestions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update AI suggestions" ON public.ai_suggestions
  FOR UPDATE USING (auth.uid() = user_id);

-- Update users table to include AI preferences
UPDATE public.users
SET settings = settings || '{
  "ai_insights_enabled": true,
  "ai_suggestions_enabled": true,
  "ai_analysis_frequency": "weekly"
}'::jsonb
WHERE settings IS NOT NULL;

-- For users with NULL settings, initialize with AI preferences
UPDATE public.users
SET settings = '{
  "task_completion_behavior": "stay_visible",
  "task_completion_visual": "change_color",
  "smart_suggestions_enabled": true,
  "task_overload_threshold": 15,
  "project_auto_archive_days": 7,
  "project_archive_completed": true,
  "ai_insights_enabled": true,
  "ai_suggestions_enabled": true,
  "ai_analysis_frequency": "weekly"
}'::jsonb
WHERE settings IS NULL;