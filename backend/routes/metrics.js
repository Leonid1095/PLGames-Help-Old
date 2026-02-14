/**
 * Metrics API Routes
 * Track and analyze user safety metrics
 */

const express = require('express');
const db = require('../db');

const router = express.Router();

/**
 * GET /api/metrics/:user_id
 * Get comprehensive metrics for user
 */
router.get('/:user_id', (req, res) => {
  const { user_id } = req.params;
  const { date_from, date_to } = req.query;

  try {
    // Build query with optional date range
    let query = 'SELECT * FROM user_metrics WHERE user_id = ?';
    const params = [user_id];

    if (date_from) {
      query += ' AND date >= ?';
      params.push(date_from);
    }

    if (date_to) {
      query += ' AND date <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY date DESC LIMIT 30';

    const metrics = db.prepare(query).all(...params);

    // Calculate aggregated stats
    const aggregated = {
      total_warnings_shown: 0,
      total_warnings_accepted: 0,
      total_warnings_ignored: 0,
      total_ai_interventions: 0,
      total_prevented_downloads: 0,
      total_prevented_payments: 0,
      average_success_rate: 0,
    };

    metrics.forEach(m => {
      aggregated.total_warnings_shown += m.warnings_shown || 0;
      aggregated.total_warnings_accepted += m.warnings_accepted || 0;
      aggregated.total_warnings_ignored += m.warnings_ignored || 0;
      aggregated.total_ai_interventions += m.ai_interventions || 0;
      aggregated.total_prevented_downloads += m.prevented_downloads || 0;
      aggregated.total_prevented_payments += m.prevented_payments || 0;
    });

    if (aggregated.total_warnings_shown > 0) {
      aggregated.average_success_rate = 
        (aggregated.total_warnings_accepted / aggregated.total_warnings_shown) * 100;
    }

    res.json({
      success: true,
      user_id,
      metrics,
      aggregated,
    });
  } catch (error) {
    console.error('❌ Error fetching metrics:', error);
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

/**
 * POST /api/metrics/:user_id
 * Create or update metrics for today
 */
router.post('/:user_id', (req, res) => {
  const { user_id } = req.params;
  const {
    warnings_shown = 0,
    warnings_accepted = 0,
    warnings_ignored = 0,
    ai_interventions = 0,
    prevented_downloads = 0,
    prevented_payments = 0,
  } = req.body;

  try {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Calculate success rate
    const ai_success_rate = warnings_shown > 0 
      ? (warnings_accepted / warnings_shown) * 100 
      : 0;

    const stmt = db.prepare(`
      INSERT INTO user_metrics (
        user_id, date, warnings_shown, warnings_accepted, warnings_ignored,
        ai_interventions, ai_success_rate, prevented_downloads, prevented_payments,
        created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET
        warnings_shown = warnings_shown + excluded.warnings_shown,
        warnings_accepted = warnings_accepted + excluded.warnings_accepted,
        warnings_ignored = warnings_ignored + excluded.warnings_ignored,
        ai_interventions = ai_interventions + excluded.ai_interventions,
        ai_success_rate = (
          CASE 
            WHEN (warnings_shown + excluded.warnings_shown) > 0 
            THEN ((warnings_accepted + excluded.warnings_accepted) * 100.0 / (warnings_shown + excluded.warnings_shown))
            ELSE 0
          END
        ),
        prevented_downloads = prevented_downloads + excluded.prevented_downloads,
        prevented_payments = prevented_payments + excluded.prevented_payments,
        updated_at = excluded.updated_at
    `);

    stmt.run(
      user_id,
      today,
      warnings_shown,
      warnings_accepted,
      warnings_ignored,
      ai_interventions,
      ai_success_rate,
      prevented_downloads,
      prevented_payments,
      Date.now(),
      Date.now()
    );

    res.json({
      success: true,
      message: 'Metrics updated',
      date: today,
    });
  } catch (error) {
    console.error('❌ Error updating metrics:', error);
    res.status(500).json({ error: 'Failed to update metrics' });
  }
});

/**
 * GET /api/metrics/:user_id/summary
 * Get summary of user's safety performance
 */
router.get('/:user_id/summary', (req, res) => {
  const { user_id } = req.params;

  try {
    // Get last 30 days of metrics
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateFrom = thirtyDaysAgo.toISOString().split('T')[0];

    const metrics = db.prepare(`
      SELECT 
        SUM(warnings_shown) as total_warnings,
        SUM(warnings_accepted) as total_accepted,
        SUM(warnings_ignored) as total_ignored,
        SUM(ai_interventions) as total_interventions,
        SUM(prevented_downloads) as total_prevented_downloads,
        SUM(prevented_payments) as total_prevented_payments,
        AVG(ai_success_rate) as avg_success_rate
      FROM user_metrics
      WHERE user_id = ? AND date >= ?
    `).get(user_id, dateFrom);

    // Get profile info
    const profile = db.prepare('SELECT profile_type FROM user_profiles WHERE user_id = ?').get(user_id);

    res.json({
      success: true,
      user_id,
      profile_type: profile?.profile_type || 'adult',
      period: '30 days',
      summary: {
        total_warnings: metrics?.total_warnings || 0,
        total_accepted: metrics?.total_accepted || 0,
        total_ignored: metrics?.total_ignored || 0,
        total_interventions: metrics?.total_interventions || 0,
        prevented_downloads: metrics?.total_prevented_downloads || 0,
        prevented_payments: metrics?.total_prevented_payments || 0,
        success_rate: metrics?.avg_success_rate || 0,
      },
    });
  } catch (error) {
    console.error('❌ Error fetching summary:', error);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

/**
 * POST /api/metrics/:user_id/increment
 * Increment specific metric by 1 (convenience endpoint)
 */
router.post('/:user_id/increment', (req, res) => {
  const { user_id } = req.params;
  const { metric } = req.body;

  const allowedMetrics = [
    'warnings_shown',
    'warnings_accepted',
    'warnings_ignored',
    'ai_interventions',
    'prevented_downloads',
    'prevented_payments',
  ];

  if (!metric || !allowedMetrics.includes(metric)) {
    return res.status(400).json({ 
      error: 'Invalid metric. Allowed: ' + allowedMetrics.join(', ') 
    });
  }

  try {
    const today = new Date().toISOString().split('T')[0];

    const stmt = db.prepare(`
      INSERT INTO user_metrics (user_id, date, ${metric}, created_at, updated_at)
      VALUES (?, ?, 1, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET
        ${metric} = ${metric} + 1,
        updated_at = excluded.updated_at
    `);

    stmt.run(user_id, today, Date.now(), Date.now());

    res.json({
      success: true,
      message: `${metric} incremented`,
      date: today,
    });
  } catch (error) {
    console.error('❌ Error incrementing metric:', error);
    res.status(500).json({ error: 'Failed to increment metric' });
  }
});

module.exports = router;
