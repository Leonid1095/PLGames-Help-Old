/**
 * Options Page - Settings for AI Safety Extension
 */

import { API_BASE_URL } from '../shared/config';
import { getUserId, safeFetch, handleApiError } from '../shared/utils';
import type { AiChatResponse } from '../shared/types';

interface Settings {
  featureEnabled: boolean;
  subscription: string;
}

const settings: Settings = {
  featureEnabled: true,
  subscription: '',
};

// Load settings from chrome storage
const loadSettings = async () => {
  const stored = await chrome.storage.sync.get(['featureEnabled', 'subscription']);
  if (stored.featureEnabled !== undefined) {
    settings.featureEnabled = stored.featureEnabled as boolean;
  }
  if (stored.subscription !== undefined) {
    settings.subscription = stored.subscription as string;
  }
  renderSettings();
};

// Render settings UI
const renderSettings = () => {
  const container = document.getElementById('content');
  if (!container) return;
  
  // Get notification settings
  chrome.storage.sync.get(['notificationsEnabled'], (result) => {
    const notificationsEnabled = result.notificationsEnabled !== false;
    
    container.innerHTML = `
      <div style="padding: 20px; max-width: 800px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
        <h1>🛡️ Безопасный интернет - Настройки</h1>
        
        <!-- AI Assistant Section -->
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 12px; color: white; margin: 20px 0;">
          <h2 style="margin: 0 0 15px 0;">🤖 AI Помощник</h2>
          <div style="background: rgba(255,255,255,0.1); border-radius: 8px; padding: 15px; margin-bottom: 15px; max-height: 400px; overflow-y: auto;" id="chatHistory">
            <div style="text-align: center; padding: 20px; opacity: 0.7;">
              Задайте вопрос о безопасности в интернете
            </div>
          </div>
          <div style="display: flex; gap: 10px;">
            <input 
              type="text" 
              id="aiQuestion" 
              placeholder="Например: Безопасен ли этот сайт?"
              style="flex: 1; padding: 12px; border: none; border-radius: 6px; font-size: 14px;"
              onkeypress="if(event.key === 'Enter') askAI()"
            />
            <button onclick="askAI()" style="padding: 12px 24px; background: white; color: #667eea; border: none; border-radius: 6px; font-weight: 600; cursor: pointer;">
              Отправить
            </button>
          </div>
        </div>
        
        <h3 style="margin-top: 24px; margin-bottom: 12px;">🔔 Уведомления</h3>
        <label style="display: flex; align-items: center; gap: 12px; cursor: pointer;">
          <input 
            type="checkbox" 
            id="notificationsEnabled" 
            ${notificationsEnabled ? 'checked' : ''}
            style="width: 18px; height: 18px; cursor: pointer;"
          />
          <span>Показывать уведомления о подозрительных сайтах</span>
        </label>
        <p style="color: #666; font-size: 13px; margin-left: 30px; margin-top: 8px;">
          Если включено, расширение будет показывать выноски при обнаружении опасных элементов
        </p>
        <br />
        
        <h3 style="margin-top: 24px; margin-bottom: 12px;">⛔ Блокировка</h3>
        <label style="display: flex; align-items: center; gap: 12px; cursor: pointer;">
          <input 
            type="checkbox" 
            id="featureEnabled" 
            ${settings.featureEnabled ? 'checked' : ''}
            style="width: 18px; height: 18px; cursor: pointer;"
          />
          <span>Блокировать рекламу и трекеры</span>
        </label>
        <p style="color: #666; font-size: 13px; margin-left: 30px; margin-top: 8px;">
          Скрывает рекламные элементы на веб-сайтах
        </p>
        <br />
        
        <h3 style="margin-top: 24px; margin-bottom: 12px;">🔑 Подписка</h3>
        <label>
          Ключ подписки (необязательно):
          <br />
          <input 
            type="text" 
            id="subscription" 
            value="${settings.subscription}"
            style="width: 300px; padding: 8px; margin-top: 8px; border: 1px solid #ddd; border-radius: 4px;"
            placeholder="Введите ключ подписки"
          />
        </label>
        <br /><br />
        
        <button id="saveBtn" style="padding: 10px 20px; background: #667eea; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: 600; font-size: 14px;">
          ✓ Сохранить настройки
        </button>
        <span id="saveStatus" style="margin-left: 10px; color: green; font-weight: 600;"></span>
      </div>
    `;
    
    // Attach event listeners
    document.getElementById('featureEnabled')?.addEventListener('change', (e: any) => {
      settings.featureEnabled = e.target.checked;
    });
    
    document.getElementById('notificationsEnabled')?.addEventListener('change', (e: any) => {
      chrome.storage.sync.set({ notificationsEnabled: e.target.checked });
    });
    
    document.getElementById('subscription')?.addEventListener('input', (e: any) => {
      settings.subscription = e.target.value;
    });
    
    document.getElementById('saveBtn')?.addEventListener('click', saveSettings);
    
    // Make askAI function global
    (window as any).askAI = askAI;
  });
};

// AI Assistant function
async function askAI() {
  const input = document.getElementById('aiQuestion') as HTMLInputElement;
  const chatHistory = document.getElementById('chatHistory');
  
  if (!input || !chatHistory) return;
  
  const question = input.value.trim();
  if (!question) return;
  
  // Clear input
  input.value = '';
  
  // Add user message
  const userMsg = document.createElement('div');
  userMsg.style.cssText = 'background: rgba(255,255,255,0.2); padding: 12px; border-radius: 8px; margin-bottom: 10px;';
  userMsg.innerHTML = `<strong>Вы:</strong> ${question}`;
  chatHistory.appendChild(userMsg);
  
  // Add loading
  const loadingMsg = document.createElement('div');
  loadingMsg.id = 'loading';
  loadingMsg.style.cssText = 'background: rgba(255,255,255,0.15); padding: 12px; border-radius: 8px; margin-bottom: 10px;';
  loadingMsg.innerHTML = `<strong>AI:</strong> Думаю...`;
  chatHistory.appendChild(loadingMsg);
  
  // Scroll to bottom
  chatHistory.scrollTop = chatHistory.scrollHeight;
  
  try {
    const response = await safeFetch(`${API_BASE_URL}/ai-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: question,
        user_id: getUserId()
      })
    });
    
    if (response.ok) {
      const data: AiChatResponse = await response.json();
      loadingMsg.innerHTML = `<strong>AI:</strong> ${data.response}`;
      
      if (data.is_mock) {
        loadingMsg.innerHTML += '<br><small style="opacity: 0.7;">(Чтобы AI помощник работал, настройте OPENAI_API_KEY в backend/.env)</small>';
      }
    } else {
      throw new Error('API error');
    }
  } catch (error) {
    handleApiError(error, 'askAI');
    loadingMsg.innerHTML = `<strong>AI:</strong> Извините, сервер временно недоступен. Попробуйте позже.`;
  }
  
  // Scroll to bottom
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

// Save settings to chrome storage
const saveSettings = async () => {
  await chrome.storage.sync.set(settings);
  const status = document.getElementById('saveStatus');
  if (status) {
    status.textContent = '✓ Settings saved!';
    setTimeout(() => {
      status.textContent = '';
    }, 2000);
  }
  console.log('✓ Settings saved:', settings);
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  console.log('Options page loaded');
  loadSettings();
});

// Make this file a module to avoid naming conflicts
export {};