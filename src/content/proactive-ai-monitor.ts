/**
 * Proactive AI Monitor
 * Automatically triggers AI intervention based on risk patterns
 */

import type { UserProfile } from '../types/profiles';
import { showSoftControl, injectSoftControlStyles } from './soft-control-modal';

export interface ProactiveContext {
  pageUrl: string;
  pageTitle: string;
  domain: string;
  userProfile: UserProfile;
  detectedRisks: string[];
  riskScore: number;
}

export class ProactiveAIMonitor {
  private isEnabled = true;
  private userProfile: UserProfile = 'adult';
  private interventionHistory: Set<string> = new Set();
  private riskPatterns: Map<string, number> = new Map();

  /**
   * Initialize proactive monitor
   */
  async init() {
    // Load user profile
    await this.loadProfile();

    // Inject styles
    injectSoftControlStyles();

    // Setup monitors
    this.monitorPaymentAndUrgency();
    this.monitorSuspiciousDownloads();
    this.monitorPhishingPatterns();
    this.monitorFormSubmissions();

    console.log('✓ Proactive AI Monitor initialized');
  }

  /**
   * Load user profile
   */
  private async loadProfile() {
    try {
      const result = await chrome.storage.sync.get(['userProfile']);
      const userProfile = result.userProfile as { profile_type?: string } | undefined;
      this.userProfile = (userProfile?.profile_type as UserProfile) || 'adult';
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  }

  /**
   * Monitor for payment + urgency combination
   */
  private monitorPaymentAndUrgency() {
    let hasPaymentForm = false;
    let hasUrgencyText = false;

    // Check for payment forms
    const checkPaymentForms = () => {
      const paymentSelectors = [
        'input[name*="card"]',
        'input[autocomplete="cc-number"]',
        'input[type="tel"][maxlength="19"]'
      ];

      const hasPayment = paymentSelectors.some(selector => 
        document.querySelector(selector) !== null
      );

      if (hasPayment && !hasPaymentForm) {
        hasPaymentForm = true;
        this.riskPatterns.set('payment', 50);
        this.evaluateIntervention();
      }
    };

    // Check for urgency text
    const checkUrgencyText = () => {
      const urgencyPatterns = [
        /срочно/i,
        /ограниченное время/i,
        /только сегодня/i,
        /осталось \d+ мин/i,
        /urgent/i,
        /limited time/i,
        /expires soon/i,
        /act now/i
      ];

      const bodyText = document.body.textContent || '';
      const hasUrgency = urgencyPatterns.some(pattern => pattern.test(bodyText));

      if (hasUrgency && !hasUrgencyText) {
        hasUrgencyText = true;
        this.riskPatterns.set('urgency', 30);
        this.evaluateIntervention();
      }
    };

    // Check now and on DOM changes
    checkPaymentForms();
    checkUrgencyText();

    const observer = new MutationObserver(() => {
      checkPaymentForms();
      checkUrgencyText();
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  /**
   * Monitor for suspicious downloads
   */
  private monitorSuspiciousDownloads() {
    document.addEventListener('click', (e) => {
      const link = (e.target as HTMLElement).closest('a');
      if (!link) return;

      const href = link.getAttribute('href') || '';
      const dangerousExtensions = /\.(exe|apk|dmg|msi|bat|sh|scr|vbs)$/i;

      if (dangerousExtensions.test(href)) {
        // Check if from unknown domain
        const linkDomain = new URL(href, window.location.href).hostname;
        const currentDomain = window.location.hostname;

        if (linkDomain !== currentDomain) {
          this.riskPatterns.set('suspicious-download', 70);
          this.evaluateIntervention();
        }
      }
    }, true);
  }

  /**
   * Monitor for phishing patterns
   */
  private monitorPhishingPatterns() {
    const checkPhishing = () => {
      const domain = window.location.hostname;
      const title = document.title;

      // Check for common phishing indicators
      const phishingIndicators = [
        // Domain spoofing
        /paypal.*verify/i,
        /amazon.*account/i,
        /google.*security/i,
        /microsoft.*login/i,
        // Suspicious patterns
        /verify.*account/i,
        /suspended.*account/i,
        /unusual.*activity/i,
        /confirm.*identity/i
      ];

      const text = title + ' ' + (document.body.textContent || '').slice(0, 1000);
      const hasPhishingPattern = phishingIndicators.some(pattern => pattern.test(text));

      // Check for HTTPS
      const isHttps = window.location.protocol === 'https:';

      if (hasPhishingPattern && !isHttps) {
        this.riskPatterns.set('phishing', 90);
        this.evaluateIntervention();
      }
    };

    setTimeout(checkPhishing, 2000); // Wait for page to load
  }

  /**
   * Monitor form submissions
   */
  private monitorFormSubmissions() {
    document.addEventListener('submit', async (e) => {
      const form = e.target as HTMLFormElement;
      
      // Check for sensitive fields
      const hasSensitiveFields = Array.from(form.elements).some(el => {
        const name = (el as HTMLInputElement).name || '';
        const type = (el as HTMLInputElement).type || '';
        
        return (
          type === 'password' ||
          name.includes('ssn') ||
          name.includes('passport') ||
          name.includes('card')
        );
      });

      if (hasSensitiveFields) {
        // Check if HTTPS
        if (window.location.protocol !== 'https:') {
          e.preventDefault();
          this.triggerImmediateIntervention('form-insecure', 95);
        }
      }
    }, true);
  }

  /**
   * Evaluate if intervention is needed
   */
  private evaluateIntervention() {
    // Calculate total risk score
    let totalRisk = 0;
    this.riskPatterns.forEach(score => {
      totalRisk += score;
    });

    // Get profile-specific threshold
    const thresholds = {
      child: 40,
      adult: 70,
      senior: 50
    };

    const threshold = thresholds[this.userProfile];

    // Trigger intervention if threshold exceeded
    if (totalRisk >= threshold) {
      const interventionKey = Array.from(this.riskPatterns.keys()).sort().join('+');
      
      // Don't show same intervention twice
      if (this.interventionHistory.has(interventionKey)) {
        return;
      }

      this.interventionHistory.add(interventionKey);
      this.triggerIntervention(interventionKey, totalRisk);
    }
  }

  /**
   * Trigger AI intervention
   */
  private async triggerIntervention(riskKey: string, riskScore: number) {
    const context: ProactiveContext = {
      pageUrl: window.location.href,
      pageTitle: document.title,
      domain: window.location.hostname,
      userProfile: this.userProfile,
      detectedRisks: Array.from(this.riskPatterns.keys()),
      riskScore
    };

    // Get AI analysis
    const aiResponse = await this.getAIAnalysis(context);

    // Show appropriate soft control based on profile and risk
    const controlType = this.selectControlType(riskScore);

    showSoftControl({
      type: controlType,
      title: this.getInterventionTitle(riskScore),
      message: aiResponse || this.getDefaultMessage(riskKey),
      profile: this.userProfile,
      countdownSeconds: this.getCountdownDuration(riskScore),
      checklistItems: this.getChecklistItems(riskKey),
      onContinue: () => {
        console.log('User chose to continue despite AI warning');
      },
      onCancel: () => {
        console.log('User cancelled risky action');
        // Optionally navigate away
        if (riskScore >= 90) {
          window.history.back();
        }
      }
    });
  }

  /**
   * Trigger immediate intervention (for critical risks)
   */
  private triggerImmediateIntervention(riskType: string, riskScore: number) {
    showSoftControl({
      type: 'countdown',
      title: '🚨 ОПАСНОСТЬ!',
      message: this.getCriticalMessage(riskType),
      profile: this.userProfile,
      countdownSeconds: 10,
      onContinue: () => {
        console.log('User continued despite critical warning');
      },
      onCancel: () => {
        window.history.back();
      }
    });
  }

  /**
   * Get AI analysis from backend
   */
  private async getAIAnalysis(context: ProactiveContext): Promise<string | null> {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'ASK_AI_ABOUT_RISK',
        context: {
          page: {
            url: context.pageUrl,
            title: context.pageTitle,
            domain: context.domain
          },
          risk: {
            patterns: context.detectedRisks,
            score: context.riskScore
          },
          profile: context.userProfile
        }
      });

      return response?.aiResponse || null;
    } catch (err) {
      console.error('Failed to get AI analysis:', err);
      return null;
    }
  }

  /**
   * Select appropriate control type
   */
  private selectControlType(riskScore: number): 'pause-confirm' | 'checklist' | 'countdown' {
    if (this.userProfile === 'child') {
      return 'checklist';
    }

    if (riskScore >= 80) {
      return 'countdown';
    }

    return 'pause-confirm';
  }

  /**
   * Get intervention title
   */
  private getInterventionTitle(riskScore: number): string {
    if (riskScore >= 80) {
      return '🚨 Высокий риск!';
    } else if (riskScore >= 60) {
      return '⚠️ Будьте осторожны!';
    } else {
      return '💡 Обратите внимание';
    }
  }

  /**
   * Get default message
   */
  private getDefaultMessage(riskKey: string): string {
    const messages: Record<string, string> = {
      'payment+urgency': 'Обнаружено сочетание платёжной формы и срочности. Мошенники часто используют эту тактику, чтобы заставить людей действовать необдуманно.',
      'suspicious-download': 'Попытка скачать подозрительный файл с неизвестного источника. Это может быть вредоносное ПО.',
      'phishing': 'Обнаружены признаки фишинга. Этот сайт может пытаться украсть ваши данные.',
      'form-insecure': 'Небезопасная отправка формы! Сайт не использует HTTPS, ваши данные могут быть перехвачены.'
    };

    return messages[riskKey] || 'Обнаружена подозрительная активность на этой странице.';
  }

  /**
   * Get critical message
   */
  private getCriticalMessage(riskType: string): string {
    const messages: Record<string, string> = {
      'form-insecure': 'Этот сайт пытается отправить ваши данные без шифрования! Ваши пароли и личная информация могут быть украдены. Настоятельно рекомендуем покинуть эту страницу.'
    };

    return messages[riskType] || 'Обнаружена критическая угроза безопасности!';
  }

  /**
   * Get countdown duration
   */
  private getCountdownDuration(riskScore: number): number {
    if (riskScore >= 90) return 10;
    if (riskScore >= 70) return 7;
    return 5;
  }

  /**
   * Get checklist items
   */
  private getChecklistItems(riskKey: string): string[] {
    const checklists: Record<string, string[]> = {
      'payment+urgency': [
        'Я спросил разрешения у взрослых',
        'Я проверил, что это настоящий магазин',
        'Мне действительно нужна эта покупка'
      ],
      'suspicious-download': [
        'Я знаю, что скачиваю',
        'Я доверяю этому сайту',
        'Взрослые разрешили мне это скачать'
      ],
      'phishing': [
        'Я проверил адрес сайта',
        'Я уверен, что это не подделка',
        'Я не буду вводить пароли'
      ]
    };

    return checklists[riskKey] || [
      'Я понимаю риски',
      'Я проверил безопасность',
      'Я готов продолжить'
    ];
  }
}

// Export singleton
export const proactiveAIMonitor = new ProactiveAIMonitor();
