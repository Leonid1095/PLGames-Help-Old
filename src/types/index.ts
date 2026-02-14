/**
 * Core Types - Re-export from specialized modules
 */
export * from './profiles';
export * from './ai';
export * from './ad-detection';
export * from './soft-control';

/**
 * Legacy types (backward compatibility)
 */
export interface SafetyStatus {
    isSafe: boolean;
    message: string;
}

export interface UserSettings {
    enableModeration: boolean;
    reportThreshold: number;
    subscriptionLevel: 'free' | 'premium';
}

export interface ContentScriptMessage {
    type: 'DANGER_DETECTED' | 'UPDATE_STATUS' | 'PROFILE_CHANGED' | 'INTERVENTION_NEEDED';
    payload: any;
}

export interface BackgroundMessage {
    type: 'REPORT_ACTION' | 'GET_SETTINGS' | 'ANALYZE_CONTEXT' | 'SOFT_CONTROL_NEEDED';
    payload?: any;
}

export interface PopupState {
    safetyStatus: SafetyStatus;
    userSettings: UserSettings;
}