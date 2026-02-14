/**
 * Soft Control Types - UI modals, pausing, confirmations
 */
/**
 * Hard boundaries - what soft control can NEVER do
 */
export const SOFT_CONTROL_RESTRICTIONS = {
    canAutoSubmitForms: false,
    canCancelPayments: false,
    canCloseTabs: false,
    canModifyPageContent: false,
    canBlockClicksCompletely: false,
    mustAlwaysShowUI: true,
    mustAlwaysLetUserDecide: true,
};
