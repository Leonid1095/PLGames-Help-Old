// Background service worker for extension
import { riskDecisionEngine as unifiedRiskDecisionEngine } from './engines/unified-decision-engine.js';
function mapLegacyActionType(legacyType) {
    switch (legacyType) {
        case 'download': return 'download';
        case 'payment': return 'payment';
        case 'form': return 'form_submission';
        case 'suspicious-button': return 'click';
        case 'redirect': return 'navigation';
        default: return 'click';
    }
}
console.log('🛡️ AI Safety Extension background script loaded');
// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
        case 'TOGGLE_PROTECTION':
            console.log('Protection toggled:', message.enabled);
            sendResponse({ success: true });
            break;
        case 'PAUSE_PROTECTION':
            console.log('Protection paused for', message.minutes, 'minutes');
            sendResponse({ success: true });
            break;
        case 'REPORT_SITE':
            console.log('Site reported:', message.url, message.reason);
            // Here you would send the report to your backend
            sendResponse({ success: true });
            break;
        case 'OPEN_POPUP':
            chrome.action.openPopup();
            sendResponse({ success: true });
            break;
        case 'EVALUATE_RISK':
            // Evaluate risk using NEW unified decision engine
            try {
                const input = message.riskInput;
                // Map legacy input to new engine format
                const engineParams = {
                    domainSignals: {
                        scamScore: 0,
                        reputation: input.siteReputation || 'unknown',
                        isNewDomain: false, // TODO: Fetch from backend/storage
                    },
                    pageSignals: {
                        hasUrgency: input.context.urgencyDetected || false,
                        hasFakeElements: false,
                        hasPhishingKeywords: input.type === 'form' || input.type === 'payment',
                        obfuscationScore: 0
                    },
                    userAction: {
                        type: mapLegacyActionType(input.type),
                        details: input.context.filename || input.context.buttonText || input.context.url
                    },
                    userProfile: input.userProfile
                };
                const result = unifiedRiskDecisionEngine(engineParams);
                // Map result back to legacy format for frontend compatibility
                const legacyDecision = {
                    level: result.riskLevel,
                    score: result.debug.score,
                    reasons: result.reasons,
                    actions: {
                        warn: result.reactions.showWarning,
                        hideElement: result.reactions.hideElement,
                        delayAction: result.reactions.delayActionMs / 1000,
                        suggestAI: result.reactions.suggestAI,
                        requireChecklist: result.reactions.requireChecklist
                    },
                    // Basic message construction (will be refined in UI)
                    message: {
                        title: result.riskLevel === 'DANGER' ? '🛑 Опасность' : '⚠️ Внимание',
                        body: result.reasons.join('\n'),
                        tone: result.riskLevel === 'DANGER' ? 'firm' : 'calm'
                    },
                    buttons: [] // UI handles this based on actions
                };
                sendResponse({ success: true, decision: legacyDecision });
            }
            catch (err) {
                console.error('Failed to evaluate risk:', err);
                sendResponse({ success: false, error: 'Failed to evaluate risk' });
            }
            break;
        case 'ASK_AI_ABOUT_RISK':
            // Handle AI request
            handleAIRequest(message.context)
                .then(aiResponse => sendResponse({ success: true, aiResponse }))
                .catch(err => {
                console.error('AI request failed:', err);
                sendResponse({ success: false, error: 'AI request failed' });
            });
            return true; // Keep channel open for async response
        default:
            console.log('Unknown message type:', message.type);
            sendResponse({ success: false, error: 'Unknown message type' });
    }
    return true; // Keep the message channel open for async response
});
/**
 * Handle AI request about risk
 */
async function handleAIRequest(context) {
    try {
        const response = await fetch('https://plgames-help-old.duckdns.org/api/ai/analyze-context', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                riskLevel: context.risk.level,
                reasons: context.risk.reasons,
                pageType: context.risk.type,
                userProfile: context.profile,
                userAction: context.risk.type,
                context: context.page
            })
        });
        if (!response.ok) {
            throw new Error(`Backend error: ${response.status}`);
        }
        const data = await response.json();
        // Check if we got the structured response
        if (data.data && data.data.whatIsHappening) {
            // Format it nicely for the alert/popup
            // TODO: In the future, pass the raw JSON to UI for better rendering
            const r = data.data;
            return `Что происходит:\n${r.whatIsHappening}\n\nПочему это опасно:\n${r.whyIsItRisky}\n\nЧто делать:\n${r.saferOptions}`;
        }
        else {
            // Fallback
            return 'Извините, AI сейчас не может детально проанализировать эту ситуацию. Но будьте осторожны!';
        }
    }
    catch (err) {
        console.error('Failed to call AI backend:', err);
        return 'Не удалось связаться с AI помощником. Пожалуйста, проверьте подключение к серверу.';
    }
}
// Handle alarm for resuming protection
chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'resumeProtection') {
        console.log('Resuming protection after pause');
        // Update state
        const state = {
            enabled: true,
            paused: false
        };
        await chrome.storage.local.set({ extensionState: state });
        // Notify popup if open
        chrome.runtime.sendMessage({
            type: 'PROTECTION_RESUMED'
        }).catch(() => {
            // Popup might not be open, ignore error
        });
    }
});
