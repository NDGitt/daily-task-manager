'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Lightbulb, Check, X, Loader2 } from 'lucide-react';
import { TaskSuggestion, UserSettings } from '@/types';
import { getAuthHeaders } from '@/lib/supabase';

interface SmartTaskInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  placeholder?: string;
  userSettings?: UserSettings;
  className?: string;
}

interface AISuggestionCardProps {
  suggestion: TaskSuggestion;
  onAccept: (improvedContent: string) => void;
  onDismiss: () => void;
}

function AISuggestionCard({ suggestion, onAccept, onDismiss }: AISuggestionCardProps) {
  const handleAccept = async () => {
    try {
      // Mark suggestion as accepted
      // Note: This would normally include the suggestion ID from the database
      onAccept(suggestion.suggestedContent);
    } catch (error) {
      console.error('Error accepting suggestion:', error);
      onAccept(suggestion.suggestedContent); // Still apply the suggestion
    }
  };

  const handleDismiss = async () => {
    try {
      // Mark suggestion as dismissed
      onDismiss();
    } catch (error) {
      console.error('Error dismissing suggestion:', error);
      onDismiss(); // Still dismiss the suggestion
    }
  };

  return (
    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-blue-200 rounded-lg shadow-lg z-10 p-3">
      <div className="flex items-start gap-2 mb-2">
        <Lightbulb size={16} className="text-blue-500 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-900 mb-1">
            AI Suggestion ({Math.round(suggestion.confidence * 100)}% confidence)
          </div>
          <div className="text-sm text-gray-700 mb-2 bg-blue-50 p-2 rounded border">
            "{suggestion.suggestedContent}"
          </div>
          {suggestion.improvements.length > 0 && (
            <div className="text-xs text-gray-600 mb-2">
              <strong>Improvements:</strong>
              <ul className="list-disc list-inside mt-1">
                {suggestion.improvements.map((improvement, index) => (
                  <li key={index}>{improvement}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          onClick={handleDismiss}
          className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:text-gray-800 transition-colors"
        >
          <X size={12} />
          Dismiss
        </button>
        <button
          onClick={handleAccept}
          className="flex items-center gap-1 px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
        >
          <Check size={12} />
          Use suggestion
        </button>
      </div>
    </div>
  );
}

export function SmartTaskInput({
  value,
  onChange,
  onSubmit,
  onCancel,
  placeholder = "What needs to be done?",
  userSettings,
  className = ""
}: SmartTaskInputProps) {
  const [suggestion, setSuggestion] = useState<TaskSuggestion | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [debugError, setDebugError] = useState<string | null>(null);
  const debounceTimeoutRef = useRef<NodeJS.Timeout>();
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounced AI analysis
  const debouncedAnalyze = useCallback(async (text: string) => {
    console.log('🔍 AI Debug: debouncedAnalyze called with text:', text);
    console.log('🔍 AI Debug: userSettings:', userSettings);

    // Clear existing timeout
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
      console.log('🔍 AI Debug: Cleared existing timeout');
    }

    // Don't analyze if AI suggestions are disabled or text is too short
    if (!userSettings?.ai_suggestions_enabled) {
      console.log('🚫 AI Debug: AI suggestions disabled in user settings');
      setSuggestion(null);
      return;
    }

    if (text.length < 10) {
      console.log('🚫 AI Debug: Text too short:', text.length, 'characters (need 10+)');
      setSuggestion(null);
      return;
    }

    console.log('✅ AI Debug: Starting debounce timer (1 second)');

    // Set up new timeout
    debounceTimeoutRef.current = setTimeout(async () => {
      console.log('🚀 AI Debug: Debounce timer fired, starting AI analysis');
      setIsAnalyzing(true);
      setDebugError(null); // Clear any previous errors
      try {
        console.log('🔑 AI Debug: Getting auth headers...');
        const headers = await getAuthHeaders();
        console.log('🔑 AI Debug: Auth headers received:', headers);

        const requestBody = {
          taskContent: text,
          // Could include user patterns here for personalized suggestions
        };
        console.log('📤 AI Debug: Making API request with body:', requestBody);

        const response = await fetch('/api/ai/suggest', {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody),
        });

        console.log('📥 AI Debug: API response status:', response.status, response.statusText);

        if (!response.ok) {
          const errorText = await response.text();
          console.error('❌ AI Debug: API error response:', errorText);
          throw new Error(`Failed to get suggestion: ${response.status} ${errorText}`);
        }

        const data = await response.json();
        console.log('📦 AI Debug: API response data:', data);

        // Only show suggestions with high confidence
        if (data.suggestion && data.suggestion.confidence > 0.7) {
          console.log('✅ AI Debug: High confidence suggestion:', data.suggestion.confidence, data.suggestion);
          setSuggestion(data.suggestion);
        } else {
          console.log('🔄 AI Debug: Low confidence or no suggestion:', data.suggestion?.confidence || 'no suggestion');
          setSuggestion(null);
        }
      } catch (error) {
        console.error('❌ AI Debug: AI suggestion failed:', error);
        setDebugError(error instanceof Error ? error.message : 'Unknown error occurred');
        setSuggestion(null);
      } finally {
        console.log('🏁 AI Debug: Analysis complete, setting isAnalyzing to false');
        setIsAnalyzing(false);
      }
    }, 1000); // 1 second debounce
  }, [userSettings?.ai_suggestions_enabled]);

  useEffect(() => {
    if (value) {
      debouncedAnalyze(value);
    } else {
      setSuggestion(null);
    }

    // Cleanup timeout on unmount
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, [value, debouncedAnalyze]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSubmit();
    } else if (e.key === 'Escape') {
      onCancel();
    }
  };

  const handleAcceptSuggestion = (improvedContent: string) => {
    onChange(improvedContent);
    setSuggestion(null);

    // Focus back on input
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleDismissSuggestion = () => {
    setSuggestion(null);
  };

  const handleBlur = () => {
    // Only cancel if there's no content
    if (!value.trim()) {
      onCancel();
    }
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          placeholder={placeholder}
          className="w-full px-1 py-0.5 text-gray-900 placeholder-gray-400 bg-transparent border-b border-gray-300 focus:outline-none focus:border-blue-500 pr-8"
          autoFocus
        />

        {/* AI Analysis Indicator */}
        {isAnalyzing && (
          <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
            <Loader2 size={14} className="animate-spin text-blue-500" />
          </div>
        )}

        {/* AI Suggestion Available Indicator */}
        {suggestion && !isAnalyzing && (
          <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
            <Lightbulb size={14} className="text-blue-500" />
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 mt-2 text-sm">
        <button
          onClick={onSubmit}
          disabled={!value.trim()}
          className="text-blue-600 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Add
        </button>
        <button
          onClick={onCancel}
          className="text-gray-500 hover:text-gray-700"
        >
          Cancel
        </button>

        {/* AI Status */}
        {userSettings?.ai_suggestions_enabled && value.length > 0 && value.length < 10 && (
          <span className="text-xs text-gray-400 ml-auto">
            {10 - value.length} more characters for AI suggestions
          </span>
        )}
      </div>

      {/* Debug Error Display */}
      {debugError && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-red-50 border border-red-200 rounded-lg shadow-lg z-10 p-3">
          <div className="flex items-start gap-2">
            <X size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-red-900 mb-1">
                AI Suggestion Debug Error
              </div>
              <div className="text-sm text-red-700 bg-red-100 p-2 rounded border font-mono text-xs">
                {debugError}
              </div>
            </div>
            <button
              onClick={() => setDebugError(null)}
              className="text-red-400 hover:text-red-600"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* AI Suggestion Card */}
      {suggestion && !debugError && (
        <AISuggestionCard
          suggestion={suggestion}
          onAccept={handleAcceptSuggestion}
          onDismiss={handleDismissSuggestion}
        />
      )}
    </div>
  );
}