import { NextRequest, NextResponse } from 'next/server';
import { AIService } from '@/lib/ai-service';
import { createServerClient } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  console.log('🎯 AI Debug: /api/ai/suggest POST endpoint called');

  try {
    // Get the authenticated user using server client
    const supabase = createServerClient();

    // Get auth token from request headers
    const authHeader = request.headers.get('authorization');
    console.log('🔑 AI Debug: Auth header present:', !!authHeader);
    console.log('🔑 AI Debug: Auth header format:', authHeader?.substring(0, 20) + '...');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('❌ AI Debug: Missing or invalid auth header');
      return NextResponse.json(
        { error: 'Unauthorized - No auth token' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    console.log('🔑 AI Debug: Extracted token length:', token.length);

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    console.log('👤 AI Debug: Auth result - user:', !!user, 'error:', !!authError);

    if (authError) {
      console.log('❌ AI Debug: Auth error:', authError);
    }

    if (authError || !user) {
      console.log('❌ AI Debug: Authentication failed');
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }

    const requestBody = await request.json();
    const { taskContent, userPatterns } = requestBody;
    console.log('📦 AI Debug: Request body:', requestBody);

    if (!taskContent || taskContent.trim().length < 10) {
      console.log('❌ AI Debug: Task content too short:', taskContent?.length);
      return NextResponse.json(
        { error: 'Task content must be at least 10 characters long' },
        { status: 400 }
      );
    }

    // Check if user has AI suggestions enabled (default to true if not set)
    console.log('⚙️ AI Debug: Checking user settings for user:', user.id);
    const { data: userData, error: settingsError } = await supabase
      .from('users')
      .select('settings')
      .eq('id', user.id)
      .single();

    console.log('⚙️ AI Debug: User settings query result:', userData, 'error:', settingsError);

    const aiSuggestionsEnabled = userData?.settings?.ai_suggestions_enabled ?? true;
    console.log('⚙️ AI Debug: AI suggestions enabled:', aiSuggestionsEnabled);

    if (!aiSuggestionsEnabled) {
      console.log('❌ AI Debug: AI suggestions disabled for user');
      return NextResponse.json(
        { error: 'AI suggestions are disabled for this user' },
        { status: 403 }
      );
    }

    console.log('🤖 AI Debug: Calling AIService.suggestTaskImprovement');
    const suggestion = await AIService.suggestTaskImprovement(
      taskContent.trim(),
      user.id,
      userPatterns,
      token
    );

    console.log('✅ AI Debug: AI service returned suggestion:', suggestion);
    return NextResponse.json({ suggestion });

  } catch (error) {
    console.error('❌ AI Debug: Error in AI suggestion endpoint:', error);
    return NextResponse.json(
      { error: 'Failed to generate suggestion', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}