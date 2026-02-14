/**
 * AI Response Generator
 * Generates contextual AI responses for dangerous actions
 */
import { API_BASE_URL } from '../../shared/config';
export class AIResponseGenerator {
    constructor() {
        this.apiBaseUrl = API_BASE_URL.replace('/api', '');
    }
    /**
     * Generate response for given context and risk assessment
     */
    async generateResponse(context, assessment) {
        const profile = context.user.profile;
        const severity = this.getSeverity(assessment);
        // If risk is low, no intervention needed
        if (!assessment.shouldIntervene) {
            return {
                whatIsHappening: 'Everything looks okay.',
                whyIsItRisky: 'No unusual patterns detected.',
                whatCanYouDo: 'You can proceed safely.',
                severity: 'low',
                interventionMode: 'none',
                suggestedAction: 'no_action',
                tone: 'simple',
                confidence: 1.0,
            };
        }
        // Generate structured response
        const response = {
            whatIsHappening: this.generateWhatIsHappening(context, profile),
            whyIsItRisky: this.generateWhyIsItRisky(context, assessment, profile),
            whatCanYouDo: this.generateWhatCanYouDo(context, assessment, profile),
            severity,
            interventionMode: this.getInterventionMode(assessment, profile),
            suggestedAction: this.getSuggestedAction(assessment, profile),
            tone: this.getTone(profile),
            context,
            confidence: Math.min(1, assessment.profileAdjustedScore / 100),
        };
        return response;
    }
    /**
     * Generate "What is happening" explanation
     */
    generateWhatIsHappening(context, profile) {
        const action = context.action.type;
        const elementText = context.action.elementText?.substring(0, 40) || 'this button';
        const templates = {
            child: {
                download: `You're about to download something from "${elementText}".`,
                payment: `You're about to make a payment. The website is asking for your information.`,
                form_input: `You're filling out a form. The website is collecting your personal information.`,
                click: `You clicked on something. Let's check if it's safe.`,
            },
            adult: {
                download: `Download initiated: "${elementText}"`,
                payment: `Payment request detected on this page.`,
                form_input: `Form submission in progress.`,
                click: `Potential risk detected with this action.`,
            },
            senior: {
                download: `You are about to download a file from "${elementText}". This is an important step that requires verification.`,
                payment: `A payment has been requested. Before you proceed, please review this carefully.`,
                form_input: `This website is asking for your personal information. This is where scammers often steal data.`,
                click: `You clicked on a button that triggered a suspicious action.`,
            },
        };
        const template = templates[profile][action] ||
            templates[profile]['click'];
        return template;
    }
    /**
     * Generate "Why is it risky" explanation
     */
    generateWhyIsItRisky(context, assessment, profile) {
        const factors = assessment.factors.join('. ');
        const riskExplanations = {
            child: {
                high: `This is dangerous because: ${factors}. These are common scam tactics. We're protecting you.`,
                medium: `Be careful. ${factors}. Similar patterns have been used to trick kids.`,
                low: 'This looks mostly safe, but stay alert.',
            },
            adult: {
                high: `Red flags detected: ${factors}. This combination is typical of phishing/scam sites.`,
                medium: `Suspicious pattern: ${factors}. Proceed with caution.`,
                low: 'Appears safe, but always stay vigilant.',
            },
            senior: {
                high: `WARNING: ${factors}. These are exactly the patterns used in scams targeting seniors. Do NOT proceed.`,
                medium: `CAUTION: ${factors}. This resembles known scam websites. Please verify independently before continuing.`,
                low: 'This appears safe, but remain cautious.',
            },
        };
        const explanation = riskExplanations[profile][assessment.level];
        return explanation;
    }
    /**
     * Generate "What can you do" suggestions
     */
    generateWhatCanYouDo(context, assessment, profile) {
        const suggestions = {
            child: {
                high: 'Stop. Ask an adult for help before continuing.',
                medium: "Stop and think. If you're unsure, ask an adult.",
                low: 'You can continue, but be careful.',
            },
            adult: {
                high: 'Close this tab. Go to the official website directly and verify the information.',
                medium: "Proceed at your own risk. I'd recommend closing this tab.",
                low: 'You can proceed normally.',
            },
            senior: {
                high: 'STOP and do NOT click anything. Call a family member or a trusted friend to verify this is legitimate.',
                medium: 'Please verify this independently. Open a new tab, go to the official company website.',
                low: 'You may proceed, but always verify information through official sources.',
            },
        };
        return suggestions[profile][assessment.level];
    }
    /**
     * Get tone string
     */
    getTone(profile) {
        return {
            child: 'simple',
            adult: 'normal',
            senior: 'detailed',
        }[profile];
    }
    /**
     * Get intervention mode
     */
    getInterventionMode(assessment, profile) {
        const score = assessment.profileAdjustedScore;
        if (profile === 'child') {
            if (score > 75)
                return 'warning';
            if (score > 50)
                return 'suggestion';
            return 'none';
        }
        else if (profile === 'senior') {
            if (score > 70)
                return 'warning';
            if (score > 45)
                return 'suggestion';
            return 'none';
        }
        else {
            // adult
            if (score > 80)
                return 'warning';
            if (score > 60)
                return 'suggestion';
            return 'none';
        }
    }
    /**
     * Get suggested soft control action
     */
    getSuggestedAction(assessment, profile) {
        const score = assessment.profileAdjustedScore;
        if (profile === 'child') {
            if (score > 75)
                return 'require_checklist'; // Make them confirm they understand
            if (score > 50)
                return 'pause_and_confirm';
            return 'no_action';
        }
        else if (profile === 'senior') {
            if (score > 75)
                return 'require_checklist';
            if (score > 50)
                return 'pause_and_confirm';
            return 'suggest_help';
        }
        else {
            // adult
            if (score > 80)
                return 'pause_and_confirm';
            if (score > 65)
                return 'suggest_help';
            return 'no_action';
        }
    }
    /**
     * Get severity level
     */
    getSeverity(assessment) {
        const score = assessment.profileAdjustedScore;
        if (score > 70)
            return 'high';
        if (score > 40)
            return 'medium';
        return 'low';
    }
    /**
     * Generate AI response via backend API (with fallback to local)
     */
    async generateAIResponse(context, assessment) {
        try {
            // Try to call backend API
            const response = await fetch(`${this.apiBaseUrl}/api/ai-copilot/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ context, assessment }),
            });
            if (response.ok) {
                const data = await response.json();
                return data;
            }
        }
        catch (error) {
            console.warn('⚠️ Backend API unavailable, using local generation:', error);
        }
        // Fallback to local generation
        return this.generateResponse(context, assessment);
    }
}
export const aiResponseGenerator = new AIResponseGenerator();
