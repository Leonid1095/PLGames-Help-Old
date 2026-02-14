/**
 * Centralized configuration for the extension
 */

// Determine API base URL based on environment
export const getApiBaseUrl = (): string => {
  // Check if we have a custom URL set in storage (for production)
  const customUrl = localStorage.getItem('api_base_url');
  if (customUrl) {
    return customUrl;
  }
  
  // Default to localhost for development
  return 'http://localhost:3000/api';
};

// Export as constant for convenience
export const API_BASE_URL = getApiBaseUrl();

// Configuration constants
export const CONFIG = {
  // API settings
  API_TIMEOUT: 5000, // 5 seconds
  API_RETRY_ATTEMPTS: 2,
  
  // Metrics settings
  METRICS_DEBOUNCE_MS: 2000, // 2 seconds
  
  // Pause settings
  DEFAULT_PAUSE_MINUTES: 30,
  
  // Storage keys
  STORAGE_KEYS: {
    USER_ID: 'user_id',
    EXTENSION_STATE: 'extensionState',
    STATISTICS: 'statistics',
    NOTIFICATIONS_ENABLED: 'notificationsEnabled',
    API_BASE_URL: 'api_base_url'
  }
} as const;
