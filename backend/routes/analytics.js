/**
 * Analytics routes
 * Collects anonymous usage data with user consent
 */

const express = require('express');
const router = express.Router();
const db = require('../db');

// Initialize analytics table
db.exec(`
  CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event TEXT NOT NULL,
    category TEXT NOT NULL,
    action TEXT NOT NULL,
    label TEXT,
    value INTEGER,
    user_id TEXT NOT NULL,
    version TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

/**
 * POST /api/analytics
 * Track single analytics event
 */
router.post('/', (req, res) => {
  try {
    const {event, category, action, label, value, userId, version, timestamp } = req.body;

    if (!event || !category || !action || !userId) {
      return res.status(400).json({
        error: 'Missing required fields: event, category, action, userId'
      });
    }

    const stmt = db.prepare(`
      INSERT INTO analytics_events (event, category, action, label, value, user_id, version, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(event, category, action, label || null, value || null, userId, version || '1.0.0', timestamp || Date.now());

    res.json({ success: true });
  } catch (err) {
    console.error('Failed to store analytics event:', err);
    res.status(500).json({ error: 'Failed to store analytics event' });
  }
});

/**
 * POST /api/analytics/batch
 * Track multiple analytics events
 */
router.post('/batch', (req, res) => {
  try {
    const { events } = req.body;

    if (!events || !Array.isArray(events)) {
      return res.status(400).json({ error: 'Events array required' });
    }

    const stmt = db.prepare(`
      INSERT INTO analytics_events (event, category, action, label, value, user_id, version, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insert = db.transaction((eventsList) => {
      for (const evt of eventsList) {
        stmt.run(
          evt.event,
          evt.category,
          evt.action,
          evt.label || null,
          evt.value || null,
          evt.userId,
          evt.version || '1.0.0',
          evt.timestamp || Date.now()
        );
      }
    });

    insert(events);

    res.json({ success: true, count: events.length });
  } catch (err) {
    console.error('Failed to store analytics events:', err);
    res.status(500).json({ error: 'Failed to store analytics events' });
  }
});

/**
 * GET /api/analytics/stats
 * Get analytics statistics (admin)
 */
router.get('/stats', (req, res) => {
  try {
    const stats = {
      totalEvents: db.prepare('SELECT COUNT(*) as count FROM analytics_events').get().count,
      totalUsers: db.prepare('SELECT COUNT(DISTINCT user_id) as count FROM analytics_events').get().count,
      topEvents: db.prepare(`
        SELECT event, category, action, COUNT(*) as count
        FROM analytics_events
        GROUP BY event
        ORDER BY count DESC
        LIMIT 10
      `).all(),
      topCategories: db.prepare(`
        SELECT category, COUNT(*) as count
        FROM analytics_events
        GROUP BY category
        ORDER BY count DESC
        LIMIT 10
      `).all(),
      recentEvents: db.prepare(`
        SELECT *
        FROM analytics_events
        ORDER BY timestamp DESC
        LIMIT 50
      `).all()
    };

    res.json(stats);
  } catch (err) {
    console.error('Failed to get analytics stats:', err);
    res.status(500).json({ error: 'Failed to get analytics stats' });
  }
});

/**
 * DELETE /api/analytics/user/:userId
 * Delete all analytics data for a user (GDPR compliance)
 */
router.delete('/user/:userId', (req, res) => {
  try {
    const { userId } = req.params;

    const stmt = db.prepare('DELETE FROM analytics_events WHERE user_id = ?');
    const result = stmt.run(userId);

    res.json({ success: true, deleted: result.changes });
  } catch (err) {
    console.error('Failed to delete user analytics:', err);
    res.status(500).json({ error: 'Failed to delete user analytics' });
  }
});

module.exports = router;
