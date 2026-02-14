/**
 * Notification Bubble Component
 * Beautiful speech bubble that appears near risky elements
 */
export class NotificationBubble {
    constructor() {
        this.container = null;
        this.currentDecision = null;
        this.targetElement = null;
        this.onAction = null;
        /**
         * Handle click outside bubble
         */
        this.handleOutsideClick = (e) => {
            if (this.container && !this.container.contains(e.target)) {
                this.onAction?.('cancel');
                this.hide();
                document.removeEventListener('click', this.handleOutsideClick);
            }
        };
    }
    /**
     * Show notification bubble
     */
    show(decision, targetElement, onAction) {
        // Remove existing bubble
        this.hide();
        this.currentDecision = decision;
        this.targetElement = targetElement;
        this.onAction = onAction;
        // Create bubble container
        this.container = document.createElement('div');
        this.container.className = 'ai-safety-notification-bubble';
        this.container.setAttribute('data-level', decision.level.toLowerCase());
        // Build content
        this.container.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-icon">${this.getIcon(decision.level)}</span>
        <span class="bubble-title">${decision.message.title}</span>
        <button class="bubble-close" aria-label="Закрыть">×</button>
      </div>
      <div class="bubble-body">
        ${decision.message.body.split('\n').map(line => `<p>${line}</p>`).join('')}
      </div>
      <div class="bubble-actions">
        ${decision.buttons.map(btn => `
          <button 
            class="bubble-btn bubble-btn-${btn.style}" 
            data-action="${btn.action}"
          >
            ${btn.text}
          </button>
        `).join('')}
      </div>
      ${decision.actions.delayAction > 0 ? `
        <div class="bubble-timer">
          <div class="bubble-timer-bar" style="animation-duration: ${decision.actions.delayAction}s"></div>
        </div>
      ` : ''}
    `;
        // Position bubble
        this.positionBubble(targetElement);
        // Add to page
        document.body.appendChild(this.container);
        // Animate in
        requestAnimationFrame(() => {
            this.container?.classList.add('bubble-visible');
        });
        // Setup event listeners
        this.setupEventListeners();
        // Auto-hide after delay if needed
        if (decision.actions.delayAction > 0) {
            setTimeout(() => {
                this.enableContinueButton();
            }, decision.actions.delayAction * 1000);
        }
    }
    /**
     * Hide notification bubble
     */
    hide() {
        if (this.container) {
            this.container.classList.remove('bubble-visible');
            setTimeout(() => {
                this.container?.remove();
                this.container = null;
            }, 300);
        }
    }
    /**
     * Position bubble near target element
     */
    positionBubble(target) {
        if (!this.container)
            return;
        const rect = target.getBoundingClientRect();
        const bubbleHeight = 300; // approximate
        const bubbleWidth = 360;
        // Try to position above element
        let top = rect.top - bubbleHeight - 20;
        let left = rect.left + (rect.width / 2) - (bubbleWidth / 2);
        // If not enough space above, position below
        if (top < 10) {
            top = rect.bottom + 20;
            this.container.classList.add('bubble-below');
        }
        else {
            this.container.classList.add('bubble-above');
        }
        // Keep within viewport
        if (left < 10)
            left = 10;
        if (left + bubbleWidth > window.innerWidth - 10) {
            left = window.innerWidth - bubbleWidth - 10;
        }
        this.container.style.top = `${top + window.scrollY}px`;
        this.container.style.left = `${left}px`;
        // Position arrow
        const arrowOffset = rect.left + (rect.width / 2) - left;
        this.container.style.setProperty('--arrow-offset', `${arrowOffset}px`);
    }
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        if (!this.container)
            return;
        // Close button
        const closeBtn = this.container.querySelector('.bubble-close');
        closeBtn?.addEventListener('click', () => {
            this.onAction?.('cancel');
            this.hide();
        });
        // Action buttons
        const actionBtns = this.container.querySelectorAll('.bubble-btn');
        actionBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                if (action) {
                    this.onAction?.(action);
                    this.hide();
                }
            });
        });
        // Click outside to close
        setTimeout(() => {
            document.addEventListener('click', this.handleOutsideClick);
        }, 100);
    }
    /**
     * Enable continue button after delay
     */
    enableContinueButton() {
        const continueBtn = this.container?.querySelector('[data-action="continue"]');
        if (continueBtn) {
            continueBtn.removeAttribute('disabled');
            continueBtn.classList.add('bubble-btn-enabled');
        }
    }
    /**
     * Get icon for risk level
     */
    getIcon(level) {
        const icons = {
            danger: '🔴',
            caution: '🟡',
            safe: '🟢'
        };
        return icons[level] || '🛡️';
    }
}
// Singleton instance
export const notificationBubble = new NotificationBubble();
