/**
 * User Profile Types & Constants
 * Defines the 3 safety profiles: child, adult, senior
 */

export type UserProfile = 'child' | 'adult' | 'senior';

export interface UserProfileConfig {
  // Core profile type
  profile: UserProfile;

  // Warning behavior
  warningFrequency: 'high' | 'medium' | 'low';
  language: 'simple' | 'normal' | 'detailed';

  // Parental control
  requiresPin: boolean;
  parentalPin?: string;

  // Safety constraints
  autoBlockAds: boolean;
  maxDownloadsPerDay: number;
  riskThreshold: number; // 0-100

  // Metadata
  createdAt?: number;
  updatedAt?: number;
}

/**
 * Profile Templates - Default configurations per profile type
 */
export const PROFILE_TEMPLATES: Record<UserProfile, Partial<UserProfileConfig>> = {
  child: {
    profile: 'child',
    warningFrequency: 'high',
    language: 'simple',
    requiresPin: true,
    autoBlockAds: true,
    maxDownloadsPerDay: 5,
    riskThreshold: 40, // Low threshold - intervene early
  },

  adult: {
    profile: 'adult',
    warningFrequency: 'medium',
    language: 'normal',
    requiresPin: false,
    autoBlockAds: false,
    maxDownloadsPerDay: 50,
    riskThreshold: 70, // High threshold - let them decide
  },

  senior: {
    profile: 'senior',
    warningFrequency: 'high',
    language: 'detailed',
    requiresPin: false,
    autoBlockAds: true,
    maxDownloadsPerDay: 20,
    riskThreshold: 50, // Medium threshold
  },
};

/**
 * Safe defaults
 */
export const DEFAULT_PROFILE: UserProfileConfig = {
  profile: 'adult',
  warningFrequency: 'medium',
  language: 'normal',
  requiresPin: false,
  autoBlockAds: false,
  maxDownloadsPerDay: 50,
  riskThreshold: 70,
};

/**
 * Profile descriptions for UI
 */
export const PROFILE_DESCRIPTIONS: Record<UserProfile, string> = {
  child: 'Strict protection for children 3-12. Blocks risky content, shows simple explanations.',
  adult: 'Balanced approach for adults 13-65. Warns about risks, lets you decide.',
  senior: 'Enhanced support for seniors 65+. Detailed explanations, helps avoid scams.',
};

/**
 * Profile icons/emojis for UI
 */
export const PROFILE_ICONS: Record<UserProfile, string> = {
  child: '🧒',
  adult: '👨',
  senior: '👵',
};
