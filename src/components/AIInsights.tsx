'use client';

import { useState, useEffect } from 'react';
import { Brain, TrendingUp, Clock, Target, AlertCircle, Lightbulb, ArrowLeft, RefreshCw, Calendar, BarChart3 } from 'lucide-react';
import { TaskAnalytics, AIRecommendation } from '@/types';
import { getAuthHeaders } from '@/lib/supabase';

interface AIInsightsProps {
  userId: string;
  onBack: () => void;
}

interface InsightCardProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

function InsightCard({ title, icon, children, className = "" }: InsightCardProps) {
  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-6 ${className}`}>
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      </div>
      {children}
    </div>
  );
}

interface RecommendationCardProps {
  recommendation: AIRecommendation;
}

function RecommendationCard({ recommendation }: RecommendationCardProps) {
  const priorityColors = {
    high: 'bg-red-50 border-red-200 text-red-800',
    medium: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    low: 'bg-green-50 border-green-200 text-green-800'
  };

  const categoryIcons = {
    productivity: <TrendingUp size={14} />,
    task_structure: <Target size={14} />,
    timing: <Clock size={14} />,
    habits: <BarChart3 size={14} />
  };

  return (
    <div className={`p-3 sm:p-4 rounded-lg border ${priorityColors[recommendation.priority]}`}>
      <div className="flex items-start gap-2">
        <div className="flex-shrink-0 mt-0.5">{categoryIcons[recommendation.category]}</div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium mb-1 text-sm sm:text-base">{recommendation.title}</h4>
          <p className="text-xs sm:text-sm opacity-90">{recommendation.description}</p>
          <span className="inline-block mt-2 px-2 py-1 text-xs rounded-full bg-white bg-opacity-50">
            {recommendation.priority.toUpperCase()} PRIORITY
          </span>
        </div>
      </div>
    </div>
  );
}

interface PerformanceMetricProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  description?: string;
}

function PerformanceMetric({ label, value, icon, description }: PerformanceMetricProps) {
  return (
    <div className="text-center p-3 sm:p-4 bg-gray-50 rounded-lg">
      <div className="flex justify-center mb-2 text-blue-600">
        <div className="scale-75 sm:scale-100">{icon}</div>
      </div>
      <div className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">{value}</div>
      <div className="text-xs sm:text-sm font-medium text-gray-700 mb-1">{label}</div>
      {description && (
        <div className="text-xs text-gray-500">{description}</div>
      )}
    </div>
  );
}

export function AIInsights({ userId, onBack }: AIInsightsProps) {
  const [weeklyAnalytics, setWeeklyAnalytics] = useState<TaskAnalytics | null>(null);
  const [monthlyAnalytics, setMonthlyAnalytics] = useState<TaskAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<'weekly' | 'monthly'>('weekly');
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  const loadAnalytics = async () => {
    console.log('📊 AI Debug: loadAnalytics called');
    try {
      setError(null);
      console.log('🔑 AI Debug: Getting auth headers for analytics load...');
      const headers = await getAuthHeaders();
      console.log('🔑 AI Debug: Auth headers for load:', headers);

      // Try to load both weekly and monthly analytics from the database
      console.log('📊 AI Debug: Making parallel requests for weekly and monthly analytics');
      const [weeklyResponse, monthlyResponse] = await Promise.allSettled([
        fetch('/api/ai/analyze?period=weekly', { method: 'GET', headers }),
        fetch('/api/ai/analyze?period=monthly', { method: 'GET', headers })
      ]);

      let weeklyData = null;
      let monthlyData = null;

      // Handle weekly analytics
      console.log('📊 AI Debug: Processing weekly response:', weeklyResponse);
      if (weeklyResponse.status === 'fulfilled' && weeklyResponse.value.ok) {
        const response = await weeklyResponse.value.json();
        console.log('✅ AI Debug: Weekly analytics loaded:', response);
        weeklyData = response.analytics;
        setWeeklyAnalytics(weeklyData);
      } else if (weeklyResponse.status === 'fulfilled' && weeklyResponse.value.status === 404) {
        console.log('📊 AI Debug: Weekly analytics - 404 (no data)');
        // 404 is expected when no analytics exist yet
        setWeeklyAnalytics(null);
      } else {
        console.log('❌ AI Debug: Weekly analytics failed:', weeklyResponse);
        setWeeklyAnalytics(null);
      }

      // Handle monthly analytics
      console.log('📊 AI Debug: Processing monthly response:', monthlyResponse);
      if (monthlyResponse.status === 'fulfilled' && monthlyResponse.value.ok) {
        const response = await monthlyResponse.value.json();
        console.log('✅ AI Debug: Monthly analytics loaded:', response);
        monthlyData = response.analytics;
        setMonthlyAnalytics(monthlyData);
      } else if (monthlyResponse.status === 'fulfilled' && monthlyResponse.value.status === 404) {
        console.log('📊 AI Debug: Monthly analytics - 404 (no data)');
        // 404 is expected when no analytics exist yet
        setMonthlyAnalytics(null);
      } else {
        console.log('❌ AI Debug: Monthly analytics failed:', monthlyResponse);
        setMonthlyAnalytics(null);
      }

      // Show appropriate message based on what we found
      setError(null); // Clear error first

      // If no analytics are available, show a message
      const hasAnyAnalytics = weeklyData || monthlyData;
      console.log('📊 AI Debug: Analytics summary - weekly:', !!weeklyData, 'monthly:', !!monthlyData, 'hasAny:', hasAnyAnalytics);

      if (!hasAnyAnalytics) {
        console.log('❌ AI Debug: No analytics found, showing generate message');
        setError('No insights available yet. Generate your first analysis below.');
      } else {
        console.log('✅ AI Debug: Analytics found, clearing error');
      }
    } catch (err) {
      console.error('Failed to load AI analytics:', err);
      // Don't show error for failed loads - just show generate button
      setError('No insights available yet. Generate your first analysis below.');
    } finally {
      setLoading(false);
    }
  };

  const generateAnalysis = async () => {
    try {
      setAnalyzing(true);
      setError(null);
      setCacheMessage(null);

      const headers = await getAuthHeaders();

      // Generate both weekly and monthly analysis
      const [weeklyResponse, monthlyResponse] = await Promise.allSettled([
        fetch('/api/ai/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({ period: 'weekly' }),
        }),
        fetch('/api/ai/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({ period: 'monthly' }),
        })
      ]);

      let hasSuccess = false;
      let lastError = '';

      // Handle weekly analysis
      if (weeklyResponse.status === 'fulfilled' && weeklyResponse.value.ok) {
        const weeklyData = await weeklyResponse.value.json();
        setWeeklyAnalytics(weeklyData.analytics);
        hasSuccess = true;
        if (weeklyData.cached) {
          setCacheMessage('Using recent weekly analysis (generated within last 24 hours)');
        }
      } else if (weeklyResponse.status === 'fulfilled') {
        const errorData = await weeklyResponse.value.json();
        lastError = errorData.error || 'Failed to generate weekly analysis';
      }

      // Handle monthly analysis
      if (monthlyResponse.status === 'fulfilled' && monthlyResponse.value.ok) {
        const monthlyData = await monthlyResponse.value.json();
        setMonthlyAnalytics(monthlyData.analytics);
        hasSuccess = true;
        if (monthlyData.cached) {
          setCacheMessage('Using recent monthly analysis (generated within last 24 hours)');
        }
      } else if (monthlyResponse.status === 'fulfilled') {
        const errorData = await monthlyResponse.value.json();
        if (!hasSuccess) { // Only set error if weekly also failed
          lastError = errorData.error || 'Failed to generate monthly analysis';
        }
      }

      if (!hasSuccess) {
        throw new Error(lastError || 'Failed to generate analysis');
      }

      setError(null);
    } catch (err) {
      console.error('Failed to generate AI analysis:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate analysis');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [userId]);

  // Get current analytics based on active tab
  const currentAnalytics = activeTab === 'weekly' ? weeklyAnalytics : monthlyAnalytics;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Brain className="mx-auto mb-4 text-blue-500" size={48} />
          <div className="text-lg font-medium text-gray-900 mb-2">Loading AI Insights</div>
          <div className="text-gray-600">Analyzing your productivity patterns...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="flex-1">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Brain className="text-blue-500" size={24} />
                AI Productivity Insights
              </h1>
              <p className="text-sm sm:text-base text-gray-600 mt-1">
                Discover patterns and get personalized recommendations to boost your productivity
              </p>
            </div>
          </div>

          {/* Mobile-friendly controls */}
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            {/* Tab Navigation */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setActiveTab('weekly')}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  activeTab === 'weekly'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Weekly
              </button>
              <button
                onClick={() => setActiveTab('monthly')}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  activeTab === 'monthly'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Monthly
              </button>
            </div>

            {/* Generate Button */}
            <button
              onClick={generateAnalysis}
              disabled={analyzing}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
            >
              <RefreshCw size={16} className={analyzing ? 'animate-spin' : ''} />
              {analyzing ? 'Analyzing...' : 'Generate Analysis'}
            </button>
          </div>
        </div>

        {/* Cache Message */}
        {cacheMessage && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center gap-2 text-green-800">
              <RefreshCw size={16} />
              <span className="font-medium">Cache Notice</span>
            </div>
            <p className="text-green-700 mt-1">{cacheMessage}</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center gap-2 text-yellow-800">
              <AlertCircle size={20} />
              <span className="font-medium">Notice</span>
            </div>
            <p className="text-yellow-700 mt-1">{error}</p>
            {!currentAnalytics && (
              <button
                onClick={generateAnalysis}
                disabled={analyzing}
                className="mt-3 flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 disabled:opacity-50"
              >
                <Brain size={16} />
                {analyzing ? 'Generating...' : 'Generate Your First Analysis'}
              </button>
            )}
          </div>
        )}

        {/* Analytics Dashboard */}
        {currentAnalytics && (
          <div className="space-y-4 sm:space-y-6">
            {/* Analytics Header with Generation Date */}
            {(currentAnalytics as any).generatedAt && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-blue-800">
                  <Calendar size={16} />
                  <span className="text-sm font-medium">
                    Generated on {new Date((currentAnalytics as any).generatedAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                  {(currentAnalytics as any).periodStart && (
                    <span className="text-xs text-blue-600 ml-2">
                      (Analysis period: {new Date((currentAnalytics as any).periodStart).toLocaleDateString()} - {new Date((currentAnalytics as any).periodEnd).toLocaleDateString()})
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Overview Metrics */}
            <InsightCard
              title={`${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Performance Overview`}
              icon={<BarChart3 className="text-blue-500" size={20} />}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <PerformanceMetric
                  label="Overall Completion Rate"
                  value={`${Math.round(currentAnalytics.overallCompletionRate || 0)}%`}
                  icon={<Target size={20} />}
                  description="Tasks completed successfully"
                />
                <PerformanceMetric
                  label="Average Carry-Overs"
                  value={(currentAnalytics.carryOverPatterns?.averageCarryOverCount || 0).toFixed(1)}
                  icon={<Calendar size={20} />}
                  description="Times tasks get postponed"
                />
                <PerformanceMetric
                  label="Abandonment Rate"
                  value={`${Math.round(currentAnalytics.taskAbandonmentPatterns?.abandonmentRate || 0)}%`}
                  icon={<AlertCircle size={20} />}
                  description="Tasks never completed"
                />
                <PerformanceMetric
                  label="Optimal Task Length"
                  value={`${currentAnalytics.successPatterns?.optimalTaskLength || 0} words`}
                  icon={<TrendingUp size={20} />}
                  description="Best performing task size"
                />
              </div>
            </InsightCard>

            {/* Productivity Patterns */}
            <InsightCard
              title="Productivity Patterns"
              icon={<Clock className="text-green-500" size={20} />}
            >
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2 text-sm sm:text-base">Best Work Times</h4>
                  <div className="flex flex-wrap gap-2">
                    {(Array.isArray(currentAnalytics.completionPatterns?.optimalWorkTimes) ? currentAnalytics.completionPatterns.optimalWorkTimes : []).map((time, index) => (
                      <span
                        key={index}
                        className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs sm:text-sm"
                      >
                        {time}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2 text-sm sm:text-base">
                    {activeTab === 'weekly' ? 'Weekly' : 'Monthly'} Productivity Rhythm
                  </h4>
                  <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {Object.entries(currentAnalytics.completionPatterns?.weeklyProductivityRhythm || {}).map(([day, score]) => (
                      <div key={day} className="text-center">
                        <div className="text-xs text-gray-600 mb-1">{day.slice(0, 3)}</div>
                        <div className={`h-6 sm:h-8 rounded flex items-center justify-center text-white text-xs font-medium ${
                          score > 0.7 ? 'bg-green-500' : score > 0.4 ? 'bg-yellow-500' : 'bg-red-400'
                        }`}>
                          {Math.round(score * 100)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </InsightCard>

            {/* Success vs Struggle Areas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <InsightCard
                title="What's Working Well"
                icon={<TrendingUp className="text-green-500" size={18} />}
                className="border-green-200"
              >
                <div className="space-y-3">
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-2">High-completion categories:</h4>
                    <div className="space-y-1">
                      {(Array.isArray(currentAnalytics.successPatterns?.highCompletionCategories) ? currentAnalytics.successPatterns.highCompletionCategories : []).map((category, index) => (
                        <div key={index} className="text-xs sm:text-sm text-green-700 bg-green-50 px-2 py-1 rounded">
                          {category}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-2">Successful task structures:</h4>
                    <div className="space-y-1">
                      {(Array.isArray(currentAnalytics.successPatterns?.successfulTaskStructures) ? currentAnalytics.successPatterns.successfulTaskStructures : []).map((structure, index) => (
                        <div key={index} className="text-xs sm:text-sm text-green-700 bg-green-50 px-2 py-1 rounded">
                          {structure}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </InsightCard>

              <InsightCard
                title="Areas for Improvement"
                icon={<AlertCircle className="text-orange-500" size={18} />}
                className="border-orange-200"
              >
                <div className="space-y-3">
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-2">Struggling categories:</h4>
                    <div className="space-y-1">
                      {(Array.isArray(currentAnalytics.strugglingAreas?.lowCompletionCategories) ? currentAnalytics.strugglingAreas.lowCompletionCategories : []).map((category, index) => (
                        <div key={index} className="text-xs sm:text-sm text-orange-700 bg-orange-50 px-2 py-1 rounded">
                          {category}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-2">Common carry-over triggers:</h4>
                    <div className="space-y-1">
                      {(Array.isArray(currentAnalytics.carryOverPatterns?.carryOverTriggers) ? currentAnalytics.carryOverPatterns.carryOverTriggers : []).map((trigger, index) => (
                        <div key={index} className="text-xs sm:text-sm text-orange-700 bg-orange-50 px-2 py-1 rounded">
                          {trigger}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </InsightCard>
            </div>

            {/* AI Recommendations */}
            <InsightCard
              title="Personalized Recommendations"
              icon={<Lightbulb className="text-purple-500" size={20} />}
            >
              <div className="space-y-3 sm:space-y-4">
                {(Array.isArray(currentAnalytics.aiRecommendations) ? currentAnalytics.aiRecommendations : []).length > 0 ? (
                  (Array.isArray(currentAnalytics.aiRecommendations) ? currentAnalytics.aiRecommendations : []).map((recommendation, index) => (
                    <RecommendationCard key={index} recommendation={recommendation} />
                  ))
                ) : (
                  <div className="text-center py-6 sm:py-8 text-gray-500">
                    <Lightbulb size={36} className="mx-auto mb-3 text-gray-300" />
                    <p className="text-sm sm:text-base">No specific recommendations available yet.</p>
                    <p className="text-xs sm:text-sm">Try generating a new analysis with more task data.</p>
                  </div>
                )}
              </div>
            </InsightCard>
          </div>
        )}
      </div>
    </div>
  );
}