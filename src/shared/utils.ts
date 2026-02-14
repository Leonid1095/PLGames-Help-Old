/**
 * Shared utility functions used across the extension
 */

import { API_BASE_URL, CONFIG } from './config';

/**
 * Get or create a unique user ID
 */
export function getUserId(): string {
  let userId = localStorage.getItem(CONFIG.STORAGE_KEYS.USER_ID);
  if (!userId) {
    userId = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem(CONFIG.STORAGE_KEYS.USER_ID, userId);
  }
  return userId;
}

/**
 * Debounce function to limit API calls
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  
  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };
    
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

/**
 * Safe fetch with timeout and error handling
 */
export async function safeFetch(
  url: string,
  options: RequestInit = {},
  timeout: number = CONFIG.API_TIMEOUT
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * Handle API errors gracefully
 */
export function handleApiError(error: any, context: string): void {
  console.warn(`⚠️ API Error in ${context}:`, error);
  // Could add telemetry here in the future
}

/**
 * Send metrics to backend with debouncing
 */
let metricsQueue: Record<string, any> = {};
let metricsTimer: NodeJS.Timeout | null = null;

export async function sendMetricsToBackend(metrics: Record<string, any>): Promise<void> {
  // Merge with queue
  Object.assign(metricsQueue, metrics);
  
  // Clear existing timer
  if (metricsTimer) {
    clearTimeout(metricsTimer);
  }
  
  // Set new timer to send after debounce period
  metricsTimer = setTimeout(async () => {
    try {
      const userId = getUserId();
      
      const payload = {
        ...metricsQueue
      };
      
      const response = await safeFetch(`${API_BASE_URL}/metrics/${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        console.warn(`Failed to send metrics: ${response.status}`);
      } else {
        console.log('✅ Metrics sent:', payload);
      }
      
      // Clear queue
      metricsQueue = {};
    } catch (err) {
      handleApiError(err, 'sendMetricsToBackend');
      // Don't throw - fail silently for metrics
    }
  }, CONFIG.METRICS_DEBOUNCE_MS);
}
