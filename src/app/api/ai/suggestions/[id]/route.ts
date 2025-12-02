import { NextRequest, NextResponse } from 'next/server';
import { AIService } from '@/lib/ai-service';
import { createServerClient } from '@/lib/supabase';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const { action, accepted } = await request.json();
    const suggestionId = params.id;

    if (!suggestionId) {
      return NextResponse.json(
        { error: 'Suggestion ID is required' },
        { status: 400 }
      );
    }

    // Verify the suggestion belongs to the authenticated user
    const { data: suggestion, error: fetchError } = await supabase
      .from('ai_suggestions')
      .select('user_id')
      .eq('id', suggestionId)
      .single();

    if (fetchError || !suggestion) {
      return NextResponse.json(
        { error: 'Suggestion not found' },
        { status: 404 }
      );
    }

    if (suggestion.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    if (action === 'mark_shown') {
      await AIService.markSuggestionShown(suggestionId);
      return NextResponse.json({ success: true });
    } else if (action === 'mark_accepted') {
      if (typeof accepted !== 'boolean') {
        return NextResponse.json(
          { error: 'Accepted parameter must be a boolean' },
          { status: 400 }
        );
      }
      await AIService.markSuggestionAccepted(suggestionId, accepted);
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "mark_shown" or "mark_accepted"' },
        { status: 400 }
      );
    }

  } catch (error) {
    console.error('Error updating suggestion:', error);
    return NextResponse.json(
      { error: 'Failed to update suggestion' },
      { status: 500 }
    );
  }
}