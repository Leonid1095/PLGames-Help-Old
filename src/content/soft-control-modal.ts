/**
 * Soft Control Modals
 * Interactive modals for different intervention types
 */

import type { UserProfile } from '../types/profiles';

export type SoftControlType = 'pause-confirm' | 'checklist' | 'countdown';

interface SoftControlOptions {
  type: SoftControlType;
  title: string;
  message: string;
  profile: UserProfile;
  countdownSeconds?: number;
  checklistItems?: string[];
  onContinue?: () => void;
  onCancel?: () => void;
}

/**
 * Show soft control modal
 */
export function showSoftControl(options: SoftControlOptions): void {
  const modal = createModal(options);
  document.body.appendChild(modal);

  // Animate in
  requestAnimationFrame(() => {
    modal.classList.add('visible');
  });
}

/**
 * Create modal element
 */
function createModal(options: SoftControlOptions): HTMLDivElement {
  const overlay = document.createElement('div');
  overlay.className = 'soft-control-overlay';

  const modal = document.createElement('div');
  modal.className = `soft-control-modal soft-control-${options.type}`;

  switch (options.type) {
    case 'pause-confirm':
      modal.innerHTML = createPauseConfirmContent(options);
      setupPauseConfirmListeners(modal, options);
      break;

    case 'checklist':
      modal.innerHTML = createChecklistContent(options);
      setupChecklistListeners(modal, options);
      break;

    case 'countdown':
      modal.innerHTML = createCountdownContent(options);
      setupCountdownListeners(modal, options);
      break;
  }

  overlay.appendChild(modal);
  return overlay;
}

/**
 * Create Pause & Confirm modal content
 */
function createPauseConfirmContent(options: SoftControlOptions): string {
  return `
    <div class="modal-header">
      <h2>⏸️ ${options.title}</h2>
    </div>
    <div class="modal-body">
      <p class="modal-message">${options.message}</p>
      <div class="pause-reflection">
        <p class="reflection-prompt">Прежде чем продолжить, подумайте:</p>
        <ul class="reflection-list">
          <li>Вы уверены, что это безопасно?</li>
          <li>Вы доверяете этому сайту?</li>
          <li>Вам действительно это нужно?</li>
        </ul>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-cancel" data-action="cancel">
        ❌ Отменить
      </button>
      <button class="btn btn-continue" data-action="continue">
        ✓ Я подумал, продолжить
      </button>
    </div>
  `;
}

/**
 * Create Checklist modal content
 */
function createChecklistContent(options: SoftControlOptions): string {
  const items = options.checklistItems || [
    'Я спросил разрешения у взрослых',
    'Я проверил, что это безопасный сайт',
    'Я понимаю, что делаю'
  ];

  return `
    <div class="modal-header">
      <h2>📋 ${options.title}</h2>
    </div>
    <div class="modal-body">
      <p class="modal-message">${options.message}</p>
      <div class="checklist">
        <p class="checklist-prompt">Отметь все пункты, чтобы продолжить:</p>
        <div class="checklist-items">
          ${items.map((item, i) => `
            <label class="checklist-item">
              <input type="checkbox" data-index="${i}" />
              <span>${item}</span>
            </label>
          `).join('')}
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-cancel" data-action="cancel">
        ❌ Отменить
      </button>
      <button class="btn btn-continue" data-action="continue" disabled>
        ✓ Продолжить
      </button>
    </div>
  `;
}

/**
 * Create Countdown modal content
 */
function createCountdownContent(options: SoftControlOptions): string {
  const seconds = options.countdownSeconds || 5;

  return `
    <div class="modal-header">
      <h2>⏱️ ${options.title}</h2>
    </div>
    <div class="modal-body">
      <p class="modal-message">${options.message}</p>
      <div class="countdown-display">
        <div class="countdown-number" data-seconds="${seconds}">${seconds}</div>
        <p class="countdown-label">секунд до продолжения</p>
      </div>
      <div class="countdown-bar">
        <div class="countdown-progress" style="animation-duration: ${seconds}s"></div>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-cancel" data-action="cancel">
        ❌ Отменить
      </button>
      <button class="btn btn-continue" data-action="continue" disabled>
        ⏳ Подождите...
      </button>
    </div>
  `;
}

/**
 * Setup Pause & Confirm listeners
 */
function setupPauseConfirmListeners(modal: HTMLElement, options: SoftControlOptions): void {
  const overlay = modal.closest('.soft-control-overlay') as HTMLElement;

  modal.querySelector('[data-action="continue"]')?.addEventListener('click', () => {
    options.onContinue?.();
    closeModal(overlay);
  });

  modal.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
    options.onCancel?.();
    closeModal(overlay);
  });
}

/**
 * Setup Checklist listeners
 */
function setupChecklistListeners(modal: HTMLElement, options: SoftControlOptions): void {
  const overlay = modal.closest('.soft-control-overlay') as HTMLElement;
  const continueBtn = modal.querySelector('[data-action="continue"]') as HTMLButtonElement;
  const checkboxes = modal.querySelectorAll('input[type="checkbox"]');

  // Update continue button state
  const updateContinueButton = () => {
    const allChecked = Array.from(checkboxes).every(cb => (cb as HTMLInputElement).checked);
    if (continueBtn) {
      continueBtn.disabled = !allChecked;
      if (allChecked) {
        continueBtn.classList.add('enabled');
      } else {
        continueBtn.classList.remove('enabled');
      }
    }
  };

  checkboxes.forEach(cb => {
    cb.addEventListener('change', updateContinueButton);
  });

  continueBtn?.addEventListener('click', () => {
    if (!continueBtn.disabled) {
      options.onContinue?.();
      closeModal(overlay);
    }
  });

  modal.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
    options.onCancel?.();
    closeModal(overlay);
  });
}

/**
 * Setup Countdown listeners
 */
function setupCountdownListeners(modal: HTMLElement, options: SoftControlOptions): void {
  const overlay = modal.closest('.soft-control-overlay') as HTMLElement;
  const continueBtn = modal.querySelector('[data-action="continue"]') as HTMLButtonElement;
  const countdownNumber = modal.querySelector('.countdown-number') as HTMLElement;
  
  let seconds = options.countdownSeconds || 5;

  // Countdown timer
  const interval = setInterval(() => {
    seconds--;
    if (countdownNumber) {
      countdownNumber.textContent = seconds.toString();
    }

    if (seconds <= 0) {
      clearInterval(interval);
      if (continueBtn) {
        continueBtn.disabled = false;
        continueBtn.textContent = '✓ Продолжить';
        continueBtn.classList.add('enabled');
      }
    }
  }, 1000);

  continueBtn?.addEventListener('click', () => {
    if (!continueBtn.disabled) {
      clearInterval(interval);
      options.onContinue?.();
      closeModal(overlay);
    }
  });

  modal.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
    clearInterval(interval);
    options.onCancel?.();
    closeModal(overlay);
  });
}

/**
 * Close modal
 */
function closeModal(overlay: HTMLElement): void {
  overlay.classList.remove('visible');
  setTimeout(() => {
    overlay.remove();
  }, 300);
}

/**
 * Inject soft control styles
 */
export function injectSoftControlStyles(): void {
  if (document.getElementById('soft-control-styles')) return;

  const style = document.createElement('style');
  style.id = 'soft-control-styles';
  style.textContent = `
    .soft-control-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.8);
      z-index: 999999;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.3s ease;
    }

    .soft-control-overlay.visible {
      opacity: 1;
    }

    .soft-control-modal {
      background: white;
      border-radius: 16px;
      padding: 32px;
      max-width: 500px;
      width: 90%;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
      transform: scale(0.9);
      transition: transform 0.3s ease;
    }

    .soft-control-overlay.visible .soft-control-modal {
      transform: scale(1);
    }

    .modal-header h2 {
      margin: 0;
      font-size: 24px;
      color: #333;
    }

    .modal-body {
      margin: 24px 0;
    }

    .modal-message {
      font-size: 16px;
      color: #666;
      line-height: 1.5;
      margin-bottom: 16px;
    }

    .pause-reflection {
      background: #f8f9ff;
      border-left: 4px solid #667eea;
      padding: 16px;
      border-radius: 8px;
    }

    .reflection-prompt {
      font-weight: 600;
      color: #333;
      margin-bottom: 12px;
    }

    .reflection-list {
      margin: 0;
      padding-left: 20px;
    }

    .reflection-list li {
      margin: 8px 0;
      color: #555;
    }

    .checklist {
      background: #f8f9ff;
      padding: 16px;
      border-radius: 8px;
    }

    .checklist-prompt {
      font-weight: 600;
      color: #333;
      margin-bottom: 12px;
    }

    .checklist-items {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .checklist-item {
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
      padding: 8px;
      border-radius: 4px;
      transition: background 0.2s;
    }

    .checklist-item:hover {
      background: rgba(102, 126, 234, 0.1);
    }

    .checklist-item input[type="checkbox"] {
      width: 20px;
      height: 20px;
      cursor: pointer;
    }

    .countdown-display {
      text-align: center;
      margin: 24px 0;
    }

    .countdown-number {
      font-size: 72px;
      font-weight: bold;
      color: #667eea;
      line-height: 1;
    }

    .countdown-label {
      font-size: 14px;
      color: #666;
      margin-top: 8px;
    }

    .countdown-bar {
      height: 8px;
      background: #e0e0e0;
      border-radius: 4px;
      overflow: hidden;
      margin: 16px 0;
    }

    .countdown-progress {
      height: 100%;
      background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
      animation: countdown-progress linear forwards;
    }

    @keyframes countdown-progress {
      from { width: 100%; }
      to { width: 0%; }
    }

    .modal-actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
    }

    .btn {
      padding: 12px 24px;
      border-radius: 8px;
      border: none;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-cancel {
      background: #e0e0e0;
      color: #333;
    }

    .btn-cancel:hover {
      background: #d0d0d0;
    }

    .btn-continue {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }

    .btn-continue:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
    }

    .btn-continue:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-continue.enabled {
      opacity: 1;
      cursor: pointer;
    }
  `;

  document.head.appendChild(style);
}
