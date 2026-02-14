/**
 * Context Builder
 * Gathers all context needed for AI analysis
 */

import type { FullContext, PageContext, UserContext, ActionContext } from '../../types/ai';
import type { UserProfile } from '../../types/profiles';

export class ContextBuilder {
  private userId: string;
  private userProfile: UserProfile = 'adult';
  private downloadCount24h: number = 0;
  private paymentCount24h: number = 0;
  private reportCount24h: number = 0;
  private previousActions: string[] = [];

  constructor(userId: string) {
    this.userId = userId;
    this.loadUserState();
  }

  /**
   * Load user state from storage
   */
  private loadUserState(): void {
    chrome.storage.sync.get(
      ['userProfile', 'downloadCount24h', 'paymentCount24h', 'previousActions'],
      (result) => {
        this.userProfile = (result.userProfile as UserProfile) || 'adult';
        this.downloadCount24h = (result.downloadCount24h as number) || 0;
        this.paymentCount24h = (result.paymentCount24h as number) || 0;
        this.previousActions = (result.previousActions as string[]) || [];
      }
    );
  }

  /**
   * Build full context for analysis
   */
  public async buildContext(
    actionType: string,
    targetElement?: HTMLElement
  ): Promise<FullContext> {
    const page = await this.buildPageContext();
    const user = this.buildUserContext();
    const action = this.buildActionContext(actionType, targetElement);

    return {
      page,
      user,
      action,
    };
  }

  /**
   * Build page context - what's on the page?
   */
  private async buildPageContext(): Promise<PageContext> {
    const url = window.location.href;
    const domain = new URL(url).hostname;
    const title = document.title;

    // Detect risks on page
    const detectedRisks = this.detectPageRisks();

    return {
      url,
      domain,
      title,
      summary: this.generatePageSummary(),
      detectedRisks,
      elementCount: document.querySelectorAll('*').length,
    };
  }

  /**
   * Build user context - who's using the extension?
   */
  private buildUserContext(): UserContext {
    return {
      profile: this.userProfile,
      previousActions: this.previousActions,
      downloadCount24h: this.downloadCount24h,
      paymentCount24h: this.paymentCount24h,
      reportCount24h: this.reportCount24h,
    };
  }

  /**
   * Build action context - what is the user trying to do?
   */
  private buildActionContext(actionType: string, element?: HTMLElement): ActionContext {
    let targetElement = 'Unknown element';
    let elementText = '';
    let elementClass = '';

    if (element) {
      const text = element.textContent || element.getAttribute('aria-label') || '';
      targetElement = `${element.tagName} "${text.substring(0, 50)}"`;
      elementText = text.substring(0, 100);
      elementClass = element.className;
    }

    return {
      type: (actionType as any) || 'click',
      targetElement,
      elementText,
      elementClass,
      timestamp: Date.now(),
    };
  }

  /**
   * Detect risks present on current page
   */
  private detectPageRisks(): string[] {
    const risks: string[] = [];
    const text = document.body.innerText.toLowerCase();

    // Check for common scam patterns
    if (
      text.includes('claim') &&
      text.includes('free') &&
      (text.includes('download') || text.includes('prize'))
    ) {
      risks.push('fake_download');
    }

    if (text.includes('urgent') || text.includes('limited time') || text.includes('hurry')) {
      risks.push('urgency');
    }

    if (text.includes('payment') || text.includes('credit card')) {
      risks.push('payment_form');
    }

    if (
      text.includes('warning') ||
      text.includes('alert') ||
      text.includes('virus') ||
      text.includes('infected')
    ) {
      risks.push('fake_alert');
    }

    // Check for phone/email harvesting
    if (
      this.hasPhoneFormFields() ||
      document.querySelectorAll('input[type="email"]').length > 2
    ) {
      risks.push('data_harvesting');
    }

    return risks;
  }

  /**
   * Check if page has phone number input fields
   */
  private hasPhoneFormFields(): boolean {
    const phonePatterns = ['phone', 'tel', 'mobile', 'cell', 'телефон'];
    const inputs = Array.from(document.querySelectorAll('input'));

    return inputs.some((input) => {
      const name = input.name?.toLowerCase() || '';
      const placeholder = input.placeholder?.toLowerCase() || '';
      const label = input.getAttribute('aria-label')?.toLowerCase() || '';

      return phonePatterns.some((p) => name.includes(p) || placeholder.includes(p) || label.includes(p));
    });
  }

  /**
   * Generate brief summary of page
   */
  private generatePageSummary(): string {
    // Extract meta description or first 100 chars of body
    const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content');

    if (metaDesc) {
      return metaDesc.substring(0, 200);
    }

    const bodyText = document.body.innerText.substring(0, 200).trim();
    return bodyText || 'Unknown page';
  }

  /**
   * Record an action (for history)
   */
  public recordAction(actionType: string): void {
    // Track specific actions
    if (actionType === 'download') {
      this.downloadCount24h++;
    } else if (actionType === 'payment') {
      this.paymentCount24h++;
    } else if (actionType === 'report') {
      this.reportCount24h++;
    }

    // Add to history (keep last 10)
    this.previousActions.unshift(`${actionType}:${new Date().getTime()}`);
    if (this.previousActions.length > 10) {
      this.previousActions.pop();
    }

    // Save to storage
    chrome.storage.sync.set({
      downloadCount24h: this.downloadCount24h,
      paymentCount24h: this.paymentCount24h,
      previousActions: this.previousActions,
    });
  }

  /**
   * Reset 24h counters (should be called once per day)
   */
  public reset24hCounters(): void {
    this.downloadCount24h = 0;
    this.paymentCount24h = 0;
    this.reportCount24h = 0;

    chrome.storage.sync.set({
      downloadCount24h: 0,
      paymentCount24h: 0,
      reportCount24h: 0,
    });
  }

  /**
   * Update user profile
   */
  public setUserProfile(profile: UserProfile): void {
    this.userProfile = profile;
  }
}

// Export singleton
let contextBuilder: ContextBuilder;

export function getContextBuilder(userId: string): ContextBuilder {
  if (!contextBuilder) {
    contextBuilder = new ContextBuilder(userId);
  }
  return contextBuilder;
}
