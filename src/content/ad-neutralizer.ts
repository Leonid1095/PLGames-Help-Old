/**
 * Ad Neutralizer
 * Neutralizes detected suspicious elements based on user profile
 */

import type { DetectedElement, NeutralizationStrategy } from '../types/ad-detection';
import { NEUTRALIZATION_BY_PROFILE } from '../types/ad-detection';
import type { UserProfile } from '../types/profiles';

export class AdNeutralizer {
  private neutralizedElements: Set<HTMLElement> = new Set();
  private userProfile: UserProfile = 'adult';

  constructor(profile: UserProfile = 'adult') {
    this.userProfile = profile;
  }

  /**
   * Update user profile
   */
  public setProfile(profile: UserProfile): void {
    this.userProfile = profile;
    console.log(`🛡️ Neutralizer profile changed to: ${profile}`);
  }

  /**
   * Neutralize an element
   */
  public neutralizeElement(detected: DetectedElement): boolean {
    const { element } = detected;

    if (this.neutralizedElements.has(element)) {
      return false; // Already neutralized
    }

    const strategy = this.getStrategy();

    try {
      switch (strategy.action) {
        case 'hide':
          this.hideElement(element);
          break;
        case 'fade':
          this.fadeElement(element, strategy.opacityLevel || 0.5);
          break;
        case 'warn':
          this.addWarningBadge(element, strategy.tooltipMessage || '⚠️ Suspicious');
          break;
        case 'replace_button':
          this.replaceButton(element, strategy.replacementText || 'Skipped');
          break;
      }

      this.neutralizedElements.add(element);
      this.logNeutralization(detected, strategy.action);
      return true;
    } catch (error) {
      console.error('❌ Error neutralizing element:', error);
      return false;
    }
  }

  /**
   * Get neutralization strategy for current profile
   */
  private getStrategy(): NeutralizationStrategy {
    return (NEUTRALIZATION_BY_PROFILE[this.userProfile] as NeutralizationStrategy) || (NEUTRALIZATION_BY_PROFILE.adult as NeutralizationStrategy);
  }

  /**
   * Hide element completely
   */
  private hideElement(element: HTMLElement): void {
    element.style.display = 'none';
    element.setAttribute('data-neutralized', 'hidden');
  }

  /**
   * Fade element (reduce opacity)
   */
  private fadeElement(element: HTMLElement, opacity: number): void {
    element.style.opacity = opacity.toString();
    element.style.cursor = 'not-allowed';
    element.setAttribute('data-neutralized', 'faded');
    element.setAttribute('data-opacity', opacity.toString());

    // Disable clicks
    element.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }

  /**
   * Add warning badge next to element
   */
  private addWarningBadge(element: HTMLElement, message: string): void {
    // Create badge
    const badge = document.createElement('span');
    badge.className = 'safety-extension-warning-badge';
    badge.textContent = '⚠️';
    badge.title = message;
    badge.style.cssText = `
      display: inline-block;
      margin-left: 4px;
      cursor: help;
      font-size: 14px;
      background: #ff9800;
      color: white;
      padding: 2px 6px;
      border-radius: 3px;
      font-weight: bold;
    `;

    element.parentNode?.insertBefore(badge, element.nextSibling);
    element.setAttribute('data-neutralized', 'warned');

    // Add tooltip
    const tooltip = document.createElement('div');
    tooltip.className = 'safety-extension-tooltip';
    tooltip.textContent = message;
    tooltip.style.cssText = `
      position: absolute;
      background: #333;
      color: white;
      padding: 8px 12px;
      border-radius: 4px;
      font-size: 12px;
      white-space: nowrap;
      z-index: 9999;
      display: none;
      margin-top: 4px;
      pointer-events: none;
    `;

    badge.addEventListener('mouseenter', () => {
      tooltip.style.display = 'block';
      badge.parentNode?.insertBefore(tooltip, badge.nextSibling);
    });

    badge.addEventListener('mouseleave', () => {
      tooltip.style.display = 'none';
    });
  }

  /**
   * Replace button text/appearance
   */
  private replaceButton(element: HTMLElement, text: string): void {
    // Save original
    const original = element.innerHTML;
    element.setAttribute('data-original-html', original);

    // Update appearance
    element.textContent = text;
    element.style.opacity = '0.6';
    element.style.textDecoration = 'line-through';
    element.setAttribute('data-neutralized', 'replaced');

    // Disable interactions
    element.style.pointerEvents = 'none';
    element.style.cursor = 'not-allowed';
  }

  /**
   * Log neutralization action
   */
  private logNeutralization(detected: DetectedElement, action: string): void {
    console.log(
      `✅ Neutralized (${this.userProfile}/${action}): ${detected.description}`
    );

    // Send to background script for logging
    chrome.runtime.sendMessage({
      type: 'LOG_NEUTRALIZATION',
      payload: {
        pattern: detected.pattern,
        action,
        profile: this.userProfile,
        riskScore: detected.riskScore,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Restore neutralized elements
   */
  public restore(element?: HTMLElement): void {
    if (element) {
      const action = element.getAttribute('data-neutralized');
      if (action === 'hidden') {
        element.style.display = '';
      } else if (action === 'faded') {
        element.style.opacity = '1';
        element.style.cursor = 'auto';
      } else if (action === 'replaced') {
        const original = element.getAttribute('data-original-html');
        if (original) {
          element.innerHTML = original;
        }
      }
      element.removeAttribute('data-neutralized');
      this.neutralizedElements.delete(element);
    } else {
      // Restore all
      for (const el of this.neutralizedElements) {
        this.restore(el);
      }
    }
  }

  /**
   * Get count of neutralized elements
   */
  public getNeutralizedCount(): number {
    return this.neutralizedElements.size;
  }
}

// Export singleton instance
export const adNeutralizer = new AdNeutralizer();
