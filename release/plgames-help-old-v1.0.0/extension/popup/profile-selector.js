/**
 * Profile Selector Component
 * Allows users to choose their safety profile (child, adult, senior)
 */
import { PROFILE_DESCRIPTIONS, PROFILE_ICONS } from '../types/profiles';
import { API_BASE_URL } from '../shared/config';
import { getUserId, safeFetch, handleApiError } from '../shared/utils';
/**
 * Initialize profile selector UI
 */
export async function initProfileSelector() {
    const currentProfile = await getCurrentProfile();
    renderProfileSelectorUI(currentProfile);
}
/**
 * Get current user profile from storage
 */
export async function getCurrentProfile() {
    return new Promise((resolve) => {
        chrome.storage.sync.get(['userProfile'], (result) => {
            resolve(result.userProfile || 'adult');
        });
    });
}
/**
 * Save profile to storage and backend
 */
export async function saveProfile(profile, parentalPin) {
    try {
        // Save to chrome storage
        await new Promise((resolve) => {
            chrome.storage.sync.set({
                userProfile: profile,
                ...(parentalPin && { parentalPin: hashPin(parentalPin) }),
            }, () => resolve());
        });
        // Save to backend
        const userId = getUserId();
        const response = await safeFetch(`${API_BASE_URL}/api/profiles`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: userId,
                profile_type: profile,
                parental_pin: parentalPin ? hashPin(parentalPin) : null,
            }),
        });
        if (!response.ok)
            throw new Error(`Backend error: ${response.status}`);
        console.log(`✅ Profile saved: ${profile}`);
        return true;
    }
    catch (error) {
        handleApiError(error, 'saveProfile');
        return false;
    }
}
/**
 * Verify parental PIN
 */
export async function verifyParentalPin(pin) {
    return new Promise((resolve) => {
        chrome.storage.sync.get(['parentalPin'], (result) => {
            const storedPin = result.parentalPin;
            const inputHash = hashPin(pin);
            resolve(storedPin === inputHash);
        });
    });
}
/**
 * Simple PIN hash (not cryptographic - just for simple protection)
 */
function hashPin(pin) {
    let hash = 0;
    for (let i = 0; i < pin.length; i++) {
        const char = pin.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(36);
}
/**
 * Render profile selector UI
 */
function renderProfileSelectorUI(currentProfile) {
    const container = document.getElementById('profile-selector');
    if (!container)
        return;
    const profiles = ['child', 'adult', 'senior'];
    container.innerHTML = `
    <div class="profile-header">
      <h2>🛡️ Choose Your Safety Profile</h2>
      <p>Different settings for different needs</p>
    </div>
    
    <div class="profile-cards">
      ${profiles
        .map((profile) => `
        <div class="profile-card ${profile === currentProfile ? 'active' : ''}" 
             data-profile="${profile}">
          <div class="profile-emoji">${PROFILE_ICONS[profile]}</div>
          <h3>${profile.charAt(0).toUpperCase() + profile.slice(1)}</h3>
          <p class="profile-description">${PROFILE_DESCRIPTIONS[profile]}</p>
          <button class="profile-select-btn" data-profile="${profile}">
            ${profile === currentProfile ? '✓ Selected' : 'Select'}
          </button>
        </div>
      `)
        .join('')}
    </div>

    <div id="profile-modal" class="modal hidden">
      <div class="modal-content">
        <span class="close">&times;</span>
        <h2 id="modal-title"></h2>
        <div id="modal-body"></div>
      </div>
    </div>
  `;
    // Add event listeners
    document.querySelectorAll('.profile-select-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const profile = e.target.getAttribute('data-profile');
            handleProfileSelection(profile);
        });
    });
    // Close modal
    document.querySelector('.close')?.addEventListener('click', () => {
        document.getElementById('profile-modal')?.classList.add('hidden');
    });
}
/**
 * Handle profile selection with optional PIN
 */
async function handleProfileSelection(profile) {
    const currentProfile = await getCurrentProfile();
    // If switching from child to other OR to child, require PIN verification
    if ((currentProfile === 'child' && profile !== 'child') || profile === 'child') {
        const modal = document.getElementById('profile-modal');
        if (!modal)
            return;
        const title = document.getElementById('modal-title');
        const body = document.getElementById('modal-body');
        if (profile === 'child') {
            // Setting child mode - ask for PIN
            if (title)
                title.textContent = '🔐 Set Parental Protection PIN';
            if (body) {
                body.innerHTML = `
          <p>This PIN will protect the child profile from being changed.</p>
          <input type="password" id="pin-input" placeholder="Enter a 4-digit PIN" maxlength="4">
          <input type="password" id="pin-confirm" placeholder="Confirm PIN" maxlength="4">
          <button id="pin-confirm-btn">Set PIN & Activate Child Mode</button>
        `;
                document.getElementById('pin-confirm-btn')?.addEventListener('click', async () => {
                    const pin = document.getElementById('pin-input')?.value || '';
                    const confirm = document.getElementById('pin-confirm')?.value || '';
                    if (pin !== confirm) {
                        alert('⚠️ PINs do not match!');
                        return;
                    }
                    if (pin.length < 4) {
                        alert('⚠️ PIN must be at least 4 digits!');
                        return;
                    }
                    const saved = await saveProfile('child', pin);
                    if (saved) {
                        alert('✅ Child mode activated!');
                        location.reload();
                    }
                });
            }
            modal.classList.remove('hidden');
        }
        else if (currentProfile === 'child') {
            // Leaving child mode - verify PIN
            if (title)
                title.textContent = '🔐 Enter Parental PIN';
            if (body) {
                body.innerHTML = `
          <p>Enter the PIN to switch from Child mode.</p>
          <input type="password" id="pin-input" placeholder="Enter PIN" maxlength="4">
          <button id="pin-verify-btn">Verify PIN</button>
        `;
                document.getElementById('pin-verify-btn')?.addEventListener('click', async () => {
                    const pin = document.getElementById('pin-input')?.value || '';
                    const verified = await verifyParentalPin(pin);
                    if (!verified) {
                        alert('❌ Incorrect PIN!');
                        return;
                    }
                    const saved = await saveProfile(profile);
                    if (saved) {
                        alert('✅ Profile changed!');
                        location.reload();
                    }
                });
            }
            modal.classList.remove('hidden');
        }
    }
    else {
        // Simple profile change without PIN
        const saved = await saveProfile(profile);
        if (saved) {
            location.reload();
        }
    }
}
/**
 * CSS Styles for profile selector
 */
export const PROFILE_SELECTOR_STYLES = `
.profile-header {
  text-align: center;
  margin-bottom: 24px;
  padding: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
  color: white;
}

.profile-header h2 {
  margin: 0;
  font-size: 20px;
}

.profile-header p {
  margin: 8px 0 0 0;
  font-size: 14px;
  opacity: 0.9;
}

.profile-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}

.profile-card {
  padding: 16px;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  text-align: center;
  transition: all 0.3s ease;
  cursor: pointer;
  background: white;
}

.profile-card:hover {
  border-color: #667eea;
  background: #f8f9ff;
}

.profile-card.active {
  border-color: #667eea;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1));
}

.profile-emoji {
  font-size: 32px;
  margin-bottom: 8px;
}

.profile-card h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.profile-description {
  margin: 8px 0;
  font-size: 12px;
  color: #666;
  line-height: 1.4;
}

.profile-select-btn {
  width: 100%;
  padding: 8px;
  margin-top: 8px;
  border: none;
  border-radius: 4px;
  background: #667eea;
  color: white;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.profile-select-btn:hover {
  background: #5568d3;
}

.profile-card.active .profile-select-btn {
  background: #667eea;
  opacity: 0.7;
}

.modal {
  display: flex;
  position: fixed;
  z-index: 9999;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  align-items: center;
  justify-content: center;
}

.modal.hidden {
  display: none;
}

.modal-content {
  background: white;
  padding: 24px;
  border-radius: 8px;
  max-width: 400px;
  position: relative;
}

.close {
  position: absolute;
  right: 12px;
  top: 12px;
  font-size: 24px;
  font-weight: bold;
  cursor: pointer;
  color: #999;
}

.close:hover {
  color: #333;
}

.modal-content h2 {
  margin-top: 0;
  color: #333;
}

.modal-content input {
  width: 100%;
  padding: 10px;
  margin: 8px 0;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  box-sizing: border-box;
}

.modal-content button {
  width: 100%;
  padding: 10px;
  margin-top: 16px;
  border: none;
  border-radius: 4px;
  background: #667eea;
  color: white;
  font-weight: 600;
  cursor: pointer;
}

.modal-content button:hover {
  background: #5568d3;
}
`;
