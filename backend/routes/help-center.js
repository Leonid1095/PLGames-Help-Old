/**
 * Help Center API Routes
 * Provides educational articles for users (profile-specific)
 */

const express = require('express');
const db = require('../db');

const router = express.Router();

/**
 * GET /api/help/articles
 * Get all articles (optionally filtered by profile)
 */
router.get('/articles', (req, res) => {
  const { profile, category, language = 'en' } = req.query;

  try {
    let query = 'SELECT * FROM help_center_articles WHERE 1=1';
    const params = [];

    // Filter by profile (or show general articles)
    if (profile) {
      query += ' AND (profile_type = ? OR profile_type IS NULL)';
      params.push(profile);
    }

    // Filter by category
    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    // Filter by language
    query += ' AND language = ?';
    params.push(language);

    query += ' ORDER BY created_at DESC';

    const articles = db.prepare(query).all(...params);

    res.json({
      success: true,
      count: articles.length,
      articles: articles.map(article => ({
        id: article.id,
        title: article.title,
        content: article.content,
        category: article.category,
        profile_type: article.profile_type,
        language: article.language,
        created_at: article.created_at,
      })),
    });
  } catch (error) {
    console.error('❌ Error fetching articles:', error);
    res.status(500).json({ error: 'Failed to fetch articles' });
  }
});

/**
 * GET /api/help/articles/:id
 * Get single article by ID
 */
router.get('/articles/:id', (req, res) => {
  const { id } = req.params;

  try {
    const article = db.prepare('SELECT * FROM help_center_articles WHERE id = ?').get(id);

    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    res.json({
      success: true,
      article: {
        id: article.id,
        title: article.title,
        content: article.content,
        category: article.category,
        profile_type: article.profile_type,
        language: article.language,
        created_at: article.created_at,
        updated_at: article.updated_at,
      },
    });
  } catch (error) {
    console.error('❌ Error fetching article:', error);
    res.status(500).json({ error: 'Failed to fetch article' });
  }
});

/**
 * GET /api/help/search
 * Search articles by keyword
 */
router.get('/search', (req, res) => {
  const { q, profile, language = 'en' } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Search query required (q parameter)' });
  }

  try {
    let query = `
      SELECT * FROM help_center_articles 
      WHERE (title LIKE ? OR content LIKE ?)
      AND language = ?
    `;
    const searchPattern = `%${q}%`;
    const params = [searchPattern, searchPattern, language];

    // Optionally filter by profile
    if (profile) {
      query += ' AND (profile_type = ? OR profile_type IS NULL)';
      params.push(profile);
    }

    query += ' ORDER BY created_at DESC LIMIT 20';

    const results = db.prepare(query).all(...params);

    res.json({
      success: true,
      query: q,
      count: results.length,
      results: results.map(article => ({
        id: article.id,
        title: article.title,
        content: article.content.substring(0, 200) + '...', // Preview only
        category: article.category,
        profile_type: article.profile_type,
      })),
    });
  } catch (error) {
    console.error('❌ Error searching articles:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

/**
 * POST /api/help/articles
 * Create new article (admin only)
 */
router.post('/articles', (req, res) => {
  const { title, content, category, profile_type, language = 'en' } = req.body;

  if (!title || !content || !category) {
    return res.status(400).json({ error: 'Missing required fields: title, content, category' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO help_center_articles (
        title, content, category, profile_type, language, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      title,
      content,
      category,
      profile_type || null,
      language,
      Date.now(),
      Date.now()
    );

    res.json({
      success: true,
      article_id: result.lastInsertRowid,
      message: 'Article created successfully',
    });
  } catch (error) {
    console.error('❌ Error creating article:', error);
    res.status(500).json({ error: 'Failed to create article' });
  }
});

/**
 * PATCH /api/help/articles/:id
 * Update article (admin only)
 */
router.patch('/articles/:id', (req, res) => {
  const { id } = req.params;
  const { title, content, category, profile_type } = req.body;

  try {
    const updateFields = [];
    const values = [];

    if (title) {
      updateFields.push('title = ?');
      values.push(title);
    }
    if (content) {
      updateFields.push('content = ?');
      values.push(content);
    }
    if (category) {
      updateFields.push('category = ?');
      values.push(category);
    }
    if (profile_type !== undefined) {
      updateFields.push('profile_type = ?');
      values.push(profile_type);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push('updated_at = ?');
    values.push(Date.now());
    values.push(id);

    const query = `UPDATE help_center_articles SET ${updateFields.join(', ')} WHERE id = ?`;
    db.prepare(query).run(...values);

    res.json({ success: true, message: 'Article updated' });
  } catch (error) {
    console.error('❌ Error updating article:', error);
    res.status(500).json({ error: 'Failed to update article' });
  }
});

/**
 * DELETE /api/help/articles/:id
 * Delete article (admin only)
 */
router.delete('/articles/:id', (req, res) => {
  const { id } = req.params;

  try {
    db.prepare('DELETE FROM help_center_articles WHERE id = ?').run(id);
    res.json({ success: true, message: 'Article deleted' });
  } catch (error) {
    console.error('❌ Error deleting article:', error);
    res.status(500).json({ error: 'Failed to delete article' });
  }
});

module.exports = router;
