export const PROFILE_MATRIX = {
    child: {
        thresholds: {
            caution: 20,
            danger: 40,
        },
        features: {
            canDownload: false,
            canPay: false,
            strictAdBlocking: true,
            requirePinForBypass: true,
            showChecklist: true,
            suggestAi: false, // AI might be too complex, or simple usage
        },
        aiTone: 'simple',
        ui: {
            showDetailedReasons: false,
            buttonSize: 'large',
            simplifiedLanguage: true,
        },
    },
    adult: {
        thresholds: {
            caution: 40,
            danger: 70,
        },
        features: {
            canDownload: true,
            canPay: true,
            strictAdBlocking: false,
            requirePinForBypass: false,
            showChecklist: false,
            suggestAi: true, // Suggest AI for context
        },
        aiTone: 'balanced',
        ui: {
            showDetailedReasons: true,
            buttonSize: 'normal',
            simplifiedLanguage: false,
        },
    },
    senior: {
        thresholds: {
            caution: 30,
            danger: 60,
        },
        features: {
            canDownload: true,
            canPay: true,
            strictAdBlocking: true,
            requirePinForBypass: false,
            showChecklist: false,
            suggestAi: true, // "Ask for help"
        },
        aiTone: 'calm',
        ui: {
            showDetailedReasons: true,
            buttonSize: 'large',
            simplifiedLanguage: true, // No jargon
        },
    },
};
