/**
 * Ad Detector Engine
 * Scans DOM for suspicious elements (fake buttons, urgency, etc.)
 */

import type { DetectedElement, AdPattern } from '../types/ad-detection';
import { AD_PATTERNS } from '../types/ad-detection';

export class AdDetector {
  private patterns: Record<string, AdPattern> = AD_PATTERNS;
  private detectedElements: DetectedElement[] = [];
  private scanInterval: number = 2000; // Rescan every 2 seconds

  constructor() {
    this.initAutoScan();
  }

  /**
   * Initialize auto-scanning of DOM for new elements
   */
  private initAutoScan(): void {
    setInterval(() => {
      this.detectFakeElements();
    }, this.scanInterval);
  }

  /**
   * Main detection function - finds all suspicious elements
   */
  public detectFakeElements(): DetectedElement[] {
    this.detectedElements = [];

    // Get all clickable elements
    const elements = document.querySelectorAll(
      'a, button, input[type="button"], input[type="submit"], div[role="button"]'
    );

    for (const element of Array.from(elements)) {
      if (!(element instanceof HTMLElement)) continue;
      if (this.isExcluded(element)) continue;

      const score = this.scoreElement(element);
      if (score > 0) {
        const detected: DetectedElement = {
          element,
          pattern: this.getMatchedPattern(element),
          confidence: Math.min(1, score / 100),
          riskScore: score,
          description: this.generateDescription(element, score),
        };

        this.detectedElements.push(detected);
      }
    }

    console.log(`🔍 Detected ${this.detectedElements.length} suspicious elements`);
    return this.detectedElements;
  }

  /**
   * Score an element for suspiciousness (0-100)
   */
  public scoreElement(element: HTMLElement): number {
    let score = 0;
    const text = this.getElementText(element).toLowerCase();

    // Check all patterns
    for (const [key, pattern] of Object.entries(this.patterns)) {
      for (const keyword of pattern.keywords) {
        if (text.includes(keyword.toLowerCase())) {
          score += 15;
          break; // Only count once per pattern
        }
      }
    }

    // Check styling - high contrast, prominent colors
    if (this.hasHighContrastStyling(element)) {
      score += 20;
    }

    // Check positioning - prominent on page
    if (this.isProminentElement(element)) {
      score += 15;
    }

    // Check for multiple downloads/clicks
    if (this.isDuplicateButton(element)) {
      score += 10;
    }

    return Math.min(100, score);
  }

  /**
   * Check if element has high contrast styling (common in fake buttons)
   */
  private hasHighContrastStyling(element: HTMLElement): boolean {
    const style = window.getComputedStyle(element);
    const bgColor = style.backgroundColor;
    const textColor = style.color;

    // Check for bright/saturated colors
    const isBrightBg = this.isBrightColor(bgColor);
    const isDarkText = this.isDarkColor(textColor);

    return isBrightBg && isDarkText;
  }

  /**
   * Check if color is bright (RGB > 200)
   */
  private isBrightColor(color: string): boolean {
    // Parse RGB values
    const rgbMatch = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!rgbMatch) return false;

    const r = parseInt(rgbMatch[1]);
    const g = parseInt(rgbMatch[2]);
    const b = parseInt(rgbMatch[3]);

    const brightness = (r + g + b) / 3;
    return brightness > 150;
  }

  /**
   * Check if color is dark (RGB < 100)
   */
  private isDarkColor(color: string): boolean {
    const rgbMatch = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!rgbMatch) return false;

    const r = parseInt(rgbMatch[1]);
    const g = parseInt(rgbMatch[2]);
    const b = parseInt(rgbMatch[3]);

    const brightness = (r + g + b) / 3;
    return brightness < 100;
  }

  /**
   * Check if element is positioned prominently on page
   */
  private isProminentElement(element: HTMLElement): boolean {
    const rect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    // Element is in viewport
    if (rect.top < 0 || rect.top > viewportHeight) return false;
    if (rect.left < 0 || rect.left > viewportWidth) return false;

    // Element is large enough to be clickable
    const size = rect.width * rect.height;
    return size > 5000; // 50px * 100px minimum
  }

  /**
   * Check if this is a duplicate/repeated button (common scam pattern)
   */
  private isDuplicateButton(element: HTMLElement): boolean {
    const text = this.getElementText(element);
    const allButtons = Array.from(
      document.querySelectorAll('a, button, input[type="button"]')
    );

    const sameTextButtons = allButtons.filter(
      (btn) => btn !== element && this.getElementText(btn as HTMLElement) === text
    );

    return sameTextButtons.length >= 2; // Multiple identical buttons
  }

  /**
   * Extract text from element
   */
  private getElementText(element: HTMLElement): string {
    // Try innerText first, then textContent
    return element.innerText || element.textContent || '';
  }

  /**
   * Get which pattern matched this element
   */
  private getMatchedPattern(element: HTMLElement): string {
    const text = this.getElementText(element).toLowerCase();

    for (const [key, pattern] of Object.entries(this.patterns)) {
      for (const keyword of pattern.keywords) {
        if (text.includes(keyword.toLowerCase())) {
          return pattern.name;
        }
      }
    }

    return 'Unknown';
  }

  /**
   * Generate human-readable description
   */
  private generateDescription(element: HTMLElement, score: number): string {
    const text = this.getElementText(element);
    const pattern = this.getMatchedPattern(element);

    return `${pattern} (${score}% confidence): "${text.substring(0, 50)}"`;
  }

  /**
   * Check if element should be excluded from scanning
   */
  private isExcluded(element: HTMLElement): boolean {
    // Exclude extension UI elements
    if (element.id?.includes('extension') || element.className?.includes('extension')) {
      return true;
    }

    // Exclude hidden elements
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return true;
    }

    // Exclude very small elements
    const rect = element.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) {
      return true;
    }

    return false;
  }

  /**
   * Get all detected elements
   */
  public getDetected(): DetectedElement[] {
    return this.detectedElements;
  }

  /**
   * Clear detection results
   */
  public clear(): void {
    this.detectedElements = [];
  }
}

// Export singleton instance
export const adDetector = new AdDetector();
