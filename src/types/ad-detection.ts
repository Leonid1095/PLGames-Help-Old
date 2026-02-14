/**
 * Ad Detection & Neutralization Types
 */

export interface AdPattern {
  name: string;
  type: 'fakeDownload' | 'urgency' | 'fakeSystemAlert' | 'fakeButton' | 'maliciousLink';
  keywords: string[];
  minConfidence: number; // 0-1
}

export interface DetectedElement {
  element: HTMLElement;
  pattern: string; // Pattern name that matched
  confidence: number; // 0-1
  riskScore: number; // 0-100
  description: string;
}

export interface NeutralizationStrategy {
  action: 'hide' | 'fade' | 'warn' | 'replace_button';
  hideElement: boolean;
  opacityLevel?: number; // 0-1
  tooltipMessage?: string;
  replacementText?: string;
}

export const AD_PATTERNS: Record<string, AdPattern> = {
  fakeDownload: {
    name: 'Fake Download Button',
    type: 'fakeDownload',
    keywords: [
      'download',
      'install',
      'get',
      'claim',
      'start',
      'activate',
      'free download',
      'получить',
      'скачать',
    ],
    minConfidence: 0.6,
  },

  urgency: {
    name: 'Urgency Pattern',
    type: 'urgency',
    keywords: [
      'hurry',
      'limited time',
      'expires',
      'act now',
      'offer ends',
      'last chance',
      'срочно',
      'ограничено',
      'последний',
    ],
    minConfidence: 0.5,
  },

  fakeSystemAlert: {
    name: 'Fake System Alert',
    type: 'fakeSystemAlert',
    keywords: [
      'warning',
      'alert',
      'error',
      'virus',
      'infected',
      'security',
      'update required',
      'обновление',
      'вирус',
      'угроза',
    ],
    minConfidence: 0.7,
  },

  fakeButton: {
    name: 'Misleading Button',
    type: 'fakeButton',
    keywords: [
      'play',
      'watch',
      'view',
      'open',
      'start',
      'continue',
      'click here',
      'смотреть',
      'открыть',
      'начать',
    ],
    minConfidence: 0.6,
  },
};

/**
 * Neutralization strategies per profile
 */
export const NEUTRALIZATION_BY_PROFILE = {
  child: {
    action: 'hide',
    hideElement: true,
    opacityLevel: 0,
  },
  adult: {
    action: 'warn',
    hideElement: false,
    opacityLevel: 1,
    tooltipMessage: '⚠️ This button may be misleading',
  },
  senior: {
    action: 'fade',
    hideElement: false,
    opacityLevel: 0.5,
    tooltipMessage: 'This button is designed to trick people. Be careful.',
  },
};
