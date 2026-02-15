const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Database setup
const db = require('./db');

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT UNIQUE NOT NULL,
    reputation TEXT DEFAULT 'unknown',
    risk_score INTEGER DEFAULT 0,
    last_checked INTEGER,
    reports_count INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL,
    domain TEXT NOT NULL,
    reason TEXT NOT NULL,
    note TEXT,
    user_id TEXT,
    status TEXT DEFAULT 'new',
    verdict TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
  );

  CREATE TABLE IF NOT EXISTS ai_chats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    message TEXT NOT NULL,
    response TEXT NOT NULL,
    tokens_used INTEGER,
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
  );

  CREATE TABLE IF NOT EXISTS statistics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    blocked_count INTEGER DEFAULT 0,
    warning_count INTEGER DEFAULT 0,
    sites_checked INTEGER DEFAULT 0,
    reports_count INTEGER DEFAULT 0,
    date TEXT NOT NULL,
    UNIQUE(user_id, date)
  );

  CREATE TABLE IF NOT EXISTS blacklist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT UNIQUE NOT NULL,
    reason TEXT,
    added_at INTEGER DEFAULT (strftime('%s', 'now'))
  );

  CREATE TABLE IF NOT EXISTS whitelist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT UNIQUE NOT NULL,
    added_at INTEGER DEFAULT (strftime('%s', 'now'))
  );

  CREATE TABLE IF NOT EXISTS user_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT UNIQUE NOT NULL,
    profile_type TEXT DEFAULT 'adult',
    warning_frequency TEXT DEFAULT 'medium',
    language TEXT DEFAULT 'normal',
    parental_pin TEXT,
    auto_block_ads BOOLEAN DEFAULT 0,
    max_downloads_per_day INTEGER DEFAULT 50,
    risk_threshold INTEGER DEFAULT 70,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS help_center_articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL,
    profile_type TEXT,
    language TEXT DEFAULT 'en',
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS report_feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL,
    helpful BOOLEAN,
    money_lost REAL,
    money_lost_currency TEXT DEFAULT 'USD',
    user_comment TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (report_id) REFERENCES reports(id)
  );

  CREATE TABLE IF NOT EXISTS user_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    warnings_shown INTEGER DEFAULT 0,
    warnings_accepted INTEGER DEFAULT 0,
    warnings_ignored INTEGER DEFAULT 0,
    ai_interventions INTEGER DEFAULT 0,
    ai_success_rate REAL DEFAULT 0,
    prevented_downloads INTEGER DEFAULT 0,
    prevented_payments INTEGER DEFAULT 0,
    created_at INTEGER,
    updated_at INTEGER,
    UNIQUE(user_id, date)
  );
`);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// ========== API ENDPOINTS ==========

// 1. Check domain reputation
app.post('/api/check-domain', async (req, res) => {
  const { domain } = req.body;
  
  if (!domain) {
    return res.status(400).json({ error: 'Domain is required' });
  }

  try {
    // Check whitelist
    const whitelisted = db.prepare('SELECT * FROM whitelist WHERE domain = ?').get(domain);
    if (whitelisted) {
      return res.json({
        domain,
        reputation: 'safe',
        risk_score: 0,
        reason: 'Whitelisted domain'
      });
    }

    // Check blacklist
    const blacklisted = db.prepare('SELECT * FROM blacklist WHERE domain = ? OR domain LIKE ?')
      .get(domain, `%.${domain}`);
    
    if (blacklisted) {
      return res.json({
        domain,
        reputation: 'danger',
        risk_score: 100,
        reason: blacklisted.reason || 'Known dangerous site'
      });
    }

    // Check database
    let domainData = db.prepare('SELECT * FROM domains WHERE domain = ?').get(domain);
    
    if (!domainData) {
      // New domain - analyze
      const riskScore = analyzeDomain(domain);
      
      // Perform Threat Intel check (async but we wait here for simplify, or could be background)
      const threatIntelService = require('./services/threat-intel');
      const threatResult = await threatIntelService.checkDomain(domain);
      
      let finalRiskScore = riskScore;
      let finalReputation = riskScore > 70 ? 'danger' : riskScore > 40 ? 'warning' : 'safe';

      // Override with Threat Intel
      if (threatResult.malware) {
        finalRiskScore = 100;
        finalReputation = 'danger';
      } else if (threatResult.phishing) {
        finalRiskScore = 90;
        finalReputation = 'danger';
      }

      db.prepare(`
        INSERT INTO domains (domain, reputation, risk_score, last_checked)
        VALUES (?, ?, ?, ?)
      `).run(
        domain,
        finalReputation,
        finalRiskScore,
        Date.now()
      );
      
      domainData = db.prepare('SELECT * FROM domains WHERE domain = ?').get(domain);
    }

    res.json({
      domain: domainData.domain,
      reputation: domainData.reputation,
      risk_score: domainData.risk_score,
      reports_count: domainData.reports_count
    });
  } catch (error) {
    console.error('Error checking domain:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 2. Submit report
app.post('/api/report', (req, res) => {
  const { url, reason, note, user_id } = req.body;

  if (!url || !reason) {
    return res.status(400).json({ error: 'URL and reason are required' });
  }

  try {
    const domain = new URL(url).hostname;

    // Insert report
    const result = db.prepare(`
      INSERT INTO reports (url, domain, reason, note, user_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(url, domain, reason, note || '', user_id || 'anonymous');

    // Update domain reports count
    db.prepare(`
      UPDATE domains SET reports_count = reports_count + 1 WHERE domain = ?
    `).run(domain);

    // If domain doesn't exist, create it with warning status
    db.prepare(`
      INSERT OR IGNORE INTO domains (domain, reputation, risk_score)
      VALUES (?, 'warning', 50)
    `).run(domain);

    res.json({
      success: true,
      report_id: result.lastInsertRowid,
      message: 'Report submitted successfully'
    });
  } catch (error) {
    console.error('Error submitting report:', error);
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

// 3. AI Assistant Chat (Cloudflare Workers AI)
app.post('/api/ai-chat', async (req, res) => {
  const { message, user_id } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }

  if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) {
    return res.json({
      response: 'Извините, AI помощник временно недоступен.',
      is_mock: true
    });
  }

  try {
    const model = process.env.AI_MODEL || '@cf/meta/llama-3.1-8b-instruct';
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`;

    const cfResponse = await fetch(cfUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: [
          {
            role: 'system',
            content: `Ты - AI помощник для расширения "Безопасный интернет".
Твоя задача - помогать пользователям оставаться в безопасности онлайн.

Правила:
1. Отвечай на русском языке простым и понятным языком
2. Будь вежливым и спокойным
3. Объясняй сложные вещи простыми словами
4. Предупреждай об опасностях в интернете
5. Не давай финансовых советов
6. Если не уверен - скажи об этом честно

Типичные вопросы:
- "Безопасен ли этот сайт?"
- "Что делать если попал на фишинг?"
- "Как защититься от мошенников?"
- "Стоит ли доверять этому письму?"`
          },
          {
            role: 'user',
            content: message
          }
        ],
        max_tokens: parseInt(process.env.AI_MAX_TOKENS) || 500
      })
    });

    const data = await cfResponse.json();

    if (!data.success || !data.result) {
      throw new Error(data.errors?.[0]?.message || 'Cloudflare AI error');
    }

    const response = data.result.response;
    const tokensUsed = data.result.usage?.total_tokens || 0;

    // Save to database
    db.prepare(`
      INSERT INTO ai_chats (user_id, message, response, tokens_used)
      VALUES (?, ?, ?, ?)
    `).run(user_id || 'anonymous', message, response, tokensUsed);

    res.json({
      response,
      tokens_used: tokensUsed
    });
  } catch (error) {
    console.error('AI Chat error:', error);
    res.status(500).json({ error: 'AI service temporarily unavailable' });
  }
});

// 4. Get statistics
app.get('/api/stats/:user_id', (req, res) => {
  const { user_id } = req.params;
  const today = new Date().toISOString().split('T')[0];

  try {
    let stats = db.prepare(`
      SELECT * FROM statistics WHERE user_id = ? AND date = ?
    `).get(user_id, today);

    if (!stats) {
      stats = {
        user_id,
        blocked_count: 0,
        warning_count: 0,
        sites_checked: 0,
        reports_count: 0,
        date: today
      };
    }

    res.json(stats);
  } catch (error) {
    console.error('Error getting stats:', error);
    res.status(500).json({ error: 'Failed to get statistics' });
  }
});

// 5. Update statistics
app.post('/api/stats/:user_id', (req, res) => {
  const { user_id } = req.params;
  const { blocked_count, warning_count, sites_checked, reports_count } = req.body;
  const today = new Date().toISOString().split('T')[0];

  try {
    db.prepare(`
      INSERT INTO statistics (user_id, blocked_count, warning_count, sites_checked, reports_count, date)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET
        blocked_count = excluded.blocked_count,
        warning_count = excluded.warning_count,
        sites_checked = excluded.sites_checked,
        reports_count = excluded.reports_count
    `).run(user_id, blocked_count || 0, warning_count || 0, sites_checked || 0, reports_count || 0, today);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating stats:', error);
    res.status(500).json({ error: 'Failed to update statistics' });
  }
});

// 6. Get ad filters (advanced blocking)
app.get('/api/filters', (req, res) => {
  const filters = {
    selectors: [
      '[class*="ad-"]',
      '[class*="ads-"]',
      '[id*="google_ads"]',
      '[data-ad-slot]',
      'iframe[src*="doubleclick"]',
      'iframe[src*="googlesyndication"]',
      '.advertisement',
      '#ad-banner',
      '.sponsored',
      '[data-track]',
      '[data-analytics]'
    ],
    domains: [
      'doubleclick.net',
      'googlesyndication.com',
      'googleadservices.com',
      'facebook.com/tr',
      'google-analytics.com'
    ],
    patterns: [
      /ad[s]?[-_.]?\w+/i,
      /banner[-_.]?\w+/i,
      /sponsor/i,
      /tracking/i
    ]
  };

  res.json(filters);
});

// 7. Admin: Get all reports
app.get('/api/admin/reports', (req, res) => {
  try {
    const reports = db.prepare(`
      SELECT * FROM reports ORDER BY created_at DESC LIMIT 100
    `).all();

    res.json(reports);
  } catch (error) {
    console.error('Error getting reports:', error);
    res.status(500).json({ error: 'Failed to get reports' });
  }
});

// 8. Admin: Update report status
app.patch('/api/admin/reports/:id', (req, res) => {
  const { id } = req.params;
  const { status, verdict } = req.body;

  try {
    db.prepare(`
      UPDATE reports SET status = ?, verdict = ? WHERE id = ?
    `).run(status, verdict || null, id);

    // If verdict is confirmed_risk, add to blacklist
    if (verdict === 'confirmed_risk') {
      const report = db.prepare('SELECT domain FROM reports WHERE id = ?').get(id);
      if (report) {
        db.prepare(`
          INSERT OR IGNORE INTO blacklist (domain, reason)
          VALUES (?, 'Confirmed by moderation')
        `).run(report.domain);
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({ error: 'Failed to update report' });
  }
});

// ========== HELPER FUNCTIONS ==========

function analyzeDomain(domain) {
  let riskScore = 0;

  // Suspicious TLDs
  const suspiciousTLDs = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top'];
  if (suspiciousTLDs.some(tld => domain.endsWith(tld))) {
    riskScore += 30;
  }

  // Too many hyphens
  const hyphenCount = (domain.match(/-/g) || []).length;
  if (hyphenCount > 2) {
    riskScore += 20;
  }

  // Numbers in domain
  if (/\d{3,}/.test(domain)) {
    riskScore += 15;
  }

  // Suspicious keywords
  const suspiciousKeywords = ['free', 'win', 'prize', 'click', 'download', 'hack', 'crack'];
  if (suspiciousKeywords.some(kw => domain.toLowerCase().includes(kw))) {
    riskScore += 25;
  }

  // Very long domain
  if (domain.length > 30) {
    riskScore += 10;
  }

  return Math.min(riskScore, 100);
}

// ========== ADMIN PANEL ==========

app.get('/admin', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="ru">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Админ-панель - Модерация отчётов</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #f5f5f5;
          padding: 20px;
        }
        h1 {
          color: #333;
          margin-bottom: 20px;
        }
        .stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 15px;
          margin-bottom: 30px;
        }
        .stat-card {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .stat-value {
          font-size: 32px;
          font-weight: bold;
          color: #667eea;
        }
        .stat-label {
          color: #666;
          font-size: 14px;
          margin-top: 5px;
        }
        table {
          width: 100%;
          background: white;
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        th, td {
          padding: 12px;
          text-align: left;
          border-bottom: 1px solid #eee;
        }
        th {
          background: #667eea;
          color: white;
          font-weight: 600;
        }
        tr:hover {
          background: #f9f9f9;
        }
        select, button {
          padding: 6px 12px;
          border: 1px solid #ddd;
          border-radius: 4px;
          cursor: pointer;
        }
        button {
          background: #667eea;
          color: white;
          border: none;
          font-weight: 600;
        }
        button:hover {
          background: #5568d3;
        }
        .status-new { color: #FF9800; }
        .status-reviewing { color: #2196F3; }
        .status-resolved { color: #4CAF50; }
      </style>
    </head>
    <body>
      <h1>🛡️ Админ-панель модерации</h1>
      
      <div class="stats">
        <div class="stat-card">
          <div class="stat-value" id="totalReports">0</div>
          <div class="stat-label">Всего отчётов</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="newReports">0</div>
          <div class="stat-label">Новых</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="reviewingReports">0</div>
          <div class="stat-label">На проверке</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="resolvedReports">0</div>
          <div class="stat-label">Обработано</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>URL</th>
            <th>Причина</th>
            <th>Дата</th>
            <th>Статус</th>
            <th>Вердикт</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody id="reportsTable">
          <tr><td colspan="7" style="text-align: center;">Загрузка...</td></tr>
        </tbody>
      </table>

      <script>
        async function loadReports() {
          const res = await fetch('/api/admin/reports');
          const reports = await res.json();
          
          // Update stats
          document.getElementById('totalReports').textContent = reports.length;
          document.getElementById('newReports').textContent = reports.filter(r => r.status === 'new').length;
          document.getElementById('reviewingReports').textContent = reports.filter(r => r.status === 'reviewing').length;
          document.getElementById('resolvedReports').textContent = reports.filter(r => r.status === 'resolved').length;

          // Update table
          const tbody = document.getElementById('reportsTable');
          tbody.innerHTML = reports.map(r => \`
            <tr>
              <td>#\${r.id}</td>
              <td><a href="\${r.url}" target="_blank">\${r.domain}</a></td>
              <td>\${r.reason}</td>
              <td>\${new Date(r.created_at * 1000).toLocaleString('ru')}</td>
              <td class="status-\${r.status}">\${r.status}</td>
              <td>\${r.verdict || '-'}</td>
              <td>
                <select onchange="updateStatus(\${r.id}, this.value, '\${r.status}')">
                  <option value="new" \${r.status === 'new' ? 'selected' : ''}>Новый</option>
                  <option value="reviewing" \${r.status === 'reviewing' ? 'selected' : ''}>На проверке</option>
                  <option value="resolved" \${r.status === 'resolved' ? 'selected' : ''}>Обработано</option>
                </select>
                <select onchange="updateVerdict(\${r.id}, this.value)">
                  <option value="">Выбрать</option>
                  <option value="confirmed_risk" \${r.verdict === 'confirmed_risk' ? 'selected' : ''}>Опасно</option>
                  <option value="false_alarm" \${r.verdict === 'false_alarm' ? 'selected' : ''}>Ложная тревога</option>
                </select>
              </td>
            </tr>
          \`).join('');
        }

        async function updateStatus(id, status, oldStatus) {
          if (status === oldStatus) return;
          await fetch(\`/api/admin/reports/\${id}\`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
          });
          loadReports();
        }

        async function updateVerdict(id, verdict) {
          if (!verdict) return;
          await fetch(\`/api/admin/reports/\${id}\`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ verdict, status: 'resolved' })
          });
          loadReports();
        }

        loadReports();
        setInterval(loadReports, 30000); // Auto-refresh every 30s
      </script>
    </body>
    </html>
  `);
});

// ========== ROUTE IMPORTS ==========

// Profile management routes
const profileRoutes = require('./routes/profiles');
app.use('/api/profiles', profileRoutes);

// Help Center routes
const helpCenterRoutes = require('./routes/help-center');
app.use('/api/help', helpCenterRoutes);

// Metrics routes
const metricsRoutes = require('./routes/metrics');
app.use('/api/metrics', metricsRoutes);

// Report Feedback routes
const reportFeedbackRoutes = require('./routes/report-feedback');
app.use('/api/reports', reportFeedbackRoutes);

// AI Copilot routes (NEW)
const aiCopilotRoutes = require('./routes/ai-copilot');
app.use('/api/ai', aiCopilotRoutes);

// Analytics Routes (Collect anonymous usage data with consent)
const analyticsRoutes = require('./routes/analytics');
app.use('/api/analytics', analyticsRoutes);

// ========== START SERVER ==========

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║  🛡️  AI Safety Extension - Universal Protection Backend  ║
╚═══════════════════════════════════════════════════════════╝

✓ Server running on: http://localhost:${PORT}
✓ Admin panel: http://localhost:${PORT}/admin
✓ Database: ${process.env.DB_PATH || './database.sqlite'}
✓ AI Model: ${process.env.AI_MODEL || 'gpt-3.5-turbo'}

📡 API Endpoints (${23} total):

  🔍 Domain & Reports:
    POST   /api/check-domain          - Check domain reputation
    POST   /api/report                - Submit scam report
    GET    /api/admin/reports         - Get all reports (admin)
    PATCH  /api/admin/reports/:id     - Update report status
  
  🤖 AI Assistant:
    POST   /api/ai-chat               - Chat with AI co-pilot
  
  📊 Statistics:
    GET    /api/stats/:user_id        - Get user statistics
    POST   /api/stats/:user_id        - Update statistics
  
  🛡️ Filters:
    GET    /api/filters               - Get ad blocking filters
  
  👤 User Profiles (NEW):
    POST   /api/profiles              - Create profile
    GET    /api/profiles/:user_id     - Get profile
    PATCH  /api/profiles/:user_id     - Update profile
    POST   /api/profiles/:user_id/verify-pin - Verify PIN
  
  📚 Help Center (NEW):
    GET    /api/help/articles         - List articles (filtered)
    GET    /api/help/articles/:id     - Get single article
    GET    /api/help/search?q=...     - Search articles
    POST   /api/help/articles         - Create article (admin)
    PATCH  /api/help/articles/:id     - Update article (admin)
    DELETE /api/help/articles/:id     - Delete article (admin)
  
  📈 Metrics & Analytics (NEW):
    GET    /api/metrics/:user_id      - Get user metrics
    POST   /api/metrics/:user_id      - Update daily metrics
    GET    /api/metrics/:user_id/summary - Get 30-day summary
    POST   /api/metrics/:user_id/increment - Increment metric
  
  💬 Report Feedback (NEW):
    POST   /api/reports/:id/feedback  - Submit feedback
    GET    /api/reports/:id/feedback  - Get report feedback
    GET    /api/reports/feedback/stats - Aggregate stats

🗄️  Database Tables: 10 (domains, reports, ai_chats, statistics, blacklist, 
                         whitelist, user_profiles, help_center_articles, 
                         report_feedback, user_metrics)

⌨️  Press Ctrl+C to stop
  `);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing database...');
  db.close();
  process.exit(0);
});
