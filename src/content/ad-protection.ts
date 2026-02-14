/**
 * Ad Protection Module - Main orchestrator
 * Combines detection and neutralization
 */

import { adDetector } from './ad-detector';
import { adNeutralizer } from './ad-neutralizer';
import type { UserProfile } from '../types/profiles';

class AdProtection {
  private isEnabled: boolean = true;
  private currentProfile: UserProfile = 'adult';
  private neutralizedCount: number = 0;

  constructor() {
    this.initListeners();
    this.loadProfile();
  }

  /**
   * Initialize message listeners
   */
  private initListeners(): void {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'AD_PROTECTION_UPDATE') {
        const { enabled, profile } = message.payload || {};

        if (enabled !== undefined) {
          this.setEnabled(enabled);
        }

        if (profile) {
          this.setProfile(profile);
        }

        sendResponse({ success: true });
      }
    });
  }

  /**
   * Load profile from storage
   */
  private async loadProfile(): Promise<void> {
    return new Promise((resolve) => {
      chrome.storage.sync.get(['userProfile'], (result) => {
        this.currentProfile = (result.userProfile as UserProfile) || 'adult';
        adNeutralizer.setProfile(this.currentProfile);
        this.startProtection();
        resolve();
      });
    });
  }

  /**
   * Set protection status
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    console.log(`🛡️ Ad Protection ${enabled ? 'enabled' : 'disabled'}`);

    if (enabled) {
      this.startProtection();
    } else {
      this.stopProtection();
    }
  }

  /**
   * Set user profile
   */
  public setProfile(profile: UserProfile): void {
    if (this.currentProfile !== profile) {
      this.currentProfile = profile;
      adNeutralizer.setProfile(profile);
      console.log(`👤 Profile changed to: ${profile}`);

      // Re-neutralize existing elements with new profile
      this.reprocess();
    }
  }

  /**
   * Start protection
   */
  private startProtection(): void {
    console.log('🚀 Starting Ad Protection...');

    // Initial scan
    this.scan();

    // Listen for DOM changes
    this.observeDOMChanges();
  }

  /**
   * Stop protection
   */
  private stopProtection(): void {
    console.log('🛑 Stopping Ad Protection...');
    adNeutralizer.restore();
    this.neutralizedCount = 0;
  }

  /**
   * Perform scan and neutralization
   */
  private scan(): void {
    if (!this.isEnabled) return;

    const detected = adDetector.detectFakeElements();

    // Neutralize each detected element
    for (const element of detected) {
      const neutralized = adNeutralizer.neutralizeElement(element);
      if (neutralized) {
        this.neutralizedCount++;
      }
    }

    if (detected.length > 0) {
      this.reportStats();
    }
  }

  /**
   * Re-process all detected elements (when profile changes)
   */
  private reprocess(): void {
    adNeutralizer.restore();
    this.neutralizedCount = 0;
    this.scan();
  }

  /**
   * Observe DOM changes and rescan
   */
  private observeDOMChanges(): void {
    const observer = new MutationObserver((mutations) => {
      // Debounce scans
      clearTimeout((this as any).scanTimeout);
      (this as any).scanTimeout = setTimeout(() => {
        this.scan();
      }, 500);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
    });
  }

  /**
   * Report statistics
   */
  private reportStats(): void {
    chrome.runtime.sendMessage({
      type: 'AD_PROTECTION_STATS',
      payload: {
        detected: adDetector.getDetected().length,
        neutralized: this.neutralizedCount,
        profile: this.currentProfile,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Get stats
   */
  public getStats() {
    return {
      enabled: this.isEnabled,
      profile: this.currentProfile,
      neutralizedCount: this.neutralizedCount,
      detectedCount: adDetector.getDetected().length,
    };
  }
}

// Initialize on load
export const adProtection = new AdProtection();

// Log on init
console.log('✅ Ad Protection Module Loaded');
