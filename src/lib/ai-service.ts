// AI Service for task analysis and suggestions
import { Task, TaskAnalytics, TaskSuggestion, AITaskAnalytics, AISuggestion } from '@/types';
import { supabase, createServerClient } from './supabase';
import { createClient } from '@supabase/supabase-js';
import { AILogger } from './ai-logger';

export class AIService {
  private static readonly OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  private static readonly GOOGLE_API_KEY = process.env.GOOGLE_AI_API_KEY;

  // Rate limiting cache to prevent duplicate calls
  private static readonly pendingAnalysis = new Map<string, Promise<TaskAnalytics>>();

  // Create authenticated Supabase client for database operations
  private static createAuthenticatedClient(accessToken: string) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    return createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    });
  }

  // Deep pattern analysis using GPT-5 (weekly/monthly)
  static async analyzeUserPatterns(
    userId: string,
    period: 'weekly' | 'monthly' = 'weekly',
    accessToken?: string
  ): Promise<TaskAnalytics> {
    // Check if API key is configured
    if (!this.OPENAI_API_KEY || this.OPENAI_API_KEY === 'your_openai_api_key_here') {
      throw new Error('OpenAI API key not configured. Please add your API key to .env.local');
    }

    // Use cache key to prevent duplicate simultaneous requests
    const cacheKey = `${userId}-${period}`;

    // If analysis is already in progress, return the existing promise
    if (this.pendingAnalysis.has(cacheKey)) {
      console.log(`Returning cached analysis request for user ${userId}, period ${period}`);
      return this.pendingAnalysis.get(cacheKey)!;
    }

    // Create new analysis promise
    const analysisPromise = this.performAnalysis(userId, period, accessToken);

    // Cache the promise
    this.pendingAnalysis.set(cacheKey, analysisPromise);

    try {
      const result = await analysisPromise;
      return result;
    } finally {
      // Remove from cache when done (success or failure)
      this.pendingAnalysis.delete(cacheKey);
    }
  }

  // Check if recent analytics exist for caching (within last 24 hours)
  static async hasRecentAnalytics(userId: string, period: 'weekly' | 'monthly'): Promise<boolean> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const { data, error } = await supabase
      .from('ai_task_analytics')
      .select('id')
      .eq('user_id', userId)
      .eq('analysis_period', period)
      .eq('minimum_activity_met', true)
      .gte('created_at', twentyFourHoursAgo.toISOString())
      .limit(1);

    if (error) {
      console.error('Error checking recent analytics:', error);
      return false;
    }

    return data && data.length > 0;
  }

  private static async performAnalysis(userId: string, period: 'weekly' | 'monthly', accessToken?: string): Promise<TaskAnalytics> {
    // Log analysis start
    const activityDays = await this.getUserActivityDays(userId, period);
    AILogger.logAnalysisStart(userId, period, activityDays);

    console.log(`🔍 AI Debug: Logging all OpenAI interactions to: ${AILogger.getLogPath()}`);

    // Check if user has minimum activity (7+ days)
    if (activityDays < 7) {
      throw new Error('Insufficient user activity for meaningful analysis');
    }

    const timeframeDays = period === 'weekly' ? 7 : 30;
    const userTasks = await this.getUserTaskHistory(userId, timeframeDays);
    const completionData = await this.getTaskSummariesByPeriod(userId, period);
    const carryOverData = await this.getCarryOverPatterns(userId, timeframeDays);

    // Log the data being sent to OpenAI
    AILogger.logTaskData(userTasks, completionData, carryOverData);

    const prompt = this.buildAdvancedAnalysisPrompt(userTasks, completionData, carryOverData, period);

    // Log the complete prompt
    AILogger.logPrompt(prompt);

    try {
      const response = await this.makeOpenAIRequestWithRetry('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-5-mini', // Using GPT-5-mini for cost efficiency
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2, // Lower temperature for more consistent analysis
          max_tokens: 2000, // More tokens for comprehensive analysis
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API error (${response.status}): ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      const rawContent = data.choices[0].message.content;

      // Log the raw response from OpenAI with token usage
      AILogger.logRawResponse(rawContent, 'gpt-5-mini', data.usage);
      // Log token usage for cost tracking
      if (data.usage) {
        AILogger.logTokenUsage('gpt-5-mini', data.usage, userId);
      }

      // Extract JSON from response, handling markdown code blocks
      let content = rawContent;

      // Remove markdown code block wrapper if present
      if (content.includes('```json')) {
        content = content.replace(/```json\s*/, '').replace(/```\s*$/, '');
      } else if (content.includes('```')) {
        content = content.replace(/```\s*/, '').replace(/```\s*$/, '');
      }

      let analytics;
      try {
        analytics = JSON.parse(content.trim());
        // Log successful parsing
        AILogger.logParsedAnalytics(analytics);
      } catch (parseError) {
        // Log parsing error with details
        AILogger.logParsingError(parseError instanceof Error ? parseError.message : 'Unknown parsing error', content);
        throw parseError;
      }

      // Store analytics in database
      try {
        await this.storeAnalytics(userId, analytics, period, activityDays, accessToken);
        AILogger.logDatabaseResult(true);
      } catch (dbError) {
        AILogger.logDatabaseResult(false, dbError instanceof Error ? dbError.message : 'Unknown database error');
        throw dbError;
      }

      AILogger.logAnalysisComplete(userId, true);
      return analytics;
    } catch (error) {
      console.error('Error in GPT-4o analysis:', error);
      AILogger.logAnalysisComplete(userId, false);
      throw error;
    }
  }

  // Real-time task enhancement using Gemini 2.5 Flash Lite
  static async suggestTaskImprovement(
    taskContent: string,
    userId: string,
    userPatterns?: TaskAnalytics,
    accessToken?: string
  ): Promise<TaskSuggestion> {
    console.log('🤖 AI Debug: suggestTaskImprovement called');
    console.log('🤖 AI Debug: taskContent:', taskContent);
    console.log('🤖 AI Debug: userId:', userId);
    console.log('🤖 AI Debug: userPatterns present:', !!userPatterns);

    // Log suggestion request
    AILogger.logSuggestionRequest(userId, taskContent);

    // Check if API key is configured
    console.log('🔑 AI Debug: Checking Google AI API key...');
    if (!this.GOOGLE_API_KEY || this.GOOGLE_API_KEY === 'your_google_ai_api_key_here') {
      console.log('❌ AI Debug: Google AI API key not configured');
      throw new Error('Google AI API key not configured. Please add your API key to .env.local');
    }
    console.log('✅ AI Debug: Google AI API key configured, length:', this.GOOGLE_API_KEY.length);

    const startTime = Date.now();
    const prompt = this.buildSuggestionPrompt(taskContent, userPatterns);

    console.log('📝 AI Debug: Generated prompt:', prompt);

    // Log the suggestion prompt
    AILogger.logPrompt(prompt);

    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${this.GOOGLE_API_KEY}`;
      const requestBody = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 300,
          topP: 0.8,
          topK: 40,
        },
      };

      console.log('🌐 AI Debug: Making Google AI API request');
      console.log('🌐 AI Debug: URL:', apiUrl.substring(0, 100) + '...');
      console.log('🌐 AI Debug: Request body:', requestBody);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      console.log('📥 AI Debug: Google AI API response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.log('❌ AI Debug: Google AI API error response:', errorText);
        throw new Error(`Google AI API error: ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      console.log('📦 AI Debug: Google AI API response data:', data);

      const responseTime = Date.now() - startTime;
      console.log('⏱️ AI Debug: Response time:', responseTime, 'ms');

      if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
        console.log('❌ AI Debug: Invalid response structure from Google AI');
        throw new Error('Invalid response structure from Google AI');
      }

      const rawContent = data.candidates[0].content.parts[0].text;
      console.log('📄 AI Debug: Raw content from Google AI:', rawContent);

      // Log the raw response from Gemini with token usage if available
      const usage = data.usageMetadata || null;
      AILogger.logRawResponse(rawContent, 'gemini-2.5-flash-lite', usage);
      // Log token usage for cost tracking
      if (usage) {
        AILogger.logTokenUsage('gemini-2.5-flash-lite', usage, userId);
      }

      // Extract JSON from response, handling markdown code blocks
      let content = rawContent;
      console.log('🔄 AI Debug: Processing raw content for JSON extraction');

      // Remove markdown code block wrapper if present
      if (content.includes('```json')) {
        console.log('🔄 AI Debug: Removing ```json wrapper');
        content = content.replace(/```json\s*/, '').replace(/```\s*$/, '');
      } else if (content.includes('```')) {
        console.log('🔄 AI Debug: Removing ``` wrapper');
        content = content.replace(/```\s*/, '').replace(/```\s*$/, '');
      }

      console.log('🔄 AI Debug: Content after cleanup:', content);

      let suggestion;
      try {
        console.log('🔄 AI Debug: Attempting JSON parse...');
        suggestion = JSON.parse(content.trim());
        console.log('✅ AI Debug: JSON parse successful:', suggestion);
        // Log successful parsing
        AILogger.logParsedAnalytics(suggestion);
      } catch (parseError) {
        console.log('❌ AI Debug: JSON parse failed:', parseError);
        console.log('❌ AI Debug: Content that failed to parse:', content);
        // Log parsing error with details
        AILogger.logParsingError(parseError instanceof Error ? parseError.message : 'Unknown parsing error', content);
        throw parseError;
      }

      // Store suggestion performance metrics
      console.log('💾 AI Debug: Storing suggestion in database...');
      try {
        await this.storeSuggestion(userId, taskContent, suggestion, responseTime, accessToken);
        console.log('✅ AI Debug: Suggestion stored successfully');
      } catch (storeError) {
        console.log('⚠️ AI Debug: Failed to store suggestion, but continuing:', storeError);
        // Don't throw here - we still want to return the suggestion even if storage fails
      }

      console.log('🎉 AI Debug: Returning suggestion:', suggestion);
      return suggestion;
    } catch (error) {
      console.error('❌ AI Debug: Error in Gemini suggestion:', error);
      throw error;
    }
  }

  // Enhanced analysis prompt for GPT-5 with carry-over focus
  private static buildAdvancedAnalysisPrompt(
    tasks: Task[],
    completionData: any[],
    carryOverData: any[],
    period: 'weekly' | 'monthly'
  ): string {
    return `
    Perform deep ${period} task completion analysis for productivity optimization.

    Task History (${period === 'weekly' ? 'last 7 days' : 'last 30 days'}):
    ${JSON.stringify(tasks, null, 2)}

    ${period.charAt(0).toUpperCase() + period.slice(1)} Completion Summary:
    ${JSON.stringify(completionData, null, 2)}

    Carry-over & Abandonment Patterns:
    ${JSON.stringify(carryOverData, null, 2)}

    Analyze and return comprehensive JSON with:
    1. completionPatterns: ${period} productivity rhythms, optimal work times
    2. carryOverPatterns: task abandonment trends, carry-over reasons
    3. taskAbandonmentPatterns: what gets dropped and why
    4. strugglingAreas: specific task types/categories with low completion
    5. successPatterns: characteristics of completed vs abandoned tasks
    6. aiRecommendations: personalized, actionable productivity improvements

    Focus on ${period} patterns, carry-over insights, and task completion optimization.

    IMPORTANT: Return ONLY valid JSON without any markdown formatting, code blocks, or explanatory text.
    `;
  }

  private static buildSuggestionPrompt(taskContent: string, userPatterns?: TaskAnalytics): string {
    return `
    Improve this task to make it more likely to be completed:

    Original task: "${taskContent}"

    ${userPatterns ? `User's success patterns: ${JSON.stringify(userPatterns.successPatterns)}` : ''}

    Provide a JSON response with:
    - suggestedContent: improved version of the task
    - improvements: list of specific improvements made
    - confidence: score 0-1 for how much better the suggestion is
    - suggestionType: primary type of improvement

    Make tasks more specific, actionable, and time-bound when possible.

    IMPORTANT: Return ONLY valid JSON without any markdown formatting, code blocks, or explanatory text.
    `;
  }

  // Rate limiting utility with exponential backoff
  private static async makeOpenAIRequestWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(url, options);

        // If rate limited, wait with exponential backoff
        if (response.status === 429) {
          const retryAfter = response.headers.get('retry-after');
          const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : Math.pow(2, attempt) * 1000;

          console.log(`Rate limited, attempt ${attempt}/${maxRetries}. Waiting ${waitTime}ms before retry.`);
          AILogger.logRateLimit(attempt, waitTime);

          if (attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, waitTime));
            continue;
          }
        }

        return response;
      } catch (error) {
        console.error(`OpenAI API attempt ${attempt}/${maxRetries} failed:`, error);

        if (attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000;
          console.log(`Waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        } else {
          throw error;
        }
      }
    }

    throw new Error('All retry attempts failed');
  }

  // Helper methods for enhanced analysis
  private static async getUserActivityDays(userId: string, period: 'weekly' | 'monthly'): Promise<number> {
    // For activity check, look at ALL historical data to see if user has 7+ days total
    // This allows users with historical data to use AI insights even if not active recently
    const { data, error } = await supabase
      .from('tasks')
      .select('date_created')
      .eq('user_id', userId);

    if (error) {
      console.error('Error fetching user activity:', error);
      return 0;
    }

    // Count unique dates with activity across all time
    const uniqueDates = new Set(data?.map(task => task.date_created));
    const totalActivityDays = uniqueDates.size;

    console.log(`User ${userId} has ${totalActivityDays} total activity days across all time`);
    return totalActivityDays;
  }

  private static async getUserTaskHistory(userId: string, days: number): Promise<Task[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from('tasks')
      .select('content, completed, carry_over_count, date_created')
      .eq('user_id', userId)
      .gte('date_created', startDate.toISOString().split('T')[0])
      .order('date_created', { ascending: false });

    if (error) {
      console.error('Error fetching task history:', error);
      return [];
    }

    return data || [];
  }

  private static async getTaskSummariesByPeriod(userId: string, period: 'weekly' | 'monthly'): Promise<any[]> {
    const days = period === 'weekly' ? 7 : 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from('tasks')
      .select('date_created, completed, carry_over_count, content')
      .eq('user_id', userId)
      .gte('date_created', startDate.toISOString().split('T')[0]);

    if (error) {
      console.error('Error fetching task summaries:', error);
      return [];
    }

    return data || [];
  }

  private static async getCarryOverPatterns(userId: string, days: number): Promise<any[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from('tasks')
      .select('content, completed, carry_over_count, date_created')
      .eq('user_id', userId)
      .gt('carry_over_count', 0)
      .gte('date_created', startDate.toISOString().split('T')[0]);

    if (error) {
      console.error('Error fetching carry-over patterns:', error);
      return [];
    }

    return data || [];
  }

  private static async storeAnalytics(
    userId: string,
    analytics: TaskAnalytics,
    period: 'weekly' | 'monthly',
    activityDays: number,
    accessToken?: string
  ): Promise<void> {
    const now = new Date();
    const periodStart = new Date(now.getTime() - (period === 'weekly' ? 7 : 30) * 24 * 60 * 60 * 1000);

    // Use authenticated client if access token is provided, otherwise fall back to server client
    const client = accessToken ? this.createAuthenticatedClient(accessToken) : supabase;

    const { error } = await client
      .from('ai_task_analytics')
      .insert({
        user_id: userId,
        analysis_period: period,
        period_start: periodStart.toISOString().split('T')[0],
        period_end: now.toISOString().split('T')[0],
        completion_patterns: analytics.completionPatterns,
        carry_over_patterns: analytics.carryOverPatterns,
        task_abandonment_patterns: analytics.taskAbandonmentPatterns,
        struggling_areas: analytics.strugglingAreas,
        success_patterns: analytics.successPatterns,
        ai_recommendations: analytics.aiRecommendations,
        user_activity_days: activityDays,
        minimum_activity_met: activityDays >= 7,
        ai_model_used: 'gpt-5-mini'
      });

    if (error) {
      console.error('Error storing analytics:', error);
      throw error;
    }
  }

  private static async storeSuggestion(
    userId: string,
    originalContent: string,
    suggestion: TaskSuggestion,
    responseTime: number,
    accessToken?: string
  ): Promise<void> {
    // Use authenticated client if access token is provided, otherwise fall back to server client
    const client = accessToken ? this.createAuthenticatedClient(accessToken) : supabase;

    const { error } = await client
      .from('ai_suggestions')
      .insert({
        user_id: userId,
        original_task_content: originalContent,
        suggested_content: suggestion.suggestedContent,
        suggestion_type: suggestion.suggestionType,
        confidence_score: suggestion.confidence,
        shown_to_user: false, // Will be updated when shown to user
        ai_model_used: 'gemini-2.5-flash-lite',
        response_time_ms: responseTime
      });

    if (error) {
      console.error('Error storing suggestion:', error);
      throw error;
    }
  }

  // Get latest analytics for a user
  static async getLatestAnalytics(userId: string): Promise<TaskAnalytics | null> {
    const { data, error } = await supabase
      .from('ai_task_analytics')
      .select('*')
      .eq('user_id', userId)
      .eq('minimum_activity_met', true)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      console.error('Error fetching latest analytics:', error);
      return null;
    }

    if (!data || data.length === 0) {
      return null;
    }

    const record = data[0];
    return {
      completionPatterns: record.completion_patterns,
      carryOverPatterns: record.carry_over_patterns,
      taskAbandonmentPatterns: record.task_abandonment_patterns,
      strugglingAreas: record.struggling_areas,
      successPatterns: record.success_patterns,
      overallCompletionRate: record.completion_patterns?.overallCompletionRate || 0,
      aiRecommendations: record.ai_recommendations || []
    };
  }

  // Get latest analytics for a specific period
  static async getLatestAnalyticsByPeriod(userId: string, period: 'weekly' | 'monthly'): Promise<(TaskAnalytics & { generatedAt: string; periodStart: string; periodEnd: string }) | null> {
    const { data, error } = await supabase
      .from('ai_task_analytics')
      .select('*')
      .eq('user_id', userId)
      .eq('analysis_period', period)
      .eq('minimum_activity_met', true)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      console.error('Error fetching analytics by period:', error);
      return null;
    }

    if (!data || data.length === 0) {
      return null;
    }

    const record = data[0];
    return {
      completionPatterns: record.completion_patterns,
      carryOverPatterns: record.carry_over_patterns,
      taskAbandonmentPatterns: record.task_abandonment_patterns,
      strugglingAreas: record.struggling_areas,
      successPatterns: record.success_patterns,
      overallCompletionRate: record.completion_patterns?.overallCompletionRate || 0,
      aiRecommendations: record.ai_recommendations || [],
      generatedAt: record.created_at,
      periodStart: record.period_start,
      periodEnd: record.period_end
    };
  }

  // Mark suggestion as shown to user
  static async markSuggestionShown(suggestionId: string): Promise<void> {
    const { error } = await supabase
      .from('ai_suggestions')
      .update({ shown_to_user: true })
      .eq('id', suggestionId);

    if (error) {
      console.error('Error marking suggestion as shown:', error);
    }
  }

  // Mark suggestion as accepted/rejected by user
  static async markSuggestionAccepted(suggestionId: string, accepted: boolean): Promise<void> {
    const { error } = await supabase
      .from('ai_suggestions')
      .update({ user_accepted: accepted })
      .eq('id', suggestionId);

    if (error) {
      console.error('Error marking suggestion acceptance:', error);
    }
  }
}