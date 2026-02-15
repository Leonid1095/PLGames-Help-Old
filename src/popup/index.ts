/**
 * Modern popup interface with toggle, statistics, and actions
 */

import { API_BASE_URL, CONFIG } from '../shared/config';
import { getUserId, safeFetch, handleApiError, sendMetricsToBackend } from '../shared/utils';
import type { Stats, ExtensionState, DomainCheckResponse, ReportResponse } from '../shared/types';
import { getCurrentProfile } from './profile-selector';
import { PROFILE_ICONS } from '../types/profiles';
import {
  hasAnalyticsConsent,
  setAnalyticsConsent,
  trackPageView,
  trackFeatureUse
} from '../shared/analytics';


// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  initPopup();
  setupEventListeners();
  loadStatistics();
  checkPauseStatus();
  displayCurrentProfile();

  // Show analytics consent if not yet decided
  setTimeout(() => showAnalyticsConsent(), 1000); // Delay to not interfere with initial load
});

/**
 * Initialize popup UI
 */
async function initPopup(): Promise<void> {
  try {
    // Get extension state
    const result = await chrome.storage.local.get(['extensionState']);
    const state: ExtensionState = (result.extensionState as ExtensionState) || { enabled: true, paused: false };

    // Update UI based on state
    const mainToggle = document.getElementById('mainToggle') as HTMLInputElement;
    const toggleLabel = document.getElementById('toggleLabel') as HTMLElement;

    if (mainToggle) {
      mainToggle.checked = state.enabled;
    }

    if (toggleLabel) {
      toggleLabel.textContent = state.enabled ? 'Защита включена' : 'Защита выключена';
    }

    // Apply disabled class if needed
    if (!state.enabled) {
      document.body.classList.add('disabled');
    }

    // Check current tab safety
    await checkCurrentSite();

  } catch (err) {
    console.error('Failed to initialize popup:', err);
  }
}

/**
 * Setup event listeners
 */
function setupEventListeners(): void {
  // Main toggle
  const mainToggle = document.getElementById('mainToggle') as HTMLInputElement;
  if (mainToggle) {
    mainToggle.addEventListener('change', handleToggleChange);
  }

  // Settings button
  const settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', async () => {
      try {
        console.log('Opening settings...');
        // Try using openOptionsPage first
        if (chrome.runtime.openOptionsPage) {
          await chrome.runtime.openOptionsPage();
        } else {
          // Fallback: open in new tab
          await chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
        }
      } catch (err) {
        console.error('Failed to open settings:', err);
        // Last resort: open in new tab
        chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
      }
    });
  }

  // Pause button
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) {
    pauseBtn.addEventListener('click', handlePause);
  }

  // Report button
  const reportBtn = document.getElementById('reportBtn');
  if (reportBtn) {
    reportBtn.addEventListener('click', handleReport);
  }

  // Check update button
  const checkUpdateBtn = document.getElementById('checkUpdateBtn');
  if (checkUpdateBtn) {
    checkUpdateBtn.addEventListener('click', handleCheckUpdate);
  }

  // Profile button
  const profileBtn = document.getElementById('profileBtn');
  if (profileBtn) {
    profileBtn.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }

  // AI Assistant button
  const aiAssistantBtn = document.getElementById('aiAssistantBtn');
  if (aiAssistantBtn) {
    aiAssistantBtn.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }

  // About link
  const aboutLink = document.getElementById('aboutLink');
  if (aboutLink) {
    aboutLink.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.runtime.openOptionsPage();
    });
  }
}

/**
 * Handle main toggle change
 */
async function handleToggleChange(event: Event): Promise<void> {
  const checkbox = event.target as HTMLInputElement;
  const enabled = checkbox.checked;
  const toggleLabel = document.getElementById('toggleLabel') as HTMLElement;

  // Update UI
  if (toggleLabel) {
    toggleLabel.textContent = enabled ? 'Защита включена' : 'Защита выключена';
  }

  if (enabled) {
    document.body.classList.remove('disabled');
  } else {
    document.body.classList.add('disabled');
  }

  // Save state
  const state: ExtensionState = { enabled, paused: false };
  await chrome.storage.local.set({ extensionState: state });

  // Notify background script
  chrome.runtime.sendMessage({ type: 'TOGGLE_PROTECTION', enabled });
}

/**
 * Handle pause button
 */
async function handlePause(): Promise<void> {
  const pauseTime = 30; // minutes
  const pauseUntil = Date.now() + pauseTime * 60 * 1000;

  // Save pause state
  const state: ExtensionState = { enabled: true, paused: true, pauseUntil };
  await chrome.storage.local.set({ extensionState: state });

  // Show pause banner
  const pauseTimer = document.getElementById('pauseTimer');
  const pauseTimeEl = document.getElementById('pauseTime');
  
  if (pauseTimer && pauseTimeEl) {
    pauseTimer.classList.add('active');
    pauseTimeEl.textContent = `${pauseTime} мин`;
  }

  // Set alarm to resume
  await chrome.alarms.create('resumeProtection', { delayInMinutes: pauseTime });

  // Notify background
  chrome.runtime.sendMessage({ type: 'PAUSE_PROTECTION', minutes: pauseTime });
}

/**
 * Handle report button
 */
async function handleReport(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url) {
      alert('Не удалось получить URL текущей страницы');
      return;
    }

    const reason = prompt('Выберите причину:\n1 - Подозрительные действия\n2 - Вредоносное ПО\n3 - Фишинг\n4 - Другое\n\nВведите номер:');
    
    if (!reason) return;

    const reasons: Record<string, string> = {
      '1': 'suspicious',
      '2': 'malware',
      '3': 'phishing',
      '4': 'other'
    };

    const note = prompt('Дополнительная информация (необязательно):');

    // Send report to backend
    try {
      const response = await fetch(`${API_BASE_URL}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: tab.url,
          reason: reasons[reason] || 'other',
          note: note || '',
          user_id: getUserId()
        })
      });

      if (response.ok) {
        const data = await response.json();
        alert('✓ Спасибо! Ваш отчёт отправлен и будет проверен модераторами.');
        
        // Update statistics
        await incrementStat('reportsCount');
      } else {
        throw new Error('Server error');
      }
    } catch (apiError) {
      console.error('Failed to send report to backend:', apiError);
      
      // Fallback: save locally
      chrome.runtime.sendMessage({
        type: 'REPORT_SITE',
        url: tab.url,
        reason: reasons[reason] || 'other',
        note: note || ''
      });

      // Update statistics
      await incrementStat('reportsCount');

      alert('✓ Спасибо! Ваш отчёт сохранён локально (сервер недоступен).');
    }
    
  } catch (err) {
    console.error('Failed to submit report:', err);
    alert('Ошибка при отправке отчёта');
  }
}

/**
 * Handle check update button
 */
async function handleCheckUpdate(): Promise<void> {
  try {
    const result = await chrome.runtime.requestUpdateCheck();
    
    if (result.status === 'update_available') {
      const reload = confirm(`Доступна новая версия ${result.version}. Обновить сейчас?`);
      if (reload) {
        chrome.runtime.reload();
      }
    } else if (result.status === 'no_update') {
      alert('У вас установлена последняя версия расширения');
    } else if (result.status === 'throttled') {
      alert('Проверка обновлений временно недоступна. Попробуйте позже.');
    }
  } catch (err) {
    console.error('Failed to check updates:', err);
    alert('Ошибка при проверке обновлений');
  }
}

/**
 * Check current site safety
 */
async function checkCurrentSite(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url) return;

    const statusIcon = document.getElementById('statusIcon');
    const statusText = document.getElementById('statusText');

    // Check if protection is enabled
    const result = await chrome.storage.local.get(['extensionState']);
    const state: ExtensionState = (result.extensionState as ExtensionState) || { enabled: true, paused: false };

    // If protection is disabled
    if (!state.enabled) {
      if (statusIcon) statusIcon.textContent = '⭕';
      if (statusText) statusText.textContent = 'Защита выключена';
      return;
    }

    // Check domain via backend API
    const url = new URL(tab.url);
    const domain = url.hostname;

    try {
      const response = await safeFetch(`${API_BASE_URL}/check-domain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain })
      });

      if (response.ok) {
        const data: DomainCheckResponse = await response.json();
        
        if (statusIcon) {
          if (data.reputation === 'danger') {
            statusIcon.textContent = '🔴';
            if (statusText) statusText.textContent = 'Опасный сайт!';
            await incrementStat('warningCount');
          } else if (data.reputation === 'warning') {
            statusIcon.textContent = '🟡';
            if (statusText) statusText.textContent = 'Будьте осторожны';
            await incrementStat('warningCount');
          } else {
            statusIcon.textContent = '🟢';
            if (statusText) statusText.textContent = 'Всё в порядке';
          }
        }
      } else {
        // Fallback to local check
        if (statusIcon) statusIcon.textContent = '🟢';
        if (statusText) statusText.textContent = 'Всё в порядке';
      }
    } catch (apiError) {
      handleApiError(apiError, 'checkCurrentSite');
      // Fallback to simple local check
      if (statusIcon) statusIcon.textContent = '🟢';
      if (statusText) statusText.textContent = 'Всё в порядке (offline)';
    }

    // Update statistics
    await incrementStat('sitesChecked');

    // You can add more sophisticated checks here
    // For now, just check for common patterns
    const suspiciousPatterns = [
      /free.*download/i,
      /win.*prize/i,
      /click.*here/i,
      /urgent.*update/i
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(url.href)) {
        if (statusIcon) statusIcon.textContent = '🟡';
        if (statusText) statusText.textContent = 'Будьте осторожны';
        await incrementStat('warningCount');
        break;
      }
    }

  } catch (err) {
    console.error('Failed to check site:', err);
  }
}

/**
 * Load statistics
 */
async function loadStatistics(): Promise<void> {
  try {
    const today = new Date().toISOString().split('T')[0];
    const result = await chrome.storage.local.get(['statistics']);
    
    let stats: Stats = (result.statistics as Stats) || {
      blockedCount: 0,
      warningCount: 0,
      sitesChecked: 0,
      reportsCount: 0,
      date: today
    };

    // Reset if new day
    if (stats.date !== today) {
      stats = {
        blockedCount: 0,
        warningCount: 0,
        sitesChecked: 0,
        reportsCount: 0,
        date: today
      };
      await chrome.storage.local.set({ statistics: stats });
    }

    // Update UI
    updateStatisticsUI(stats);

  } catch (err) {
    console.error('Failed to load statistics:', err);
  }
}

/**
 * Update statistics in UI
 */
function updateStatisticsUI(stats: Stats): void {
  const blockedCount = document.getElementById('blockedCount');
  const warningCount = document.getElementById('warningCount');
  const sitesChecked = document.getElementById('sitesChecked');
  const reportsCount = document.getElementById('reportsCount');

  if (blockedCount) blockedCount.textContent = stats.blockedCount.toString();
  if (warningCount) warningCount.textContent = stats.warningCount.toString();
  if (sitesChecked) sitesChecked.textContent = stats.sitesChecked.toString();
  if (reportsCount) reportsCount.textContent = stats.reportsCount.toString();
}

/**
 * Increment a statistic
 */
async function incrementStat(key: keyof Omit<Stats, 'date'>): Promise<void> {
  try {
    const today = new Date().toISOString().split('T')[0];
    const result = await chrome.storage.local.get(['statistics']);
    
    let stats: Stats = (result.statistics as Stats) || {
      blockedCount: 0,
      warningCount: 0,
      sitesChecked: 0,
      reportsCount: 0,
      date: today
    };

    // Reset if new day
    if (stats.date !== today) {
      stats = {
        blockedCount: 0,
        warningCount: 0,
        sitesChecked: 0,
        reportsCount: 0,
        date: today
      };
    }

    // Increment
    stats[key]++;
    
    await chrome.storage.local.set({ statistics: stats });
    updateStatisticsUI(stats);

    // Send metrics to backend in real-time with debouncing
    await sendMetricsToBackendLocal(stats);

  } catch (err) {
    console.error('Failed to increment stat:', err);
  }
}

/**
 * Send metrics to backend API
 */
async function sendMetricsToBackendLocal(stats: Stats): Promise<void> {
  try {
    const userId = getUserId();
    
    // Map local stats to backend metrics
    const metricsPayload = {
      date: stats.date,
      warnings_shown: stats.warningCount,
      warnings_accepted: 0,  // Will be tracked when user dismisses warnings
      warnings_ignored: 0,
      ai_interventions: 0,
      prevented_downloads: stats.blockedCount,
      prevented_payments: 0
    };

    // Use shared utility with debouncing
    await sendMetricsToBackend(metricsPayload);
  } catch (err) {
    handleApiError(err, 'sendMetricsToBackendLocal');
  }
}

/**
 * Check if protection is paused
 */
async function checkPauseStatus(): Promise<void> {
  try {
    const result = await chrome.storage.local.get(['extensionState']);
    const state: ExtensionState = (result.extensionState as ExtensionState) || { enabled: true, paused: false };

    if (state.paused && state.pauseUntil) {
      const now = Date.now();
      
      if (now < state.pauseUntil) {
        // Still paused
        const remainingMs = state.pauseUntil - now;
        const remainingMin = Math.ceil(remainingMs / 60000);
        
        const pauseTimer = document.getElementById('pauseTimer');
        const pauseTimeEl = document.getElementById('pauseTime');
        
        if (pauseTimer && pauseTimeEl) {
          pauseTimer.classList.add('active');
          pauseTimeEl.textContent = `${remainingMin} мин`;
        }
      } else {
        // Pause expired, resume
        state.paused = false;
        delete state.pauseUntil;
        await chrome.storage.local.set({ extensionState: state });
      }
    }
  } catch (err) {
    console.error('Failed to check pause status:', err);
  }
}

/**
 * Display current user profile
 */
async function displayCurrentProfile(): Promise<void> {
  try {
    const profile = await getCurrentProfile();
    const profileBtn = document.getElementById('profileBtn');
    
    if (profileBtn && profile) {
      const icon = PROFILE_ICONS[profile];
      const names = {
        child: 'Ребёнок',
        adult: 'Взрослый',
        senior: 'Пожилой'
      };
      
      profileBtn.innerHTML = `${icon} ${names[profile]}`;
      profileBtn.title = 'Сменить профиль';
    }
  } catch (err) {
    console.error('Failed to display profile:', err);
  }
}

/**
 * Show analytics consent dialog
 */
async function showAnalyticsConsent(): Promise<void> {
  const hasConsent = await hasAnalyticsConsent();

  if (hasConsent !== null) {
    // User already made a decision
    if (hasConsent) {
      await trackPageView('popup');
    }
    return;
  }

  // Create consent dialog
  const dialog = document.createElement('div');
  dialog.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
  `;

  dialog.innerHTML = `
    <div style="
      background: white;
      padding: 24px;
      border-radius: 12px;
      max-width: 320px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
    ">
      <h3 style="margin: 0 0 12px 0; font-size: 18px; color: #2c3e50;">
        📊 Помогите улучшить продукт
      </h3>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5; color: #555;">
        Разрешите собирать анонимные данные об использовании для улучшения качества продукта?
      </p>
      <p style="margin: 0 0 20px 0; font-size: 12px; color: #999;">
        Мы не собираем личные данные. Только статистика использования функций.
      </p>
      <div style="display: flex; gap: 8px;">
        <button id="analyticsAccept" style="
          flex: 1;
          padding: 10px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        ">Разрешить</button>
        <button id="analyticsDecline" style="
          flex: 1;
          padding: 10px;
          background: #e0e0e0;
          color: #555;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        ">Отказаться</button>
      </div>
    </div>
  `;

  document.body.appendChild(dialog);

  // Handle accept
  const acceptBtn = dialog.querySelector('#analyticsAccept');
  acceptBtn?.addEventListener('click', async () => {
    await setAnalyticsConsent(true);
    await trackPageView('popup');
    await trackFeatureUse('Analytics', 'Consent Granted');
    dialog.remove();
  });

  // Handle decline
  const declineBtn = dialog.querySelector('#analyticsDecline');
  declineBtn?.addEventListener('click', async () => {
    await setAnalyticsConsent(false);
    dialog.remove();
  });
}

// Make this file a module to avoid naming conflicts
export {};