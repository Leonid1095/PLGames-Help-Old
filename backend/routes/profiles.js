/**
 * User Profiles API Routes
 * Manages user safety profiles (child, adult, senior)
 */

const express = require('express');
const db = require('../db');

const router = express.Router();

/**
 * POST /api/profiles
 * Create or update user profile
 */
router.post('/', (req, res) => {
  const { user_id, profile_type, parental_pin, auto_block_ads, max_downloads_per_day, risk_threshold } = req.body;

  // Validate
  if (!user_id || !profile_type) {
    return res.status(400).json({ error: 'Missing user_id or profile_type' });
  }

  if (!['child', 'adult', 'senior'].includes(profile_type)) {
    return res.status(400).json({ error: 'Invalid profile_type' });
  }

  try {
    // Check if profile exists
    const existing = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(user_id);

    const stmt = db.prepare(`
      INSERT INTO user_profiles (
        user_id, profile_type, parental_pin, 
        auto_block_ads, max_downloads_per_day, risk_threshold,
        created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        profile_type = excluded.profile_type,
        parental_pin = COALESCE(excluded.parental_pin, parental_pin),
        auto_block_ads = COALESCE(excluded.auto_block_ads, auto_block_ads),
        max_downloads_per_day = COALESCE(excluded.max_downloads_per_day, max_downloads_per_day),
        risk_threshold = COALESCE(excluded.risk_threshold, risk_threshold),
        updated_at = excluded.updated_at
    `);

    stmt.run(
      user_id,
      profile_type,
      parental_pin || null,
      auto_block_ads !== undefined ? auto_block_ads : 0,
      max_downloads_per_day || 50,
      risk_threshold || 70,
      Date.now(),
      Date.now()
    );

    res.json({
      success: true,
      message: `Profile ${existing ? 'updated' : 'created'}`,
      user_id,
      profile_type,
    });
  } catch (error) {
    console.error('❌ Error creating profile:', error);
    res.status(500).json({ error: 'Failed to create profile' });
  }
});

/**
 * GET /api/profiles/:user_id
 * Get user profile
 */
router.get('/:user_id', (req, res) => {
  const { user_id } = req.params;

  try {
    const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(user_id);

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json({
      user_id: profile.user_id,
      profile_type: profile.profile_type,
      warning_frequency: profile.warning_frequency || 'medium',
      language: profile.language || 'normal',
      auto_block_ads: Boolean(profile.auto_block_ads),
      max_downloads_per_day: profile.max_downloads_per_day,
      risk_threshold: profile.risk_threshold,
      created_at: profile.created_at,
      updated_at: profile.updated_at,
    });
  } catch (error) {
    console.error('❌ Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

/**
 * PATCH /api/profiles/:user_id
 * Update user profile settings
 */
router.patch('/:user_id', (req, res) => {
  const { user_id } = req.params;
  const { warning_frequency, language, auto_block_ads, max_downloads_per_day, risk_threshold } = req.body;

  try {
    const updateFields = [];
    const values = [];

    if (warning_frequency) {
      updateFields.push('warning_frequency = ?');
      values.push(warning_frequency);
    }
    if (language) {
      updateFields.push('language = ?');
      values.push(language);
    }
    if (auto_block_ads !== undefined) {
      updateFields.push('auto_block_ads = ?');
      values.push(auto_block_ads ? 1 : 0);
    }
    if (max_downloads_per_day !== undefined) {
      updateFields.push('max_downloads_per_day = ?');
      values.push(max_downloads_per_day);
    }
    if (risk_threshold !== undefined) {
      updateFields.push('risk_threshold = ?');
      values.push(risk_threshold);
    }

    updateFields.push('updated_at = ?');
    values.push(Date.now());

    values.push(user_id);

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const query = `UPDATE user_profiles SET ${updateFields.join(', ')} WHERE user_id = ?`;
    db.prepare(query).run(...values);

    res.json({ success: true, message: 'Profile updated' });
  } catch (error) {
    console.error('❌ Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

/**
 * POST /api/profiles/:user_id/verify-pin
 * Verify parental PIN
 */
router.post('/:user_id/verify-pin', (req, res) => {
  const { user_id } = req.params;
  const { pin } = req.body;

  if (!pin) {
    return res.status(400).json({ error: 'PIN required' });
  }

  try {
    const profile = db.prepare('SELECT parental_pin FROM user_profiles WHERE user_id = ?').get(user_id);

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    // Simple hash verification (same as frontend)
    const pinHash = hashPin(pin);
    const verified = pinHash === profile.parental_pin;

    res.json({
      verified,
      message: verified ? 'PIN verified' : 'Invalid PIN',
    });
  } catch (error) {
    console.error('❌ Error verifying PIN:', error);
    res.status(500).json({ error: 'Failed to verify PIN' });
  }
});

/**
 * Simple PIN hash - same as frontend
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

module.exports = router;
