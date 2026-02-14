/**
 * Shared utility functions used across the extension
 */
import { API_BASE_URL, CONFIG } from './config';
/**
 * Get or create a unique user ID
 */
export function getUserId() {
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
export function debounce(func, wait) {
    let timeout = null;
    return function executedFunction(...args) {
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
export async function safeFetch(url, options = {}, timeout = CONFIG.API_TIMEOUT) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        return response;
    }
    catch (error) {
        clearTimeout(timeoutId);
        throw error;
    }
}
/**
 * Handle API errors gracefully
 */
export function handleApiError(error, context) {
    console.warn(`⚠️ API Error in ${context}:`, error);
    // Could add telemetry here in the future
}
/**
 * Send metrics to backend with debouncing
 */
let metricsQueue = {};
let metricsTimer = null;
export async function sendMetricsToBackend(metrics) {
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
            }
            else {
                console.log('✅ Metrics sent:', payload);
            }
            // Clear queue
            metricsQueue = {};
        }
        catch (err) {
            handleApiError(err, 'sendMetricsToBackend');
            // Don't throw - fail silently for metrics
        }
    }, CONFIG.METRICS_DEBOUNCE_MS);
}
