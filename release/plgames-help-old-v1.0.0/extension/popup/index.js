/**
 * Modern popup interface with toggle, statistics, and actions
 */
import { API_BASE_URL } from '../shared/config';
import { getUserId, safeFetch, handleApiError, sendMetricsToBackend } from '../shared/utils';
import { getCurrentProfile } from './profile-selector';
import { PROFILE_ICONS } from '../types/profiles';
// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
    initPopup();
    setupEventListeners();
    loadStatistics();
    checkPauseStatus();
    displayCurrentProfile();
});
/**
 * Initialize popup UI
 */
async function initPopup() {
    try {
        // Get extension state
        const result = await chrome.storage.local.get(['extensionState']);
        const state = result.extensionState || { enabled: true, paused: false };
        // Update UI based on state
        const mainToggle = document.getElementById('mainToggle');
        const toggleLabel = document.getElementById('toggleLabel');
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
    }
    catch (err) {
        console.error('Failed to initialize popup:', err);
    }
}
/**
 * Setup event listeners
 */
function setupEventListeners() {
    // Main toggle
    const mainToggle = document.getElementById('mainToggle');
    if (mainToggle) {
        mainToggle.addEventListener('change', handleToggleChange);
    }
    // Settings button
    const settingsBtn = document.getElementById('settingsBtn');
    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            chrome.runtime.openOptionsPage();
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
async function handleToggleChange(event) {
    const checkbox = event.target;
    const enabled = checkbox.checked;
    const toggleLabel = document.getElementById('toggleLabel');
    // Update UI
    if (toggleLabel) {
        toggleLabel.textContent = enabled ? 'Защита включена' : 'Защита выключена';
    }
    if (enabled) {
        document.body.classList.remove('disabled');
    }
    else {
        document.body.classList.add('disabled');
    }
    // Save state
    const state = { enabled, paused: false };
    await chrome.storage.local.set({ extensionState: state });
    // Notify background script
    chrome.runtime.sendMessage({ type: 'TOGGLE_PROTECTION', enabled });
}
/**
 * Handle pause button
 */
async function handlePause() {
    const pauseTime = 30; // minutes
    const pauseUntil = Date.now() + pauseTime * 60 * 1000;
    // Save pause state
    const state = { enabled: true, paused: true, pauseUntil };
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
async function handleReport() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab.url) {
            alert('Не удалось получить URL текущей страницы');
            return;
        }
        const reason = prompt('Выберите причину:\n1 - Подозрительные действия\n2 - Вредоносное ПО\n3 - Фишинг\n4 - Другое\n\nВведите номер:');
        if (!reason)
            return;
        const reasons = {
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
            }
            else {
                throw new Error('Server error');
            }
        }
        catch (apiError) {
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
    }
    catch (err) {
        console.error('Failed to submit report:', err);
        alert('Ошибка при отправке отчёта');
    }
}
/**
 * Handle check update button
 */
async function handleCheckUpdate() {
    try {
        const result = await chrome.runtime.requestUpdateCheck();
        if (result.status === 'update_available') {
            const reload = confirm(`Доступна новая версия ${result.version}. Обновить сейчас?`);
            if (reload) {
                chrome.runtime.reload();
            }
        }
        else if (result.status === 'no_update') {
            alert('У вас установлена последняя версия расширения');
        }
        else if (result.status === 'throttled') {
            alert('Проверка обновлений временно недоступна. Попробуйте позже.');
        }
    }
    catch (err) {
        console.error('Failed to check updates:', err);
        alert('Ошибка при проверке обновлений');
    }
}
/**
 * Check current site safety
 */
async function checkCurrentSite() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab.url)
            return;
        const statusIcon = document.getElementById('statusIcon');
        const statusText = document.getElementById('statusText');
        // Check if protection is enabled
        const result = await chrome.storage.local.get(['extensionState']);
        const state = result.extensionState || { enabled: true, paused: false };
        // If protection is disabled
        if (!state.enabled) {
            if (statusIcon)
                statusIcon.textContent = '⭕';
            if (statusText)
                statusText.textContent = 'Защита выключена';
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
                const data = await response.json();
                if (statusIcon) {
                    if (data.reputation === 'danger') {
                        statusIcon.textContent = '🔴';
                        if (statusText)
                            statusText.textContent = 'Опасный сайт!';
                        await incrementStat('warningCount');
                    }
                    else if (data.reputation === 'warning') {
                        statusIcon.textContent = '🟡';
                        if (statusText)
                            statusText.textContent = 'Будьте осторожны';
                        await incrementStat('warningCount');
                    }
                    else {
                        statusIcon.textContent = '🟢';
                        if (statusText)
                            statusText.textContent = 'Всё в порядке';
                    }
                }
            }
            else {
                // Fallback to local check
                if (statusIcon)
                    statusIcon.textContent = '🟢';
                if (statusText)
                    statusText.textContent = 'Всё в порядке';
            }
        }
        catch (apiError) {
            handleApiError(apiError, 'checkCurrentSite');
            // Fallback to simple local check
            if (statusIcon)
                statusIcon.textContent = '🟢';
            if (statusText)
                statusText.textContent = 'Всё в порядке (offline)';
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
                if (statusIcon)
                    statusIcon.textContent = '🟡';
                if (statusText)
                    statusText.textContent = 'Будьте осторожны';
                await incrementStat('warningCount');
                break;
            }
        }
    }
    catch (err) {
        console.error('Failed to check site:', err);
    }
}
/**
 * Load statistics
 */
async function loadStatistics() {
    try {
        const today = new Date().toISOString().split('T')[0];
        const result = await chrome.storage.local.get(['statistics']);
        let stats = result.statistics || {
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
    }
    catch (err) {
        console.error('Failed to load statistics:', err);
    }
}
/**
 * Update statistics in UI
 */
function updateStatisticsUI(stats) {
    const blockedCount = document.getElementById('blockedCount');
    const warningCount = document.getElementById('warningCount');
    const sitesChecked = document.getElementById('sitesChecked');
    const reportsCount = document.getElementById('reportsCount');
    if (blockedCount)
        blockedCount.textContent = stats.blockedCount.toString();
    if (warningCount)
        warningCount.textContent = stats.warningCount.toString();
    if (sitesChecked)
        sitesChecked.textContent = stats.sitesChecked.toString();
    if (reportsCount)
        reportsCount.textContent = stats.reportsCount.toString();
}
/**
 * Increment a statistic
 */
async function incrementStat(key) {
    try {
        const today = new Date().toISOString().split('T')[0];
        const result = await chrome.storage.local.get(['statistics']);
        let stats = result.statistics || {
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
    }
    catch (err) {
        console.error('Failed to increment stat:', err);
    }
}
/**
 * Send metrics to backend API
 */
async function sendMetricsToBackendLocal(stats) {
    try {
        const userId = getUserId();
        // Map local stats to backend metrics
        const metricsPayload = {
            date: stats.date,
            warnings_shown: stats.warningCount,
            warnings_accepted: 0,
            warnings_ignored: 0,
            ai_interventions: 0,
            prevented_downloads: stats.blockedCount,
            prevented_payments: 0
        };
        // Use shared utility with debouncing
        await sendMetricsToBackend(metricsPayload);
    }
    catch (err) {
        handleApiError(err, 'sendMetricsToBackendLocal');
    }
}
/**
 * Check if protection is paused
 */
async function checkPauseStatus() {
    try {
        const result = await chrome.storage.local.get(['extensionState']);
        const state = result.extensionState || { enabled: true, paused: false };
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
            }
            else {
                // Pause expired, resume
                state.paused = false;
                delete state.pauseUntil;
                await chrome.storage.local.set({ extensionState: state });
            }
        }
    }
    catch (err) {
        console.error('Failed to check pause status:', err);
    }
}
/**
 * Display current user profile
 */
async function displayCurrentProfile() {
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
    }
    catch (err) {
        console.error('Failed to display profile:', err);
    }
}
