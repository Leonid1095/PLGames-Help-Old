/**
 * Report Feedback API Extension
 * Allows users to provide feedback on reports
 */

const express = require('express');
const db = require('../db');

const router = express.Router();

/**
 * POST /api/reports/:id/feedback
 * Submit feedback on a report
 */
router.post('/:id/feedback', (req, res) => {
  const { id } = req.params;
  const { helpful, money_lost, money_lost_currency = 'USD', user_comment } = req.body;

  // Validate report exists
  const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
  if (!report) {
    return res.status(404).json({ error: 'Report not found' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO report_feedback (
        report_id, helpful, money_lost, money_lost_currency, user_comment, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      id,
      helpful !== undefined ? (helpful ? 1 : 0) : null,
      money_lost || null,
      money_lost_currency,
      user_comment || null,
      Date.now()
    );

    res.json({
      success: true,
      feedback_id: result.lastInsertRowid,
      message: 'Feedback submitted successfully',
    });
  } catch (error) {
    console.error('❌ Error submitting feedback:', error);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

/**
 * GET /api/reports/:id/feedback
 * Get all feedback for a report
 */
router.get('/:id/feedback', (req, res) => {
  const { id } = req.params;

  try {
    const feedback = db.prepare(`
      SELECT * FROM report_feedback WHERE report_id = ? ORDER BY created_at DESC
    `).all(id);

    // Calculate statistics
    const stats = {
      total_feedback: feedback.length,
      helpful_count: feedback.filter(f => f.helpful === 1).length,
      not_helpful_count: feedback.filter(f => f.helpful === 0).length,
      total_money_lost: feedback.reduce((sum, f) => sum + (f.money_lost || 0), 0),
      average_money_lost: 0,
    };

    const feedbackWithLoss = feedback.filter(f => f.money_lost > 0);
    if (feedbackWithLoss.length > 0) {
      stats.average_money_lost = stats.total_money_lost / feedbackWithLoss.length;
    }

    res.json({
      success: true,
      report_id: id,
      feedback: feedback.map(f => ({
        id: f.id,
        helpful: f.helpful === 1 ? true : f.helpful === 0 ? false : null,
        money_lost: f.money_lost,
        money_lost_currency: f.money_lost_currency,
        user_comment: f.user_comment,
        created_at: f.created_at,
      })),
      stats,
    });
  } catch (error) {
    console.error('❌ Error fetching feedback:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

/**
 * GET /api/reports/feedback/stats
 * Get aggregate feedback statistics
 */
router.get('/feedback/stats', (req, res) => {
  try {
    const stats = db.prepare(`
      SELECT 
        COUNT(*) as total_feedback,
        SUM(CASE WHEN helpful = 1 THEN 1 ELSE 0 END) as helpful_count,
        SUM(CASE WHEN helpful = 0 THEN 1 ELSE 0 END) as not_helpful_count,
        SUM(money_lost) as total_money_lost,
        AVG(money_lost) as average_money_lost,
        COUNT(CASE WHEN money_lost > 0 THEN 1 END) as reports_with_loss
      FROM report_feedback
    `).get();

    res.json({
      success: true,
      stats: {
        total_feedback: stats.total_feedback || 0,
        helpful_count: stats.helpful_count || 0,
        not_helpful_count: stats.not_helpful_count || 0,
        total_money_lost: stats.total_money_lost || 0,
        average_money_lost: stats.average_money_lost || 0,
        reports_with_loss: stats.reports_with_loss || 0,
        helpfulness_rate: stats.total_feedback > 0 
          ? ((stats.helpful_count / stats.total_feedback) * 100) 
          : 0,
      },
    });
  } catch (error) {
    console.error('❌ Error fetching feedback stats:', error);
    res.status(500).json({ error: 'Failed to fetch feedback stats' });
  }
});

module.exports = router;
