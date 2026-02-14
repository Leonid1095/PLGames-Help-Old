import { UserProfile } from './types';

export interface ProfileConfig {
  thresholds: {
    caution: number;
    danger: number;
  };
  features: {
    canDownload: boolean;             // Can download files at all?
    canPay: boolean;                  // Can make payments?
    strictAdBlocking: boolean;        // Hide all ads vs just intrusive
    requirePinForBypass: boolean;     // Need PIN to ignore warning?
    showChecklist: boolean;           // Show safety checklist?
    suggestAi: boolean;               // Suggest AI help?
  };
  aiTone: 'simple' | 'calm' | 'balanced'; // Prompt style
  ui: {
    showDetailedReasons: boolean;
    buttonSize: 'normal' | 'large';
    simplifiedLanguage: boolean;
  };
}

export const PROFILE_MATRIX: Record<UserProfile['profile_type'], ProfileConfig> = {
  child: {
    thresholds: {
      caution: 20,    // Very strict
      danger: 40,
    },
    features: {
      canDownload: false,              // Block downloads by default on risky sites
      canPay: false,                   // Block payments
      strictAdBlocking: true,          // Max ad blocking
      requirePinForBypass: true,       // Kid cannot bypass danger
      showChecklist: true,             // Force checklist
      suggestAi: false,                // AI might be too complex, or simple usage
    },
    aiTone: 'simple',                  // "Like a teacher"
    ui: {
      showDetailedReasons: false,      // Just "It's dangerous"
      buttonSize: 'large',
      simplifiedLanguage: true,
    },
  },

  adult: {
    thresholds: {
      caution: 40,
      danger: 70,
    },
    features: {
      canDownload: true,
      canPay: true,
      strictAdBlocking: false,
      requirePinForBypass: false,
      showChecklist: false,
      suggestAi: true,                 // Suggest AI for context
    },
    aiTone: 'balanced',                // "Professional assistant"
    ui: {
      showDetailedReasons: true,
      buttonSize: 'normal',
      simplifiedLanguage: false,
    },
  },

  senior: {
    thresholds: {
      caution: 30,    // More sensitive than adult
      danger: 60,
    },
    features: {
      canDownload: true,
      canPay: true,
      strictAdBlocking: true,          // Reduce noise/confusion
      requirePinForBypass: false,
      showChecklist: false,
      suggestAi: true,                 // "Ask for help"
    },
    aiTone: 'calm',                    // "Patient helper"
    ui: {
      showDetailedReasons: true,       // Explain clearly
      buttonSize: 'large',             // Accessible UI
      simplifiedLanguage: true,        // No jargon
    },
  },
};
