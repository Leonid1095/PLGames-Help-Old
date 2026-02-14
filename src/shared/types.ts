/**
 * TypeScript types for API responses and payloads
 */

// Generic API response wrapper
export interface ApiResponse<T = any> {
  success?: boolean;
  error?: string;
  data?: T;
}

// Domain check response
export interface DomainCheckResponse {
  domain: string;
  reputation: 'safe' | 'warning' | 'danger';
  risk_score: number;
  reason?: string;
  reports_count?: number;
}

// Report payload
export interface ReportPayload {
  url: string;
  reason: 'suspicious' | 'malware' | 'phishing' | 'other';
  note?: string;
  user_id: string;
}

// Report response
export interface ReportResponse {
  success: boolean;
  report_id: number;
  message: string;
}

// Metrics payload
export interface MetricsPayload {
  date: string;
  warnings_shown?: number;
  warnings_accepted?: number;
  warnings_ignored?: number;
  ai_interventions?: number;
  prevented_downloads?: number;
  prevented_payments?: number;
}

// Statistics
export interface Stats {
  blockedCount: number;
  warningCount: number;
  sitesChecked: number;
  reportsCount: number;
  date: string;
}

// Extension state
export interface ExtensionState {
  enabled: boolean;
  paused: boolean;
  pauseUntil?: number;
}

// AI Chat response
export interface AiChatResponse {
  response: string;
  is_mock?: boolean;
  tokens_used?: number;
}

// User profile
export interface UserProfile {
  user_id: string;
  profile_type: 'adult' | 'senior' | 'child';
  warning_frequency: 'low' | 'medium' | 'high';
  language: 'simple' | 'normal' | 'technical';
  parental_pin?: string;
  auto_block_ads: boolean;
  max_downloads_per_day: number;
  risk_threshold: number;
}
