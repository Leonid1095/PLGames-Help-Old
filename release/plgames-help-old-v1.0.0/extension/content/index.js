// This file is responsible for content scripts that interact with web pages. 
// It detects dangerous actions, updates the website safety indicator, 
// and communicates with the background script.
import { sendMetricsToBackend, handleApiError } from '../shared/utils';
import { riskDetector } from './risk-detector.js';
import { proactiveAIMonitor } from './proactive-ai-monitor.js';
// Import CSS for notification bubbles
import './notification-bubble.css';
const domain = new URL(window.location.href).hostname;
// Log that content script loaded
console.log('🛡️ AI Safety Extension content script loaded on', domain);
// Initialize risk detector and proactive monitor
riskDetector.init();
proactiveAIMonitor.init();
/**
 * Send metrics to backend
 */
async function sendMetricsToBackendLocal(metricsUpdate) {
    try {
        const today = new Date().toISOString().split('T')[0];
        const payload = {
            date: today,
            ...metricsUpdate
        };
        await sendMetricsToBackend(payload);
    }
    catch (err) {
        handleApiError(err, 'sendMetricsToBackendLocal (content)');
        // Fail silently - extension should work offline too
    }
}
// Block ads and trackers
const blockAds = () => {
    const adPatterns = [
        'ad', 'ads', 'advertisement', 'banner', 'advert',
        'реклам', 'объявлени', 'баннер'
    ];
    // Block ad-related elements
    const elements = document.querySelectorAll('[class*="ad"], [id*="ad"], [data-ad-unit]');
    let blocked = 0;
    elements.forEach(el => {
        const classList = (el.className || '').toLowerCase();
        const idText = (el.id || '').toLowerCase();
        if (adPatterns.some(p => classList.includes(p) || idText.includes(p))) {
            el.style.display = 'none';
            blocked++;
        }
    });
    if (blocked > 0) {
        console.log(`🚫 Blocked ${blocked} ad elements`);
    }
};
// Show notification banner
const showNotification = async (message, type = 'info') => {
    // Check if notifications are enabled
    const result = await chrome.storage.sync.get(['notificationsEnabled']);
    const enabled = result.notificationsEnabled !== false; // true by default
    if (!enabled)
        return;
    const notification = document.createElement('div');
    notification.id = 'extension-notification';
    const colors = {
        info: '#2196F3',
        warning: '#FF9800',
        danger: '#F44336'
    };
    const icons = {
        info: 'ℹ️',
        warning: '⚠️',
        danger: '🚫'
    };
    notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${colors[type]};
    color: white;
    padding: 16px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 14px;
    max-width: 350px;
    animation: slideIn 0.3s ease-out;
  `;
    notification.innerHTML = `
    <div style="display: flex; gap: 12px; align-items: center;">
      <span style="font-size: 20px;">${icons[type]}</span>
      <div>
        <div>${message}</div>
        <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">Расширение "Безопасный интернет"</div>
      </div>
      <button style="
        background: rgba(255,255,255,0.2);
        border: none;
        color: white;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 4px;
        margin-left: auto;
      ">×</button>
    </div>
  `;
    document.body.appendChild(notification);
    // Close button
    notification.querySelector('button')?.addEventListener('click', () => {
        notification.remove();
    });
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.remove();
    }, 5000);
};
// Add animation
if (!document.querySelector('style[data-extension]')) {
    const style = document.createElement('style');
    style.setAttribute('data-extension', 'true');
    style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }
  `;
    document.head.appendChild(style);
}
// Show visual indicator that extension is running
const createExtensionIndicator = () => {
    const indicator = document.createElement('div');
    indicator.id = 'ai-safety-indicator';
    indicator.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: white;
    border: 2px solid #2196F3;
    border-radius: 8px;
    padding: 12px 16px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 12px;
    color: #333;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    z-index: 999999;
    cursor: pointer;
  `;
    indicator.innerHTML = '🛡️ Extension loaded';
    indicator.title = 'AI Safety Extension is active on this page';
    indicator.onclick = () => {
        chrome.runtime.sendMessage({
            type: 'OPEN_POPUP'
        });
    };
    document.body.appendChild(indicator);
    console.log('✓ Visual indicator added to page');
};
// Detect dangerous elements
const detectDangerousActions = () => {
    // Detect suspicious buttons
    const suspiciousPatterns = [
        'download', 'install', 'claim', 'get free', 'hurry', 'limited',
        'загрузить', 'скачать', 'получить', 'спешить', 'ограничено'
    ];
    const buttons = document.querySelectorAll('button, a[role="button"]');
    let foundDangerous = 0;
    buttons.forEach(btn => {
        const text = btn.textContent?.toLowerCase() || '';
        if (suspiciousPatterns.some(pattern => text.includes(pattern))) {
            const element = btn;
            element.style.border = '2px solid #FF9800';
            element.style.boxShadow = '0 0 8px rgba(255, 152, 0, 0.5)';
            foundDangerous++;
        }
    });
    if (foundDangerous > 0) {
        console.log(`⚠️ Found ${foundDangerous} suspicious buttons`);
        showNotification('Найдены подозрительные элементы на странице', 'warning');
        // Send warning metric to backend
        sendMetricsToBackendLocal({ warnings_shown: 1 });
    }
    console.log('✓ Dangerous actions check complete');
};
// Initialize content script
const init = async () => {
    try {
        // Create visual indicator
        if (document.body) {
            createExtensionIndicator();
            blockAds();
            detectDangerousActions();
        }
        else {
            document.addEventListener('DOMContentLoaded', () => {
                createExtensionIndicator();
                blockAds();
                detectDangerousActions();
            });
        }
        console.log('✓ Content script initialized');
    }
    catch (err) {
        console.error('Error initializing content script:', err);
    }
};
init();
