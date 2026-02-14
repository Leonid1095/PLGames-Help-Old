/**
 * UNIFIED DECISION ENGINE
 * The single source of truth for all safety decisions.
 */
import { PROFILE_MATRIX } from '../../shared/profiles';
// --- Engine ---
export function riskDecisionEngine(params) {
    const { domainSignals, pageSignals, userAction, userProfile, historicalContext } = params;
    // 1. Calculate Base Risk Score (0-100)
    let score = 0;
    const reasons = [];
    // Domain signals
    score += domainSignals.scamScore || 0;
    if (domainSignals.reputation === 'danger') {
        score += 50;
        reasons.push('Сайт находится в черном списке');
    }
    else if (domainSignals.reputation === 'suspicious') {
        score += 30;
        reasons.push('Сайт выглядит подозрительно');
    }
    else if (domainSignals.reputation === 'unknown' && domainSignals.isNewDomain) {
        score += 20;
        reasons.push('Новый неизвестный сайт');
    }
    // Threat Intel overrides
    if (domainSignals.threatIntel?.malware) {
        score = 100;
        reasons.push('Обнаружен вирус (Google Safe Browsing)');
    }
    if (domainSignals.threatIntel?.phishing) {
        score = 100;
        reasons.push('Обнаружен фишинг (Google Safe Browsing)');
    }
    // Page signals
    if (pageSignals.hasUrgency) {
        score += 15;
        reasons.push('Сайт пытается вас поторопить');
    }
    if (pageSignals.hasFakeElements) {
        score += 20;
        reasons.push('Обнаружены ложные кнопки');
    }
    // Action multipliers
    if (userAction.type === 'download') {
        score *= 1.5; // Downloads are riskier
        if (domainSignals.reputation !== 'safe') {
            reasons.push('Скачивание файла с непроверенного сайта');
        }
    }
    if (userAction.type === 'payment') {
        score *= 1.8; // Payments are very risky
        if (domainSignals.reputation !== 'safe') {
            reasons.push('Ввод карты на непроверенном сайте');
        }
    }
    // Cap score
    score = Math.min(100, Math.round(score));
    // 2. Determine Level based on Profile
    const profileConfig = PROFILE_MATRIX[userProfile];
    let level = 'SAFE';
    if (score >= profileConfig.thresholds.danger) {
        level = 'DANGER';
    }
    else if (score >= profileConfig.thresholds.caution) {
        level = 'CAUTION';
    }
    // 3. Define Reactions
    const reactions = {
        showIndicator: true,
        showWarning: level !== 'SAFE',
        hideElement: false,
        requireChecklist: false,
        suggestAI: false,
        delayActionMs: 0,
        blockAction: false,
    };
    // Apply Profile Rules
    if (level === 'DANGER') {
        reactions.hideElement = true;
        reactions.suggestAI = profileConfig.features.suggestAi;
        // Child/Senior specific blocking
        if (!profileConfig.features.canDownload && userAction.type === 'download') {
            reactions.blockAction = true;
            reasons.push('Скачивание файлов отключено настройками безопасности');
        }
        if (!profileConfig.features.canPay && userAction.type === 'payment') {
            reactions.blockAction = true;
            reasons.push('Платежи отключены настройками безопасности');
        }
    }
    if (level === 'CAUTION') {
        reactions.delayActionMs = profileConfig.features.showChecklist ? 0 : 3000; // Delay if no checklist
        reactions.requireChecklist = profileConfig.features.showChecklist;
    }
    // Limit reasons to 3
    const finalReasons = reasons.slice(0, 3);
    if (finalReasons.length === 0 && level !== 'SAFE') {
        finalReasons.push('Подозрительная активность');
    }
    return {
        riskLevel: level,
        reasons: finalReasons,
        reactions,
        debug: { score, threshold: score >= profileConfig.thresholds.danger ? profileConfig.thresholds.danger : profileConfig.thresholds.caution }
    };
}
