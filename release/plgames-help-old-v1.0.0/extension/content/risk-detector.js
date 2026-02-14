/**
 * Risk Detector
 * Monitors page for risky user actions and triggers notifications
 */
import { notificationBubble } from './notification-bubble.js';
export class RiskDetector {
    constructor() {
        this.userProfile = 'adult';
        this.isEnabled = true;
        this.blockedActions = new WeakSet();
    }
    /**
     * Initialize risk detector
     */
    async init() {
        // Load user profile
        await this.loadProfile();
        // Setup monitors
        this.monitorDownloads();
        this.monitorPaymentForms();
        this.monitorSuspiciousButtons();
        this.monitorForms();
        console.log('✓ Risk detector initialized');
    }
    /**
     * Load user profile from storage
     */
    async loadProfile() {
        try {
            const result = await chrome.storage.sync.get(['userProfile']);
            const userProfile = result.userProfile;
            this.userProfile = userProfile?.profile_type || 'adult';
        }
        catch (err) {
            console.error('Failed to load profile:', err);
        }
    }
    /**
     * Monitor download links
     */
    monitorDownloads() {
        document.addEventListener('click', async (e) => {
            if (!this.isEnabled)
                return;
            const link = e.target.closest('a');
            if (!link)
                return;
            const href = link.getAttribute('href') || '';
            const download = link.getAttribute('download');
            // Check for executable files
            const dangerousExtensions = /\.(exe|apk|dmg|msi|bat|sh|scr|vbs)$/i;
            const archiveExtensions = /\.(zip|rar|7z|tar|gz)$/i;
            let fileExtension = '';
            if (dangerousExtensions.test(href)) {
                fileExtension = href.match(dangerousExtensions)?.[0] || '';
            }
            else if (archiveExtensions.test(href)) {
                fileExtension = href.match(archiveExtensions)?.[0] || '';
            }
            else if (download) {
                // Has download attribute
                fileExtension = download;
            }
            else {
                return; // Not a download
            }
            // Prevent default action
            e.preventDefault();
            e.stopPropagation();
            // Get site reputation
            const siteReputation = await this.getSiteReputation();
            // Create risk input
            const riskInput = {
                type: 'download',
                context: {
                    url: href,
                    filename: download || href.split('/').pop() || 'file',
                    fileExtension,
                    domain: window.location.hostname
                },
                userProfile: this.userProfile,
                siteReputation
            };
            // Show notification
            this.showRiskNotification(riskInput, link, () => {
                // Continue with download
                window.location.href = href;
            });
        }, true); // Use capture phase
    }
    /**
     * Monitor payment forms
     */
    monitorPaymentForms() {
        // Find credit card inputs
        const cardSelectors = [
            'input[name*="card"]',
            'input[name*="cc"]',
            'input[autocomplete="cc-number"]',
            'input[type="tel"][maxlength="19"]',
            'input[placeholder*="card"]',
            'input[placeholder*="карт"]'
        ];
        const checkInputs = () => {
            cardSelectors.forEach(selector => {
                const inputs = document.querySelectorAll(selector);
                inputs.forEach((input) => {
                    if (this.blockedActions.has(input))
                        return;
                    input.addEventListener('focus', async (e) => {
                        if (!this.isEnabled)
                            return;
                        const target = e.target;
                        this.blockedActions.add(target);
                        // Blur the input
                        target.blur();
                        const siteReputation = await this.getSiteReputation();
                        const riskInput = {
                            type: 'payment',
                            context: {
                                domain: window.location.hostname,
                                formFields: ['card']
                            },
                            userProfile: this.userProfile,
                            siteReputation
                        };
                        this.showRiskNotification(riskInput, target, () => {
                            // Allow input
                            this.blockedActions.delete(target);
                            target.focus();
                        });
                    }, { once: true });
                });
            });
        };
        // Check now and on DOM changes
        checkInputs();
        const observer = new MutationObserver(checkInputs);
        observer.observe(document.body, { childList: true, subtree: true });
    }
    /**
     * Monitor suspicious buttons
     */
    monitorSuspiciousButtons() {
        const suspiciousPatterns = [
            /download/i,
            /install/i,
            /скачать/i,
            /установить/i,
            /claim/i,
            /получить/i,
            /free/i,
            /бесплатно/i
        ];
        const checkButtons = () => {
            const buttons = document.querySelectorAll('button, a[role="button"], .btn, .button');
            buttons.forEach((btn) => {
                const text = btn.textContent || '';
                const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(text));
                if (isSuspicious && !this.blockedActions.has(btn)) {
                    // Check if it's actually an ad or fake button
                    const isAd = this.isLikelyAd(btn);
                    if (isAd) {
                        btn.addEventListener('click', async (e) => {
                            if (!this.isEnabled)
                                return;
                            e.preventDefault();
                            e.stopPropagation();
                            const siteReputation = await this.getSiteReputation();
                            const riskInput = {
                                type: 'suspicious-button',
                                context: {
                                    buttonText: text.trim(),
                                    domain: window.location.hostname
                                },
                                userProfile: this.userProfile,
                                siteReputation
                            };
                            this.showRiskNotification(riskInput, btn, () => {
                                // User chose to continue
                                this.blockedActions.add(btn);
                            });
                        }, { capture: true, once: true });
                    }
                }
            });
        };
        checkButtons();
        const observer = new MutationObserver(checkButtons);
        observer.observe(document.body, { childList: true, subtree: true });
    }
    /**
     * Monitor forms with personal data
     */
    monitorForms() {
        const sensitiveSelectors = [
            'input[name*="ssn"]',
            'input[name*="passport"]',
            'input[name*="license"]',
            'input[type="password"]'
        ];
        const checkInputs = () => {
            sensitiveSelectors.forEach(selector => {
                const inputs = document.querySelectorAll(selector);
                inputs.forEach((input) => {
                    if (this.blockedActions.has(input))
                        return;
                    input.addEventListener('focus', async (e) => {
                        if (!this.isEnabled)
                            return;
                        const target = e.target;
                        const name = target.getAttribute('name') || '';
                        const siteReputation = await this.getSiteReputation();
                        const riskInput = {
                            type: 'form',
                            context: {
                                domain: window.location.hostname,
                                formFields: [name]
                            },
                            userProfile: this.userProfile,
                            siteReputation
                        };
                        this.showRiskNotification(riskInput, target, () => {
                            // Allow input
                            this.blockedActions.delete(target);
                        });
                    }, { once: true });
                });
            });
        };
        checkInputs();
        const observer = new MutationObserver(checkInputs);
        observer.observe(document.body, { childList: true, subtree: true });
    }
    /**
     * Check if element is likely an ad
     */
    isLikelyAd(element) {
        const adClasses = ['ad', 'ads', 'advertisement', 'sponsored', 'promo'];
        const className = element.className.toLowerCase();
        // Check classes
        if (adClasses.some(ad => className.includes(ad))) {
            return true;
        }
        // Check if in ad container
        let parent = element.parentElement;
        while (parent) {
            const parentClass = parent.className.toLowerCase();
            if (adClasses.some(ad => parentClass.includes(ad))) {
                return true;
            }
            parent = parent.parentElement;
        }
        return false;
    }
    /**
     * Get site reputation from backend
     */
    async getSiteReputation() {
        try {
            // This would call the backend API
            // For now, return 'unknown'
            return 'unknown';
        }
        catch (err) {
            return 'unknown';
        }
    }
    /**
     * Show risk notification
     */
    async showRiskNotification(riskInput, targetElement, onContinue) {
        // Send to background for decision
        const response = await chrome.runtime.sendMessage({
            type: 'EVALUATE_RISK',
            riskInput
        });
        if (!response || !response.decision) {
            console.error('Failed to get risk decision');
            return;
        }
        const decision = response.decision;
        // Don't show notification for SAFE actions
        if (decision.level === 'SAFE') {
            onContinue();
            return;
        }
        // Show notification bubble
        notificationBubble.show(decision, targetElement, async (action) => {
            switch (action) {
                case 'continue':
                    onContinue();
                    break;
                case 'cancel':
                    // Do nothing, action is already blocked
                    break;
                case 'ask-ai':
                    // Open AI assistant
                    await this.askAI(riskInput, decision);
                    break;
                case 'close-page':
                    window.close();
                    break;
                case 'ask-parent':
                    alert('Позовите родителей для проверки этого действия.');
                    break;
            }
        });
    }
    /**
     * Ask AI for help
     */
    async askAI(riskInput, decision) {
        // Send context to backend AI
        const response = await chrome.runtime.sendMessage({
            type: 'ASK_AI_ABOUT_RISK',
            context: {
                page: {
                    url: window.location.href,
                    title: document.title,
                    domain: window.location.hostname
                },
                risk: {
                    type: riskInput.type,
                    level: decision.level,
                    reasons: decision.reasons
                },
                profile: this.userProfile
            }
        });
        if (response && response.aiResponse) {
            // Show AI response in a modal or notification
            alert(`AI Помощник:\n\n${response.aiResponse}`);
        }
    }
}
// Export singleton
export const riskDetector = new RiskDetector();
