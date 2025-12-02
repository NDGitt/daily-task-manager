import { NextRequest, NextResponse } from 'next/server';
import { AIService } from '@/lib/ai-service';
import { createServerClient } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    // Get the authenticated user using server client
    const supabase = createServerClient();

    // Get auth token from request headers
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Unauthorized - No auth token' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }

    const { period = 'weekly' } = await request.json();

    if (!['weekly', 'monthly'].includes(period)) {
      return NextResponse.json(
        { error: 'Period must be either "weekly" or "monthly"' },
        { status: 400 }
      );
    }

    // Check if user has AI insights enabled (default to true if not set)
    const { data: userData } = await supabase
      .from('users')
      .select('settings')
      .eq('id', user.id)
      .single();

    const aiInsightsEnabled = userData?.settings?.ai_insights_enabled ?? true;
    if (!aiInsightsEnabled) {
      return NextResponse.json(
        { error: 'AI insights are disabled for this user' },
        { status: 403 }
      );
    }

    try {
      // Check if recent analytics exist (within 24 hours) to avoid unnecessary regeneration
      const hasRecentAnalytics = await AIService.hasRecentAnalytics(user.id, period as 'weekly' | 'monthly');

      if (hasRecentAnalytics) {
        // Return existing analytics instead of generating new ones
        const existingAnalytics = await AIService.getLatestAnalyticsByPeriod(user.id, period as 'weekly' | 'monthly');
        if (existingAnalytics) {
          return NextResponse.json({
            analytics: existingAnalytics,
            cached: true,
            message: 'Returning recent analysis to avoid duplicate generation'
          });
        }
      }

      // Generate new analytics if no recent ones exist
      const analytics = await AIService.analyzeUserPatterns(user.id, period, token);
      return NextResponse.json({ analytics, cached: false });
    } catch (error) {
      if (error instanceof Error && error.message.includes('Insufficient user activity')) {
        return NextResponse.json(
          { error: 'Insufficient activity data. You need at least 7 days of task activity for analysis.' },
          { status: 400 }
        );
      }
      throw error;
    }

  } catch (error) {
    console.error('Error in AI analysis endpoint:', error);
    return NextResponse.json(
      { error: 'Failed to generate analysis' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  console.log('📊 AI Debug: GET /api/ai/analyze endpoint called');

  try {
    // Get the authenticated user using server client
    const supabase = createServerClient();

    // Get auth token from request headers
    const authHeader = request.headers.get('authorization');
    console.log('🔑 AI Debug: GET - Auth header present:', !!authHeader);

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('❌ AI Debug: GET - Missing or invalid auth header');
      return NextResponse.json(
        { error: 'Unauthorized - No auth token' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    console.log('👤 AI Debug: GET - Auth result - user:', !!user, 'error:', !!authError);

    if (authError || !user) {
      console.log('❌ AI Debug: GET - Authentication failed');
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }

    // Get period from query parameters
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'weekly';
    console.log('📅 AI Debug: GET - Requested period:', period);

    if (!['weekly', 'monthly'].includes(period)) {
      console.log('❌ AI Debug: GET - Invalid period:', period);
      return NextResponse.json(
        { error: 'Period must be either "weekly" or "monthly"' },
        { status: 400 }
      );
    }

    // Get analytics for the specific period
    console.log('📊 AI Debug: GET - Fetching analytics for user:', user.id, 'period:', period);
    const analytics = await AIService.getLatestAnalyticsByPeriod(user.id, period as 'weekly' | 'monthly');
    console.log('📊 AI Debug: GET - Analytics result:', !!analytics);

    if (!analytics) {
      console.log('❌ AI Debug: GET - No analytics found for user/period');
      return NextResponse.json(
        { error: 'No analytics available. Please run analysis first.' },
        { status: 404 }
      );
    }

    console.log('✅ AI Debug: GET - Returning analytics:', analytics);
    return NextResponse.json({ analytics });

  } catch (error) {
    console.error('❌ AI Debug: GET - Error fetching analytics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch analytics' },
      { status: 500 }
    );
  }
}