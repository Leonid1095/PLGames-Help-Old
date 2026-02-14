/**
 * Soft Control Engine
 * Manages intervention logic - never auto-acts, always asks user
 */
import { SOFT_CONTROL_RESTRICTIONS } from '../../types/soft-control';
import { pauseAndConfirm, requireChecklist } from './soft-control-ui';
export class SoftControlEngine {
    constructor() {
        this.interventionLock = new Map(); // Prevent duplicate modals
    }
    /**
     * Handle risky action with soft control intervention
     */
    async handleRiskyAction(context, aiResponse) {
        // Validate that we're following hard boundaries
        this.validateHardBoundaries();
        const actionKey = this.getActionKey(context);
        // Prevent duplicate interventions
        if (this.interventionLock.has(actionKey)) {
            console.warn('⚠️ Intervention already in progress for this action');
            return null;
        }
        this.interventionLock.set(actionKey, true);
        try {
            const result = await this.executeIntervention(context, aiResponse);
            return result;
        }
        finally {
            this.interventionLock.delete(actionKey);
        }
    }
    /**
     * Execute the appropriate intervention based on suggested action
     */
    async executeIntervention(context, aiResponse) {
        const { suggestedAction, whatIsHappening, whyIsItRisky, whatCanYouDo } = aiResponse;
        switch (suggestedAction) {
            case 'pause_and_confirm':
                return this.pauseForConfirmation(whatIsHappening, whyIsItRisky, whatCanYouDo);
            case 'require_checklist':
                return this.requireUserUnderstanding(context.user.profile, whyIsItRisky);
            case 'suggest_help':
                return this.suggestHelp(whatIsHappening);
            case 'no_action':
            default:
                return {
                    approved: true,
                    reason: 'user_confirmed',
                    timeSpent: 0,
                };
        }
    }
    /**
     * Pause and ask for confirmation
     */
    async pauseForConfirmation(whatIsHappening, whyIsItRisky, whatCanYouDo) {
        const result = await pauseAndConfirm({
            title: '🛑 Wait, this looks risky',
            message: `
        <strong>What's happening:</strong> ${whatIsHappening}
        <br><br>
        <strong>Why it's risky:</strong> ${whyIsItRisky}
        <br><br>
        <strong>What you can do:</strong> ${whatCanYouDo}
      `,
            confirmText: 'I understand, continue',
            cancelText: 'Cancel',
            timeoutSeconds: 30,
        });
        return result;
    }
    /**
     * Require user to demonstrate understanding
     * (For children especially - make them acknowledge they understand)
     */
    async requireUserUnderstanding(profile, explanation) {
        const checklistItems = this.generateChecklistForProfile(profile, explanation);
        const result = await requireChecklist({
            title: '✓ Confirm you understand',
            message: 'Please read carefully and check each box:',
            items: checklistItems,
            confirmText: 'I understand and accept the risk',
            timeoutSeconds: 60,
        });
        return result;
    }
    /**
     * Generate checklist items based on profile
     */
    generateChecklistForProfile(profile, explanation) {
        if (profile === 'child') {
            return [
                { id: '1', text: 'I read the warning above', checked: false },
                { id: '2', text: 'I understand this is dangerous', checked: false },
                { id: '3', text: 'An adult should help me with this', checked: false },
            ];
        }
        else if (profile === 'senior') {
            return [
                { id: '1', text: 'I understand this looks like a scam', checked: false },
                { id: '2', text: 'I will verify with an official website first', checked: false },
                { id: '3', text: 'I will ask a family member if I am unsure', checked: false },
            ];
        }
        else {
            // adult
            return [
                { id: '1', text: 'I understand the risks', checked: false },
                { id: '2', text: 'I proceed at my own risk', checked: false },
            ];
        }
    }
    /**
     * Suggest help (non-blocking)
     */
    async suggestHelp(message) {
        // Show a non-blocking notification
        this.showSuggestionNotification(message);
        return {
            approved: true,
            reason: 'user_confirmed',
            timeSpent: 0,
        };
    }
    /**
     * Show suggestion as toast notification (non-blocking)
     */
    showSuggestionNotification(message) {
        const toast = document.createElement('div');
        toast.className = 'safety-extension-suggestion-toast';
        toast.innerHTML = `
      <div class="safety-extension-toast-content">
        <span class="safety-extension-toast-icon">💡</span>
        <span class="safety-extension-toast-message">${message}</span>
        <button class="safety-extension-toast-close">×</button>
      </div>
    `;
        const style = document.createElement('style');
        style.textContent = `
      .safety-extension-suggestion-toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: linear-gradient(135deg, #667eea, #764ba2);
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 999998;
        animation: slideIn 0.3s ease-out;
      }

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

      .safety-extension-toast-content {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .safety-extension-toast-icon {
        font-size: 20px;
      }

      .safety-extension-toast-message {
        flex: 1;
        font-size: 14px;
      }

      .safety-extension-toast-close {
        background: none;
        border: none;
        color: white;
        font-size: 20px;
        cursor: pointer;
        padding: 0;
        margin-left: 8px;
      }

      .safety-extension-toast-close:hover {
        opacity: 0.8;
      }
    `;
        document.head.appendChild(style);
        document.body.appendChild(toast);
        // Auto-dismiss after 5 seconds
        const timeout = setTimeout(() => {
            toast.remove();
        }, 5000);
        toast.querySelector('.safety-extension-toast-close')?.addEventListener('click', () => {
            clearTimeout(timeout);
            toast.remove();
        });
    }
    /**
     * Get unique key for this action (prevent duplicate modals)
     */
    getActionKey(context) {
        return `${context.action.type}:${context.page.domain}:${Date.now() / 1000 | 0}`;
    }
    /**
     * Validate that we're following hard boundaries
     * (NEVER auto-submit, auto-cancel, etc.)
     */
    validateHardBoundaries() {
        // Sanity check
        if (!SOFT_CONTROL_RESTRICTIONS.mustAlwaysLetUserDecide) {
            console.error('❌ HARD BOUNDARY VIOLATED: mustAlwaysLetUserDecide = false');
            throw new Error('Soft control hard boundary violated');
        }
        if (SOFT_CONTROL_RESTRICTIONS.canAutoSubmitForms) {
            console.error('❌ HARD BOUNDARY VIOLATED: canAutoSubmitForms = true');
            throw new Error('Soft control hard boundary violated');
        }
        if (SOFT_CONTROL_RESTRICTIONS.canCancelPayments) {
            console.error('❌ HARD BOUNDARY VIOLATED: canCancelPayments = true');
            throw new Error('Soft control hard boundary violated');
        }
        if (!SOFT_CONTROL_RESTRICTIONS.mustAlwaysShowUI) {
            console.error('❌ HARD BOUNDARY VIOLATED: mustAlwaysShowUI = false');
            throw new Error('Soft control hard boundary violated');
        }
    }
    /**
     * Log intervention for metrics
     */
    logIntervention(result, context) {
        chrome.runtime.sendMessage({
            type: 'LOG_SOFT_CONTROL',
            payload: {
                approved: result.approved,
                reason: result.reason,
                timeSpent: result.timeSpent,
                context,
                timestamp: Date.now(),
            },
        }).catch(() => {
            // Silently fail if background script not available
        });
    }
}
export const softControlEngine = new SoftControlEngine();
