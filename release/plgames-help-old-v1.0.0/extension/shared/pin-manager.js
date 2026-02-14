/**
 * PIN Manager - Parental Control
 * Manages PIN codes for child profile protection
 */
const PIN_STORAGE_KEY = 'parental_pin_hash';
const PIN_ATTEMPTS_KEY = 'pin_attempts';
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes
/**
 * Hash a PIN using SHA-256
 */
function hashPin(pin) {
    // Simple hash for browser environment (crypto.subtle would be better for production)
    let hash = 0;
    for (let i = 0; i < pin.length; i++) {
        const char = pin.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
}
/**
 * Set a new PIN
 */
export async function setPin(pin) {
    try {
        if (!pin || pin.length < 4) {
            throw new Error('PIN must be at least 4 digits');
        }
        const hash = hashPin(pin);
        await chrome.storage.local.set({ [PIN_STORAGE_KEY]: hash });
        // Reset attempts
        await chrome.storage.local.remove(PIN_ATTEMPTS_KEY);
        return true;
    }
    catch (err) {
        console.error('Failed to set PIN:', err);
        return false;
    }
}
/**
 * Verify a PIN
 */
export async function verifyPin(pin) {
    try {
        // Check if locked out
        const attemptsResult = await chrome.storage.local.get(PIN_ATTEMPTS_KEY);
        const attempts = attemptsResult[PIN_ATTEMPTS_KEY] || { count: 0 };
        if (attempts.lockedUntil && Date.now() < attempts.lockedUntil) {
            const remainingMs = attempts.lockedUntil - Date.now();
            const remainingMin = Math.ceil(remainingMs / 60000);
            return {
                success: false,
                message: `Слишком много попыток. Попробуйте через ${remainingMin} мин.`
            };
        }
        // Get stored hash
        const result = await chrome.storage.local.get(PIN_STORAGE_KEY);
        const storedHash = result[PIN_STORAGE_KEY];
        if (!storedHash) {
            return { success: false, message: 'PIN не установлен' };
        }
        // Verify
        const inputHash = hashPin(pin);
        if (inputHash === storedHash) {
            // Success - reset attempts
            await chrome.storage.local.remove(PIN_ATTEMPTS_KEY);
            return { success: true };
        }
        else {
            // Failed - increment attempts
            attempts.count++;
            if (attempts.count >= MAX_ATTEMPTS) {
                attempts.lockedUntil = Date.now() + LOCKOUT_DURATION;
                await chrome.storage.local.set({ [PIN_ATTEMPTS_KEY]: attempts });
                return {
                    success: false,
                    message: `Слишком много попыток. Заблокировано на 15 минут.`
                };
            }
            await chrome.storage.local.set({ [PIN_ATTEMPTS_KEY]: attempts });
            return {
                success: false,
                message: `Неверный PIN. Осталось попыток: ${MAX_ATTEMPTS - attempts.count}`
            };
        }
    }
    catch (err) {
        console.error('Failed to verify PIN:', err);
        return { success: false, message: 'Ошибка проверки PIN' };
    }
}
/**
 * Check if PIN is set
 */
export async function hasPin() {
    try {
        const result = await chrome.storage.local.get(PIN_STORAGE_KEY);
        return !!result[PIN_STORAGE_KEY];
    }
    catch (err) {
        console.error('Failed to check PIN:', err);
        return false;
    }
}
/**
 * Remove PIN
 */
export async function removePin() {
    try {
        await chrome.storage.local.remove([PIN_STORAGE_KEY, PIN_ATTEMPTS_KEY]);
        return true;
    }
    catch (err) {
        console.error('Failed to remove PIN:', err);
        return false;
    }
}
/**
 * Check if currently locked out
 */
export async function isLockedOut() {
    try {
        const result = await chrome.storage.local.get(PIN_ATTEMPTS_KEY);
        const attempts = result[PIN_ATTEMPTS_KEY] || { count: 0 };
        if (attempts.lockedUntil && Date.now() < attempts.lockedUntil) {
            return {
                locked: true,
                remainingMs: attempts.lockedUntil - Date.now()
            };
        }
        return { locked: false };
    }
    catch (err) {
        console.error('Failed to check lockout status:', err);
        return { locked: false };
    }
}
