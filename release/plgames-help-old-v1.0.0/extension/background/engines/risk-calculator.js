/**
 * Risk Calculator
 * Calculates risk score based on context and user profile
 */
import { PROFILE_TEMPLATES } from '../../types/profiles';
export class RiskCalculator {
    /**
     * Calculate risk for given context
     */
    calculateRisk(context) {
        let baseScore = 0;
        const factors = [];
        // 1. Analyze page context
        baseScore += this.analyzePageRisks(context.page.detectedRisks, factors);
        // 2. Analyze user action
        baseScore += this.analyzeActionRisk(context.action.type, factors);
        // 3. Analyze user behavior patterns
        baseScore += this.analyzeUserBehavior(context.user, factors);
        // 4. Apply profile-based multiplier
        const profileAdjustedScore = this.applyProfileMultiplier(baseScore, context.user.profile);
        // Determine intervention
        const profileThreshold = PROFILE_TEMPLATES[context.user.profile]?.riskThreshold || 70;
        const shouldIntervene = profileAdjustedScore >= profileThreshold;
        return {
            score: Math.min(100, baseScore),
            level: baseScore < 40 ? 'low' : baseScore < 70 ? 'medium' : 'high',
            factors,
            profileAdjustedScore: Math.min(100, profileAdjustedScore),
            shouldIntervene,
        };
    }
    /**
     * Analyze detected page risks
     */
    analyzePageRisks(risks, factors) {
        let score = 0;
        for (const risk of risks) {
            switch (risk) {
                case 'fake_download':
                    score += 30;
                    factors.push('Fake download button detected');
                    break;
                case 'urgency':
                    score += 20;
                    factors.push('Urgency/pressure pattern detected');
                    break;
                case 'payment_form':
                    score += 25;
                    factors.push('Payment form on page');
                    break;
                case 'fake_alert':
                    score += 35;
                    factors.push('Fake system alert pattern');
                    break;
                case 'data_harvesting':
                    score += 15;
                    factors.push('Potential data harvesting form');
                    break;
            }
        }
        return score;
    }
    /**
     * Analyze risk of user action
     */
    analyzeActionRisk(actionType, factors) {
        let score = 0;
        switch (actionType) {
            case 'download':
                score += 25;
                factors.push('User attempting download');
                break;
            case 'payment':
                score += 40;
                factors.push('User attempting payment/transaction');
                break;
            case 'form_input':
                score += 15;
                factors.push('User submitting form');
                break;
            case 'navigation':
                score += 10;
                factors.push('User navigating to new page');
                break;
            case 'click':
                score += 5;
                factors.push('User clicking suspicious element');
                break;
        }
        return score;
    }
    /**
     * Analyze user behavior patterns
     */
    analyzeUserBehavior(user, factors) {
        let score = 0;
        // Multiple downloads in 24h
        if (user.downloadCount24h > 5) {
            score += 15;
            factors.push(`${user.downloadCount24h} downloads today (high frequency)`);
        }
        else if (user.downloadCount24h > 2) {
            score += 5;
        }
        // Multiple payments in 24h
        if (user.paymentCount24h > 2) {
            score += 20;
            factors.push(`${user.paymentCount24h} payment attempts today (unusual)`);
        }
        else if (user.paymentCount24h > 0) {
            score += 5;
        }
        // Rapid clicking (burst of actions)
        if (user.previousActions.length > 5) {
            const recentActions = user.previousActions.slice(0, 5);
            const timespan = this.getActionTimespan(recentActions);
            if (timespan < 10000) {
                // Less than 10 seconds
                score += 10;
                factors.push('Rapid action pattern detected');
            }
        }
        return score;
    }
    /**
     * Get timespan of recent actions (in milliseconds)
     */
    getActionTimespan(actions) {
        if (actions.length < 2)
            return 0;
        const times = actions
            .map((action) => {
            const timestamp = action.split(':')[1];
            return parseInt(timestamp, 10);
        })
            .filter((t) => !isNaN(t));
        if (times.length < 2)
            return 0;
        return times[0] - times[times.length - 1];
    }
    /**
     * Apply profile-based risk multiplier
     */
    applyProfileMultiplier(baseScore, profile) {
        const multipliers = {
            child: 1.5,
            adult: 1.0,
            senior: 1.3, // More aggressive for seniors
        };
        return baseScore * (multipliers[profile] || 1.0);
    }
    /**
     * Determine if intervention is needed
     */
    shouldIntervene(assessment) {
        return assessment.shouldIntervene;
    }
    /**
     * Get intervention severity
     */
    getInterventionSeverity(assessment) {
        if (assessment.profileAdjustedScore > 75)
            return 'high';
        if (assessment.profileAdjustedScore > 50)
            return 'medium';
        return 'low';
    }
}
export const riskCalculator = new RiskCalculator();
