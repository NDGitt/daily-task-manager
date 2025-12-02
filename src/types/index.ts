// Core data models for the Daily Task Manager

export interface User {
  id: string;
  email?: string;
  settings: UserSettings;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  task_completion_behavior: 'change_color' | 'move_to_bottom' | 'hide' | 'stay_visible';
  task_completion_visual: 'change_color' | 'no_change';
  smart_suggestions_enabled: boolean;
  task_overload_threshold: number;
  project_auto_archive_days: number;
  project_archive_completed: boolean;
  ai_insights_enabled: boolean;
  ai_suggestions_enabled: boolean;
  ai_analysis_frequency: 'weekly' | 'monthly';
}

export interface Task {
  id: string;
  user_id: string;
  content: string;
  date_created: string;
  date_completed?: string | null;
  order: number;
  completed: boolean;
  archived: boolean;
  project_id?: string | null;
  carry_over_count: number;
  eisenhower_quadrant?: 1 | 2 | 3 | 4 | null;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  date_created: string;
  last_accessed: string;
  archived: boolean;
  task_count: number;
}

export interface DailyTaskList {
  date: string;
  tasks: Task[];
  total_tasks: number;
  completed_tasks: number;
}

// Eisenhower Matrix quadrants
export type EisenhowerQuadrant = {
  id: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  color: string;
};

export const EISENHOWER_QUADRANTS: EisenhowerQuadrant[] = [
  { id: 1, name: "Do First", description: "Urgent + Important", color: "bg-red-100 border-red-300" },
  { id: 2, name: "Schedule", description: "Important, Not Urgent", color: "bg-blue-100 border-blue-300" },
  { id: 3, name: "Delegate", description: "Urgent, Not Important", color: "bg-yellow-100 border-yellow-300" },
  { id: 4, name: "Eliminate", description: "Not Urgent, Not Important", color: "bg-gray-100 border-gray-300" },
];

// UI State types
export interface AppState {
  currentView: 'daily' | 'projects' | 'settings' | 'matrix' | 'onboarding';
  selectedDate: string;
  isLoading: boolean;
  user: User | null;
  showPreviousDays: boolean;
  showProjects: boolean;
}

// Component props types
export interface TaskItemProps {
  task: Task;
  onToggleComplete: (taskId: string) => void;
  onUpdateContent: (taskId: string, content: string) => void;
  onDelete: (taskId: string) => void;
  onReorder: (taskId: string, newOrder: number) => void;
}

export interface TaskListProps {
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
  onDeleteTask?: (task: Task) => void;
  userSettings?: UserSettings;
  isMatrixMode?: boolean;
}

// AI Analytics Types
export interface TaskAnalytics {
  completionPatterns: {
    weeklyProductivityRhythm: Record<string, number>; // Mon-Sun productivity scores
    optimalWorkTimes: string[]; // Best times for task completion
    weekOverWeekTrends: Record<string, number>; // Weekly trend analysis
    monthlySeasonality?: Record<string, number>; // Monthly users only
  };
  carryOverPatterns: {
    averageCarryOverCount: number;
    tasksNeverCompleted: Task[];
    carryOverTriggers: string[]; // Common reasons for carry-over
    carryOverByCategory: Record<string, number>;
  };
  taskAbandonmentPatterns: {
    abandonmentRate: number;
    commonAbandonmentReasons: string[];
    taskLengthVsAbandonmentRate: Record<string, number>;
    timeToAbandonmentDays: number;
  };
  strugglingAreas: {
    lowCompletionCategories: string[];
    problematicTaskPatterns: string[];
  };
  successPatterns: {
    highCompletionCategories: string[];
    optimalTaskLength: number;
    successfulTaskStructures: string[];
    completionTimePatterns: Record<string, number>;
  };
  overallCompletionRate: number;
  aiRecommendations: AIRecommendation[];
}

export interface TaskSuggestion {
  originalContent: string;
  suggestedContent: string;
  improvements: string[];
  confidence: number;
  suggestionType: 'structure' | 'clarity' | 'actionability' | 'specificity';
}

export interface AIRecommendation {
  id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  category: 'productivity' | 'task_structure' | 'timing' | 'habits';
}

export interface AITaskAnalytics {
  id: string;
  user_id: string;
  analysis_period: 'weekly' | 'monthly';
  period_start: string;
  period_end: string;
  completion_patterns: any;
  carry_over_patterns: any;
  task_abandonment_patterns: any;
  struggling_areas: any;
  success_patterns: any;
  ai_recommendations: any;
  user_activity_days: number;
  minimum_activity_met: boolean;
  ai_model_used: string;
  created_at: string;
}

export interface AISuggestion {
  id: string;
  user_id: string;
  original_task_content: string;
  suggested_content: string;
  suggestion_type: string;
  confidence_score: number;
  shown_to_user: boolean;
  user_accepted: boolean | null;
  ai_model_used: string;
  response_time_ms: number;
  created_at: string;
}
