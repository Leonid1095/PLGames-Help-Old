/**
 * Soft Control Types - UI modals, pausing, confirmations
 */

export type SoftControlType = 'pause_and_confirm' | 'require_checklist' | 'countdown';

export interface PauseAndConfirmOptions {
  title: string;
  message: string;
  confirmText?: string; // "Continue" по умолчанию
  cancelText?: string; // "Cancel" по умолчанию
  timeoutSeconds?: number; // 30 по умолчанию
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface RequireChecklistOptions {
  title: string;
  message: string;
  items: ChecklistItem[];
  confirmText?: string; // "I understand" по умолчанию
  timeoutSeconds?: number;
}

export interface CountdownOptions {
  title: string;
  message: string;
  initialSeconds: number; // Usually 30
  onCountdownEnd: () => void;
}

/**
 * Result of soft control interaction
 */
export interface SoftControlResult {
  approved: boolean; // true = proceed, false = cancel
  reason: 'user_confirmed' | 'user_cancelled' | 'timeout';
  userResponses?: Record<string, any>;
  timeSpent: number; // milliseconds
}

/**
 * Hard boundaries - what soft control can NEVER do
 */
export const SOFT_CONTROL_RESTRICTIONS = {
  canAutoSubmitForms: false,
  canCancelPayments: false,
  canCloseTabs: false,
  canModifyPageContent: false,
  canBlockClicksCompletely: false,
  mustAlwaysShowUI: true,
  mustAlwaysLetUserDecide: true,
};
