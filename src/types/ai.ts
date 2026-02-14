/**
 * AI Response & Context Types
 */

import type { UserProfile } from './profiles';

export interface PageContext {
  url: string;
  domain: string;
  title: string;
  summary?: string; // AI-generated page summary
  detectedRisks: string[]; // ['fake_download', 'urgency', 'payment_scam']
  elementCount: number;
}

export interface UserContext {
  profile: UserProfile;
  previousActions: string[]; // Recent action history
  downloadCount24h: number;
  paymentCount24h: number;
  reportCount24h: number;
}

export type ActionType = 'download' | 'payment' | 'form_input' | 'navigation' | 'click';

export interface ActionContext {
  type: ActionType;
  targetElement: string; // Description, not the actual DOM element
  timestamp: number;
  elementText?: string;
  elementClass?: string;
}

export interface FullContext {
  page: PageContext;
  user: UserContext;
  action: ActionContext;
}

/**
 * AI Response Structure - MUST be used for all AI outputs
 */
export type InterventionMode = 'warning' | 'suggestion' | 'none';

export interface AIResponse {
  // Structured response - ALWAYS these 3 fields
  whatIsHappening: string; // "Что происходит" - explain the situation
  whyIsItRisky: string; // "Почему это рискованно" - explain the risk
  whatCanYouDo: string; // "Что ты можешь делать" - suggest safe action

  // Metadata
  severity: 'high' | 'medium' | 'low';
  interventionMode: InterventionMode;
  suggestedAction: SoftControlAction;
  tone: 'simple' | 'normal' | 'detailed'; // Based on profile

  // For tracking
  context?: FullContext;
  confidence: number; // 0-1
}

export type SoftControlAction =
  | 'pause_and_confirm'
  | 'require_checklist'
  | 'suggest_help'
  | 'no_action';

/**
 * Risk Calculation Result
 */
export interface RiskAssessment {
  score: number; // 0-100
  level: 'low' | 'medium' | 'high';
  factors: string[]; // Reasons for the score
  profileAdjustedScore: number; // After applying profile multiplier
  shouldIntervene: boolean;
}
