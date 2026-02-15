/**
 * Analytics module with user consent
 * Collects anonymous usage data to improve product quality
 */

export interface AnalyticsEvent {
  event: string;
  category: string;
  action: string;
  label?: string;
  value?: number;
  timestamp: number;
  userId: string;
  version: string;
}

export interface AnalyticsConsent {
  granted: boolean;
  timestamp: number;
  version: string;
}

const ANALYTICS_CONSENT_KEY = 'analytics_consent';
const ANALYTICS_QUEUE_KEY = 'analytics_queue';
const ANALYTICS_ENDPOINT = '/api/analytics';

/**
 * Check if user has granted analytics consent
 */
export async function hasAnalyticsConsent(): Promise<boolean> {
  try {
    const result = await chrome.storage.local.get(ANALYTICS_CONSENT_KEY);
    const consent = result[ANALYTICS_CONSENT_KEY] as AnalyticsConsent | undefined;
    return consent?.granted || false;
  } catch (err) {
    console.error('Failed to check analytics consent:', err);
    return false;
  }
}

/**
 * Request analytics consent from user
 */
export async function requestAnalyticsConsent(): Promise<boolean> {
  const hasConsent = await hasAnalyticsConsent();

  if (hasConsent) {
    return true;
  }

  // Check if user has already been asked
  const result = await chrome.storage.local.get(ANALYTICS_CONSENT_KEY);
  if (result[ANALYTICS_CONSENT_KEY]) {
    return false; // Already asked, denied
  }

  // Return false, UI will handle showing consent dialog
  return false;
}

/**
 * Set analytics consent
 */
export async function setAnalyticsConsent(granted: boolean): Promise<void> {
  const consent: AnalyticsConsent = {
    granted,
    timestamp: Date.now(),
    version: '1.0.0'
  };

  await chrome.storage.local.set({ [ANALYTICS_CONSENT_KEY]: consent });

  if (granted) {
    // Send queued events
    await sendQueuedEvents();
  } else {
    // Clear queue
    await chrome.storage.local.remove(ANALYTICS_QUEUE_KEY);
  }
}

/**
 * Track analytics event
 */
export async function trackEvent(
  category: string,
  action: string,
  label?: string,
  value?: number
): Promise<void> {
  const hasConsent = await hasAnalyticsConsent();

  if (!hasConsent) {
    // Queue event for later if consent is granted
    await queueEvent(category, action, label, value);
    return;
  }

  // Send event immediately
  await sendEvent(category, action, label, value);
}

/**
 * Queue event for later sending
 */
async function queueEvent(
  category: string,
  action: string,
  label?: string,
  value?: number
): Promise<void> {
  try {
    const result = await chrome.storage.local.get(ANALYTICS_QUEUE_KEY);
    const queue: AnalyticsEvent[] = (result[ANALYTICS_QUEUE_KEY] as AnalyticsEvent[]) || [];

    const event: AnalyticsEvent = {
      event: `${category}_${action}`,
      category,
      action,
      label,
      value,
      timestamp: Date.now(),
      userId: await getUserId(),
      version: '1.0.0'
    };

    queue.push(event);

    // Limit queue size
    if (queue.length > 100) {
      queue.shift();
    }

    await chrome.storage.local.set({ [ANALYTICS_QUEUE_KEY]: queue });
  } catch (err) {
    console.error('Failed to queue analytics event:', err);
  }
}

/**
 * Send event to backend
 */
async function sendEvent(
  category: string,
  action: string,
  label?: string,
  value?: number
): Promise<void> {
  try {
    const event: AnalyticsEvent = {
      event: `${category}_${action}`,
      category,
      action,
      label,
      value,
      timestamp: Date.now(),
      userId: await getUserId(),
      version: '1.0.0'
    };

    const API_BASE_URL = 'http://localhost:3000';

    await fetch(`${API_BASE_URL}${ANALYTICS_ENDPOINT}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(event)
    });
  } catch (err) {
    // Silently fail, analytics should not break the app
    console.debug('Failed to send analytics event:', err);
  }
}

/**
 * Send all queued events
 */
async function sendQueuedEvents(): Promise<void> {
  try {
    const result = await chrome.storage.local.get(ANALYTICS_QUEUE_KEY);
    const queue: AnalyticsEvent[] = (result[ANALYTICS_QUEUE_KEY] as AnalyticsEvent[]) || [];

    if (queue.length === 0) {
      return;
    }

    const API_BASE_URL = 'http://localhost:3000';

    // Send all events
    await fetch(`${API_BASE_URL}${ANALYTICS_ENDPOINT}/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ events: queue })
    });

    // Clear queue
    await chrome.storage.local.remove(ANALYTICS_QUEUE_KEY);
  } catch (err) {
    console.debug('Failed to send queued analytics events:', err);
  }
}

/**
 * Get or generate user ID
 */
async function getUserId(): Promise<string> {
  const USER_ID_KEY = 'user_id';

  try {
    const result = await chrome.storage.local.get(USER_ID_KEY);

    if (result[USER_ID_KEY]) {
      return result[USER_ID_KEY] as string;
    }

    // Generate new user ID
    const userId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    await chrome.storage.local.set({ [USER_ID_KEY]: userId });

    return userId;
  } catch (err) {
    console.error('Failed to get user ID:', err);
    return 'anonymous';
  }
}

/**
 * Track page view
 */
export async function trackPageView(page: string): Promise<void> {
  await trackEvent('Navigation', 'PageView', page);
}

/**
 * Track feature usage
 */
export async function trackFeatureUse(feature: string, details?: string): Promise<void> {
  await trackEvent('Feature', 'Use', feature, details ? 1 : undefined);
}

/**
 * Track error
 */
export async function trackError(error: string, details?: string): Promise<void> {
  await trackEvent('Error', error, details);
}

/**
 * Get analytics stats (for settings page)
 */
export async function getAnalyticsStats(): Promise<{
  consent: boolean;
  queuedEvents: number;
  userId: string;
}> {
  const consent = await hasAnalyticsConsent();
  const result = await chrome.storage.local.get(ANALYTICS_QUEUE_KEY);
  const queue: AnalyticsEvent[] = (result[ANALYTICS_QUEUE_KEY] as AnalyticsEvent[]) || [];
  const userId = await getUserId();

  return {
    consent,
    queuedEvents: queue.length,
    userId
  };
}
