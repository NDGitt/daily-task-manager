// AI Debug Logger - Captures all OpenAI interactions for debugging
import fs from 'fs';
import path from 'path';

interface AILogEntry {
  timestamp: string;
  userId: string;
  period?: 'weekly' | 'monthly';
  activityDays?: number;
  requestType: 'analysis' | 'suggestion';
  taskData?: any;
  prompt?: string;
  rawResponse?: string;
  parsedResponse?: any;
  error?: string;
  databaseResult?: 'success' | 'error';
  databaseError?: string;
}

export class AILogger {
  private static logDir = path.join(process.cwd(), 'logs');
  private static logFile = path.join(this.logDir, 'ai-debug.log');
  private static tokenSummaryFile = path.join(this.logDir, 'token-summary.json');

  // Ensure log directory exists
  private static ensureLogDir() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  // Format timestamp for logging
  private static getTimestamp(): string {
    return new Date().toISOString().replace('T', ' ').substring(0, 19);
  }

  // Main logging method
  private static writeLog(content: string) {
    try {
      this.ensureLogDir();
      const timestamp = this.getTimestamp();
      const logEntry = `\n[${timestamp}] ${content}\n`;
      fs.appendFileSync(this.logFile, logEntry);
    } catch (error) {
      console.error('Failed to write to AI log file:', error);
    }
  }

  // Log the start of an AI analysis request
  static logAnalysisStart(userId: string, period: 'weekly' | 'monthly', activityDays: number) {
    const content = `
=== AI ANALYSIS REQUEST START ===
User ID: ${userId}
Period: ${period}
Activity Days: ${activityDays}
Request Type: Pattern Analysis
====================================`;
    this.writeLog(content);
  }

  // Log the task data being sent to OpenAI
  static logTaskData(taskData: any[], completionData: any[], carryOverData: any[]) {
    const content = `
=== TASK DATA SENT TO OPENAI ===
Total Tasks: ${taskData.length}
Completion Data Points: ${completionData.length}
Carry-over Data Points: ${carryOverData.length}

Task History Sample (first 5):
${JSON.stringify(taskData.slice(0, 5), null, 2)}

Completion Data Sample:
${JSON.stringify(completionData.slice(0, 3), null, 2)}

Carry-over Data Sample:
${JSON.stringify(carryOverData.slice(0, 3), null, 2)}
===================================`;
    this.writeLog(content);
  }

  // Log the complete prompt sent to OpenAI
  static logPrompt(prompt: string) {
    const content = `
=== PROMPT SENT TO OPENAI ===
Length: ${prompt.length} characters

Full Prompt:
${prompt}
=============================`;
    this.writeLog(content);
  }

  // Log the raw response from AI services with token usage
  static logRawResponse(response: string, model: string = 'gpt-4o', usage?: any) {
    let tokenInfo = '';

    if (usage) {
      if (model.includes('gpt')) {
        // OpenAI format - GPT-4o-mini pricing
        const cost = usage.total_tokens ? (usage.total_tokens * 0.00000075).toFixed(6) : 'N/A'; // $0.000075 per 1k tokens
        tokenInfo = `
Tokens Used:
- Prompt Tokens: ${usage.prompt_tokens || 'N/A'}
- Completion Tokens: ${usage.completion_tokens || 'N/A'}
- Total Tokens: ${usage.total_tokens || 'N/A'}
- Estimated Cost: $${cost}`;
      } else if (model.includes('gemini')) {
        // Google AI format
        const promptTokens = usage.promptTokenCount || 'N/A';
        const candidateTokens = usage.candidatesTokenCount || 'N/A';
        const totalTokens = usage.totalTokenCount || 'N/A';
        const cost = totalTokens !== 'N/A' ? (totalTokens * 0.000001).toFixed(6) : 'N/A'; // Rough estimate
        tokenInfo = `
Tokens Used:
- Prompt Tokens: ${promptTokens}
- Candidate Tokens: ${candidateTokens}
- Total Tokens: ${totalTokens}
- Estimated Cost: $${cost}`;
      }
    }

    const content = `
=== RAW AI RESPONSE ===
Model: ${model}
Response Length: ${response.length} characters${tokenInfo}

Raw Response:
${response}
=======================`;
    this.writeLog(content);
  }

  // Log parsed analytics result
  static logParsedAnalytics(analytics: any) {
    const content = `
=== PARSED ANALYTICS ===
${JSON.stringify(analytics, null, 2)}
========================`;
    this.writeLog(content);
  }

  // Log parsing errors
  static logParsingError(error: string, rawContent: string) {
    const content = `
=== JSON PARSING ERROR ===
Error: ${error}

Content that failed to parse:
${rawContent}
==========================`;
    this.writeLog(content);
  }

  // Log database storage result
  static logDatabaseResult(success: boolean, error?: string) {
    const content = `
=== DATABASE STORAGE ===
Result: ${success ? 'SUCCESS' : 'FAILED'}
${error ? `Error: ${error}` : ''}
========================`;
    this.writeLog(content);
  }

  // Log suggestion request
  static logSuggestionRequest(userId: string, taskContent: string) {
    const content = `
=== AI SUGGESTION REQUEST ===
User ID: ${userId}
Task Content: "${taskContent}"
Request Type: Task Improvement
=============================`;
    this.writeLog(content);
  }

  // Log analysis completion
  static logAnalysisComplete(userId: string, success: boolean) {
    const content = `
=== AI ANALYSIS COMPLETE ===
User ID: ${userId}
Overall Result: ${success ? 'SUCCESS' : 'FAILED'}
=============================`;
    this.writeLog(content);
  }

  // Log rate limiting events
  static logRateLimit(attempt: number, waitTime: number) {
    const content = `
=== RATE LIMIT HIT ===
Attempt: ${attempt}/3
Wait Time: ${waitTime}ms
=====================`;
    this.writeLog(content);
  }

  // Utility to clear old logs (optional)
  static clearLogs() {
    try {
      if (fs.existsSync(this.logFile)) {
        fs.unlinkSync(this.logFile);
        console.log('AI debug logs cleared');
      }
    } catch (error) {
      console.error('Failed to clear AI logs:', error);
    }
  }

  // Log and track token usage for cost monitoring
  static logTokenUsage(model: string, usage: any, userId?: string) {
    try {
      this.ensureLogDir();

      // Parse token data based on model
      let tokenData: any = {};
      let totalTokens = 0;
      let estimatedCost = 0;

      if (model.includes('gpt')) {
        tokenData = {
          promptTokens: usage.prompt_tokens || 0,
          completionTokens: usage.completion_tokens || 0,
          totalTokens: usage.total_tokens || 0
        };
        totalTokens = tokenData.totalTokens;
        estimatedCost = totalTokens * 0.00000075; // GPT-4o-mini pricing
      } else if (model.includes('gemini')) {
        tokenData = {
          promptTokens: usage.promptTokenCount || 0,
          candidateTokens: usage.candidatesTokenCount || 0,
          totalTokens: usage.totalTokenCount || 0
        };
        totalTokens = tokenData.totalTokens;
        estimatedCost = totalTokens * 0.000001; // Gemini rough estimate
      }

      // Update cumulative token summary
      this.updateTokenSummary(model, tokenData, estimatedCost, userId);

      // Log the token usage
      const timestamp = this.getTimestamp();
      const content = `
=== TOKEN USAGE LOGGED ===
Timestamp: ${timestamp}
Model: ${model}
User ID: ${userId || 'N/A'}
Prompt Tokens: ${tokenData.promptTokens || 0}
${tokenData.completionTokens ? `Completion Tokens: ${tokenData.completionTokens}` : `Candidate Tokens: ${tokenData.candidateTokens || 0}`}
Total Tokens: ${totalTokens}
Estimated Cost: $${estimatedCost.toFixed(6)}
==========================`;

      this.writeLog(content);
    } catch (error) {
      console.error('Failed to log token usage:', error);
    }
  }

  // Update cumulative token summary file
  private static updateTokenSummary(model: string, tokenData: any, cost: number, userId?: string) {
    try {
      let summary: any = {};

      // Read existing summary if it exists
      if (fs.existsSync(this.tokenSummaryFile)) {
        const existing = fs.readFileSync(this.tokenSummaryFile, 'utf8');
        summary = JSON.parse(existing);
      }

      // Initialize structure if needed
      if (!summary.daily) summary.daily = {};
      if (!summary.models) summary.models = {};
      if (!summary.users) summary.users = {};
      if (!summary.totalCost) summary.totalCost = 0;
      if (!summary.totalTokens) summary.totalTokens = 0;

      const today = new Date().toISOString().split('T')[0];

      // Update daily totals
      if (!summary.daily[today]) {
        summary.daily[today] = { tokens: 0, cost: 0, requests: 0 };
      }
      summary.daily[today].tokens += tokenData.totalTokens;
      summary.daily[today].cost += cost;
      summary.daily[today].requests += 1;

      // Update model totals
      if (!summary.models[model]) {
        summary.models[model] = { tokens: 0, cost: 0, requests: 0 };
      }
      summary.models[model].tokens += tokenData.totalTokens;
      summary.models[model].cost += cost;
      summary.models[model].requests += 1;

      // Update user totals if userId provided
      if (userId) {
        if (!summary.users[userId]) {
          summary.users[userId] = { tokens: 0, cost: 0, requests: 0 };
        }
        summary.users[userId].tokens += tokenData.totalTokens;
        summary.users[userId].cost += cost;
        summary.users[userId].requests += 1;
      }

      // Update global totals
      summary.totalTokens += tokenData.totalTokens;
      summary.totalCost += cost;
      summary.lastUpdated = new Date().toISOString();

      // Write updated summary
      fs.writeFileSync(this.tokenSummaryFile, JSON.stringify(summary, null, 2));
    } catch (error) {
      console.error('Failed to update token summary:', error);
    }
  }

  // Get token usage summary
  static getTokenSummary(): any {
    try {
      if (fs.existsSync(this.tokenSummaryFile)) {
        const summary = fs.readFileSync(this.tokenSummaryFile, 'utf8');
        return JSON.parse(summary);
      }
      return null;
    } catch (error) {
      console.error('Failed to read token summary:', error);
      return null;
    }
  }

  // Get log file path for user reference
  static getLogPath(): string {
    return this.logFile;
  }

  // Get token summary file path
  static getTokenSummaryPath(): string {
    return this.tokenSummaryFile;
  }
}