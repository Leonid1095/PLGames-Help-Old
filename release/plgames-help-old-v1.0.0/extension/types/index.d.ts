export type SafetyIndicatorState = 'safe' | 'warning' | 'danger';
export interface ReputationCheck {
    domain: string;
    httpsValid: boolean;
    domainAge: number;
    redirectCount: number;
    localBlacklist: boolean;
    userReports: number;
    riskScore?: number;
}
export interface DangerousActionEvent {
    type: 'fake_download' | 'countdown_timer' | 'win_popup' | 'exe_download' | 'payment_form';
    confidence: number;
    explanation: string;
}
export interface ChecklistItem {
    id: string;
    question: string;
    isConfirmed: boolean;
}
export interface UserReport {
    url: string;
    reason: string;
    note?: string;
    timestamp: number;
    reportedBy?: string;
}
export interface AIRequest {
    userInput: string;
    context: 'text' | 'url' | 'phone';
    sessionId: string;
}
export interface SubscriptionStatus {
    isPremium: boolean;
    expiresAt?: number;
    userId?: string;
}
export interface ExtensionMessage {
    type: 'CHECK_REPUTATION' | 'REPORT_SITE' | 'ASK_AI' | 'VALIDATE_SUBSCRIPTION' | 'GET_CONFIG' | 'LOG_TELEMETRY';
    domain?: string;
    url?: string;
    reason?: string;
    note?: string;
    userInput?: string;
    sessionId?: string;
    event?: string;
    data?: any;
}
export interface ModerationTicket {
    id: string;
    url: string;
    reason: string;
    note?: string;
    status: 'new' | 'reviewing' | 'resolved';
    submittedAt: number;
    submittedBy: string;
    moderatorNotes?: string;
    verdict?: 'confirmed_risk' | 'false_alarm';
    reviewedAt?: number;
}
export interface RemoteConfig {
    version: string;
    rules: {
        httpsRequired: boolean;
        minDomainAgeDays: number;
        maxRedirects: number;
    };
    features: {
        aiAssistantEnabled: boolean;
        reportsEnabled: boolean;
        checklistEnabled: boolean;
    };
    blacklist: string[];
    whitelist: string[];
    signature?: string;
}
//# sourceMappingURL=index.d.ts.map