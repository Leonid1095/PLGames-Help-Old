/**
 * Soft Control UI Components
 * Modals for pausing, confirming, and gentle intervention
 */
/**
 * Create and show "Pause and Confirm" modal
 */
export async function pauseAndConfirm(options) {
    return new Promise((resolve) => {
        const { title, message, confirmText = 'Continue', cancelText = 'Cancel', timeoutSeconds = 30, } = options;
        const startTime = Date.now();
        // Create modal
        const modal = document.createElement('div');
        modal.className = 'safety-extension-soft-control-modal';
        modal.id = `soft-control-pause-${Date.now()}`;
        modal.innerHTML = `
      <div class="safety-extension-soft-control-overlay"></div>
      <div class="safety-extension-soft-control-content">
        <div class="safety-extension-soft-control-header">
          <h3>${title}</h3>
          <span class="safety-extension-soft-control-close">&times;</span>
        </div>
        <div class="safety-extension-soft-control-body">
          <p>${message}</p>
          <div class="safety-extension-countdown">
            <span class="safety-extension-countdown-text">
              Closing in: <span class="safety-extension-countdown-timer">${timeoutSeconds}</span>s
            </span>
            <div class="safety-extension-countdown-bar">
              <div class="safety-extension-countdown-progress"></div>
            </div>
          </div>
        </div>
        <div class="safety-extension-soft-control-actions">
          <button class="safety-extension-btn-cancel">${cancelText}</button>
          <button class="safety-extension-btn-confirm">${confirmText}</button>
        </div>
      </div>
    `;
        document.body.appendChild(modal);
        // Countdown timer
        let remainingSeconds = timeoutSeconds;
        const countdownInterval = setInterval(() => {
            remainingSeconds--;
            const timer = modal.querySelector('.safety-extension-countdown-timer');
            if (timer) {
                timer.textContent = remainingSeconds.toString();
            }
            // Update progress bar
            const progress = modal.querySelector('.safety-extension-countdown-progress');
            if (progress) {
                const percentage = ((timeoutSeconds - remainingSeconds) / timeoutSeconds) * 100;
                progress.style.width = percentage + '%';
            }
            if (remainingSeconds <= 0) {
                clearInterval(countdownInterval);
                cleanupAndResolve('timeout', false);
            }
        }, 1000);
        function cleanupAndResolve(reason, approved) {
            clearInterval(countdownInterval);
            modal.remove();
            const timeSpent = Date.now() - startTime;
            resolve({
                approved,
                reason,
                timeSpent,
            });
        }
        // Event listeners
        modal.querySelector('.safety-extension-btn-cancel')?.addEventListener('click', () => {
            cleanupAndResolve('user_cancelled', false);
        });
        modal.querySelector('.safety-extension-btn-confirm')?.addEventListener('click', () => {
            cleanupAndResolve('user_confirmed', true);
        });
        modal.querySelector('.safety-extension-soft-control-close')?.addEventListener('click', () => {
            cleanupAndResolve('user_cancelled', false);
        });
        // Close on backdrop click
        modal.querySelector('.safety-extension-soft-control-overlay')?.addEventListener('click', () => {
            cleanupAndResolve('user_cancelled', false);
        });
        // Prevent backdrop click from bubbling
        modal.querySelector('.safety-extension-soft-control-content')?.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    });
}
/**
 * Create and show "Require Checklist" modal
 * User must check all items before confirming
 */
export async function requireChecklist(options) {
    return new Promise((resolve) => {
        const { title, message, items, confirmText = 'I Understand', timeoutSeconds = 60 } = options;
        const startTime = Date.now();
        const itemsChecked = new Set();
        // Create modal
        const modal = document.createElement('div');
        modal.className = 'safety-extension-soft-control-modal';
        modal.id = `soft-control-checklist-${Date.now()}`;
        const itemsHtml = items
            .map((item) => `
      <label class="safety-extension-checklist-item">
        <input type="checkbox" data-item-id="${item.id}" class="safety-extension-checkbox">
        <span>${item.text}</span>
      </label>
    `)
            .join('');
        modal.innerHTML = `
      <div class="safety-extension-soft-control-overlay"></div>
      <div class="safety-extension-soft-control-content">
        <div class="safety-extension-soft-control-header">
          <h3>${title}</h3>
        </div>
        <div class="safety-extension-soft-control-body">
          <p>${message}</p>
          <div class="safety-extension-checklist">
            ${itemsHtml}
          </div>
        </div>
        <div class="safety-extension-soft-control-actions">
          <button class="safety-extension-btn-cancel">Cancel</button>
          <button class="safety-extension-btn-confirm" disabled>${confirmText}</button>
        </div>
      </div>
    `;
        document.body.appendChild(modal);
        // Track checkbox changes
        const checkboxes = modal.querySelectorAll('.safety-extension-checkbox');
        const confirmBtn = modal.querySelector('.safety-extension-btn-confirm');
        checkboxes.forEach((checkbox) => {
            checkbox.addEventListener('change', (e) => {
                const itemId = e.target.getAttribute('data-item-id');
                if (e.target.checked) {
                    itemsChecked.add(itemId);
                }
                else {
                    itemsChecked.delete(itemId);
                }
                // Enable confirm button only if all checked
                const allChecked = itemsChecked.size === items.length;
                if (confirmBtn) {
                    confirmBtn.disabled = !allChecked;
                }
            });
        });
        function cleanupAndResolve(approved) {
            modal.remove();
            const timeSpent = Date.now() - startTime;
            resolve({
                approved,
                reason: approved ? 'user_confirmed' : 'user_cancelled',
                timeSpent,
            });
        }
        // Event listeners
        modal.querySelector('.safety-extension-btn-cancel')?.addEventListener('click', () => {
            cleanupAndResolve(false);
        });
        modal.querySelector('.safety-extension-btn-confirm')?.addEventListener('click', () => {
            if (itemsChecked.size === items.length) {
                cleanupAndResolve(true);
            }
        });
        modal.querySelector('.safety-extension-soft-control-overlay')?.addEventListener('click', () => {
            cleanupAndResolve(false);
        });
    });
}
/**
 * CSS Styles for soft control modals
 */
export const SOFT_CONTROL_STYLES = `
.safety-extension-soft-control-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 999999;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.safety-extension-soft-control-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
}

.safety-extension-soft-control-content {
  position: relative;
  background: white;
  border-radius: 12px;
  max-width: 500px;
  width: 90%;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
}

.safety-extension-soft-control-header {
  padding: 24px;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.safety-extension-soft-control-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.safety-extension-soft-control-close {
  font-size: 24px;
  cursor: pointer;
  color: #999;
  font-weight: bold;
}

.safety-extension-soft-control-close:hover {
  color: #333;
}

.safety-extension-soft-control-body {
  padding: 24px;
}

.safety-extension-soft-control-body p {
  margin: 0 0 16px 0;
  color: #666;
  line-height: 1.5;
}

.safety-extension-countdown {
  margin-top: 16px;
  padding: 12px;
  background: #fff3cd;
  border: 1px solid #ffc107;
  border-radius: 6px;
}

.safety-extension-countdown-text {
  display: block;
  font-size: 14px;
  color: #856404;
  margin-bottom: 8px;
}

.safety-extension-countdown-bar {
  height: 4px;
  background: #e0e0e0;
  border-radius: 2px;
  overflow: hidden;
}

.safety-extension-countdown-progress {
  height: 100%;
  background: linear-gradient(90deg, #667eea, #764ba2);
  transition: width 0.1s linear;
}

.safety-extension-checklist {
  margin-top: 16px;
}

.safety-extension-checklist-item {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  cursor: pointer;
  user-select: none;
}

.safety-extension-checkbox {
  width: 18px;
  height: 18px;
  margin-right: 10px;
  cursor: pointer;
  accent-color: #667eea;
}

.safety-extension-checklist-item span {
  color: #666;
  font-size: 14px;
}

.safety-extension-soft-control-actions {
  padding: 24px;
  border-top: 1px solid #e0e0e0;
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.safety-extension-btn-cancel,
.safety-extension-btn-confirm {
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 14px;
}

.safety-extension-btn-cancel {
  background: #e0e0e0;
  color: #333;
}

.safety-extension-btn-cancel:hover {
  background: #d0d0d0;
}

.safety-extension-btn-confirm {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
}

.safety-extension-btn-confirm:hover:not(:disabled) {
  background: linear-gradient(135deg, #5568d3, #653a91);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.safety-extension-btn-confirm:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
`;
