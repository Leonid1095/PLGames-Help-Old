/**
 * Ad Protection Module - Main orchestrator
 * Combines detection and neutralization
 */
import { adDetector } from './ad-detector';
import { adNeutralizer } from './ad-neutralizer';
class AdProtection {
    constructor() {
        this.isEnabled = true;
        this.currentProfile = 'adult';
        this.neutralizedCount = 0;
        this.initListeners();
        this.loadProfile();
    }
    /**
     * Initialize message listeners
     */
    initListeners() {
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
    async loadProfile() {
        return new Promise((resolve) => {
            chrome.storage.sync.get(['userProfile'], (result) => {
                this.currentProfile = result.userProfile || 'adult';
                adNeutralizer.setProfile(this.currentProfile);
                this.startProtection();
                resolve();
            });
        });
    }
    /**
     * Set protection status
     */
    setEnabled(enabled) {
        this.isEnabled = enabled;
        console.log(`🛡️ Ad Protection ${enabled ? 'enabled' : 'disabled'}`);
        if (enabled) {
            this.startProtection();
        }
        else {
            this.stopProtection();
        }
    }
    /**
     * Set user profile
     */
    setProfile(profile) {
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
    startProtection() {
        console.log('🚀 Starting Ad Protection...');
        // Initial scan
        this.scan();
        // Listen for DOM changes
        this.observeDOMChanges();
    }
    /**
     * Stop protection
     */
    stopProtection() {
        console.log('🛑 Stopping Ad Protection...');
        adNeutralizer.restore();
        this.neutralizedCount = 0;
    }
    /**
     * Perform scan and neutralization
     */
    scan() {
        if (!this.isEnabled)
            return;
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
    reprocess() {
        adNeutralizer.restore();
        this.neutralizedCount = 0;
        this.scan();
    }
    /**
     * Observe DOM changes and rescan
     */
    observeDOMChanges() {
        const observer = new MutationObserver((mutations) => {
            // Debounce scans
            clearTimeout(this.scanTimeout);
            this.scanTimeout = setTimeout(() => {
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
    reportStats() {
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
    getStats() {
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
