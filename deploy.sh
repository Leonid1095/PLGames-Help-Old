#!/bin/bash

#
# 🚀 Автоматический деплой Backend API на Ubuntu
# Использование: bash deploy.sh <server-ip> <domain> [api-key]
# Пример: bash deploy.sh 192.168.1.100 api.example.com sk-xxx
#

set -e

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Проверка аргументов
if [ $# -lt 2 ]; then
    echo -e "${RED}❌ Ошибка: недостаточно аргументов${NC}"
    echo -e "${YELLOW}Использование:${NC}"
    echo "  bash deploy.sh <server-ip> <domain> [openai-api-key]"
    echo ""
    echo -e "${BLUE}Примеры:${NC}"
    echo "  bash deploy.sh 192.168.1.100 api.example.com"
    echo "  bash deploy.sh 192.168.1.100 api.example.com sk-xxxxxxx"
    exit 1
fi

SERVER_IP=$1
DOMAIN=$2
OPENAI_KEY=${3:-"your-openai-api-key-here"}
APP_DIR="/opt/safety-api"
APP_USER="safety-api"
PORT=3000

echo -e "${BLUE}"
echo "╔════════════════════════════════════════════╗"
echo "║  🛡️  Деплой Safety API на Ubuntu           ║"
echo "╚════════════════════════════════════════════╝"
echo -e "${NC}"

echo -e "${YELLOW}📋 Параметры установки:${NC}"
echo "  IP сервера: $SERVER_IP"
echo "  Домен: $DOMAIN"
echo "  Порт: $PORT"
echo "  Папка: $APP_DIR"
echo ""

# ============================================================
# 1. ПРОВЕРКА ПРАВ
# ============================================================
if [[ $EUID -ne 0 ]]; then
    echo -e "${RED}❌ Скрипт должен запускаться с правами root (sudo)${NC}"
    exit 1
fi

# ============================================================
# 2. ОБНОВЛЕНИЕ СИСТЕМЫ
# ============================================================
echo -e "${BLUE}[1/8]${NC} Обновление системы..."
apt-get update > /dev/null 2>&1
apt-get upgrade -y > /dev/null 2>&1
echo -e "${GREEN}✓ Система обновлена${NC}"

# ============================================================
# 3. УСТАНОВКА NODE.JS
# ============================================================
echo -e "${BLUE}[2/8]${NC} Проверка Node.js..."
if ! command -v node &> /dev/null; then
    echo "  Устанавливаю Node.js 18..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash - > /dev/null 2>&1
    apt-get install -y nodejs > /dev/null 2>&1
fi
NODE_VERSION=$(node -v)
echo -e "${GREEN}✓ Node.js установлен: $NODE_VERSION${NC}"

# ============================================================
# 4. УСТАНОВКА PM2
# ============================================================
echo -e "${BLUE}[3/8]${NC} Установка PM2 для управления процессом..."
npm install -g pm2 > /dev/null 2>&1
echo -e "${GREEN}✓ PM2 установлен${NC}"

# ============================================================
# 5. СОЗДАНИЕ ДИРЕКТОРИИ И СКАЧИВАНИЕ ПРОЕКТА
# ============================================================
echo -e "${BLUE}[4/8]${NC} Подготовка директории приложения..."
mkdir -p $APP_DIR
cd $APP_DIR

# Создаём файлы если их нет
if [ ! -f "server.js" ]; then
    echo "  Создаю server.js..."
    # Скачиваем с GitHub или копируем локально
    # Для теста создаём минимальный сервер
    cat > server.js << 'EOF'
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const db = new Database(process.env.DB_PATH || './database.sqlite');

app.use(cors());
app.use(express.json());

// Логирование
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Инициализация БД
function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS domains (
      domain TEXT PRIMARY KEY,
      reputation TEXT DEFAULT 'safe',
      risk_score INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL,
      reason TEXT,
      note TEXT,
      user_id TEXT,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS ai_chats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      message TEXT,
      response TEXT,
      is_mock BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS statistics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT,
      blocked_count INTEGER DEFAULT 0,
      warning_count INTEGER DEFAULT 0,
      sites_checked INTEGER DEFAULT 0,
      reports_count INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS blacklist (domain TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS whitelist (domain TEXT PRIMARY KEY);
  `);
}

// Анализ репутации домена
function analyzeDomain(domain) {
  const suspiciousTLDs = ['tk', 'ml', 'ga', 'cf', 'gq', 'top', 'xyz', 'monster', 'download'];
  const suspiciousKeywords = ['free', 'win', 'prize', 'click', 'download', 'urgent', 'confirm', 'verify', 'update', 'bitcoin'];
  
  let riskScore = 0;
  if (suspiciousTLDs.some(tld => domain.endsWith(tld))) riskScore += 30;
  if ((domain.match(/-/g) || []).length > 2) riskScore += 20;
  if (/\d{3,}/.test(domain)) riskScore += 15;
  if (suspiciousKeywords.some(kw => domain.includes(kw))) riskScore += 25;
  
  return Math.min(riskScore, 100);
}

// API: Проверка репутации
app.post('/api/check-domain', (req, res) => {
  const { domain } = req.body;
  if (!domain) return res.status(400).json({ error: 'Domain required' });

  try {
    // Проверка whitelist
    if (db.prepare('SELECT * FROM whitelist WHERE domain = ?').get(domain)) {
      return res.json({ domain, reputation: 'safe', risk_score: 0, reason: 'Whitelisted' });
    }
    // Проверка blacklist
    if (db.prepare('SELECT * FROM blacklist WHERE domain = ?').get(domain)) {
      return res.json({ domain, reputation: 'danger', risk_score: 100, reason: 'Blacklisted' });
    }
    
    const existing = db.prepare('SELECT * FROM domains WHERE domain = ?').get(domain);
    if (existing) {
      return res.json({ domain, reputation: existing.reputation, risk_score: existing.risk_score });
    }

    const riskScore = analyzeDomain(domain);
    const reputation = riskScore > 60 ? 'danger' : riskScore > 30 ? 'warning' : 'safe';
    
    db.prepare('INSERT INTO domains VALUES (?, ?, ?)').run(domain, reputation, riskScore);
    
    res.json({ domain, reputation, risk_score: riskScore });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// API: Отправка отчёта
app.post('/api/report', (req, res) => {
  const { url, reason, note, user_id } = req.body;
  if (!url) return res.status(400).json({ error: 'URL required' });

  try {
    db.prepare('INSERT INTO reports (url, reason, note, user_id) VALUES (?, ?, ?, ?)').run(url, reason, note, user_id);
    res.json({ success: true, message: '✓ Спасибо! Ваш отчёт отправлен и будет проверен модераторами.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: AI чат
app.post('/api/ai-chat', (req, res) => {
  const { message, user_id } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  try {
    const response = message.includes('?') 
      ? 'Для вашей безопасности: проверяйте HTTPS, не вводите пароли на подозрительных сайтах, используйте двухфакторную аутентификацию.'
      : 'Спасибо за вопрос! Помните про безопасность в интернете.';
    
    db.prepare('INSERT INTO ai_chats (user_id, message, response, is_mock) VALUES (?, ?, ?, 1)').run(user_id, message, response);
    
    res.json({ response, is_mock: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Статистика
app.get('/api/stats/:user_id', (req, res) => {
  try {
    const stats = db.prepare('SELECT * FROM statistics WHERE user_id = ? ORDER BY date DESC LIMIT 1').get(req.params.user_id);
    res.json(stats || { user_id: req.params.user_id, blocked_count: 0, warning_count: 0, sites_checked: 0 });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Фильтры рекламы
app.get('/api/filters', (req, res) => {
  res.json({
    selectors: ['[class*="ad-"]', '[id*="banner"]', '[class*="advertisement"]', '.ad', '.advert'],
    domains: ['ads.google.com', 'ads.facebook.com']
  });
});

// Admin панель
app.get('/admin', (req, res) => {
  const reports = db.prepare('SELECT * FROM reports ORDER BY created_at DESC').all();
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>🛡️ Admin Панель</title>
      <style>
        body { font-family: sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1000px; margin: auto; background: white; padding: 20px; border-radius: 8px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background: #667eea; color: white; }
        .status { padding: 4px 8px; border-radius: 4px; }
        .pending { background: #ffc107; }
        .approved { background: #28a745; color: white; }
        h1 { color: #333; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>🛡️ Админ-панель - Модерирование отчётов</h1>
        <p>Всего отчётов: <strong>${reports.length}</strong></p>
        <table>
          <tr>
            <th>URL</th>
            <th>Причина</th>
            <th>Статус</th>
            <th>Дата</th>
          </tr>
          ${reports.map(r => `
            <tr>
              <td><a href="${r.url}" target="_blank">${r.url}</a></td>
              <td>${r.reason}</td>
              <td><span class="status ${r.status}">${r.status}</span></td>
              <td>${new Date(r.created_at).toLocaleString('ru-RU')}</td>
            </tr>
          `).join('')}
        </table>
      </div>
      <script>setInterval(() => location.reload(), 10000);</script>
    </body>
    </html>
  `;
  
  res.send(html);
});

// Инициализация
initializeDatabase();

// Запуск
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════╗
║ 🛡️  Safety API Backend            ║
║ ✓ Server running: http://localhost:${PORT}
║ ✓ Admin panel: http://localhost:${PORT}/admin
║ ✓ Database: ${process.env.DB_PATH || './database.sqlite'}
╚═══════════════════════════════════╝
  `);
});

process.on('SIGINT', () => {
  db.close();
  process.exit(0);
});
EOF
fi

if [ ! -f "package.json" ]; then
    echo "  Создаю package.json..."
    cat > package.json << 'EOF'
{
  "name": "browser-safety-backend",
  "version": "1.0.0",
  "description": "Backend API for Browser AI Safety Extension",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "better-sqlite3": "^9.2.2",
    "openai": "^4.24.1"
  }
}
EOF
fi

if [ ! -f ".env" ]; then
    echo "  Создаю .env..."
    cat > .env << EOF
PORT=3000
DB_PATH=./database.sqlite
OPENAI_API_KEY=$OPENAI_KEY
AI_MODEL=gpt-3.5-turbo
NODE_ENV=production
EOF
fi

echo -e "${GREEN}✓ Директория подготовлена${NC}"

# ============================================================
# 6. УСТАНОВКА ЗАВИСИМОСТЕЙ
# ============================================================
echo -e "${BLUE}[5/8]${NC} Установка npm зависимостей..."
npm install > /dev/null 2>&1
echo -e "${GREEN}✓ Зависимости установлены${NC}"

# ============================================================
# 7. СОЗДАНИЕ SYSTEMD СЕРВИСА
# ============================================================
echo -e "${BLUE}[6/8]${NC} Создание systemd сервиса..."
cat > /etc/systemd/system/safety-api.service << EOF
[Unit]
Description=Browser Safety API Backend
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$APP_DIR
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable safety-api.service
echo -e "${GREEN}✓ Systemd сервис создан${NC}"

# ============================================================
# 8. ЗАПУСК СЕРВИСА
# ============================================================
echo -e "${BLUE}[7/8]${NC} Запуск сервиса..."
systemctl start safety-api.service
sleep 2

if systemctl is-active --quiet safety-api.service; then
    echo -e "${GREEN}✓ Сервис запущен успешно${NC}"
else
    echo -e "${RED}❌ Ошибка запуска сервиса${NC}"
    systemctl status safety-api.service
    exit 1
fi

# ============================================================
# 9. НАСТРОЙКА FIREWALL
# ============================================================
echo -e "${BLUE}[8/8]${NC} Настройка Firewall..."
if command -v ufw &> /dev/null; then
    ufw allow 3000/tcp > /dev/null 2>&1
    ufw allow 80/tcp > /dev/null 2>&1
    ufw allow 443/tcp > /dev/null 2>&1
    echo -e "${GREEN}✓ Firewall настроен${NC}"
fi

# ============================================================
# ИТОГИ
# ============================================================
echo ""
echo -e "${GREEN}"
echo "╔════════════════════════════════════════════╗"
echo "║  ✅ Деплой завершён успешно!              ║"
echo "╚════════════════════════════════════════════╝"
echo -e "${NC}"

echo -e "${YELLOW}📊 Информация о сервере:${NC}"
echo "  🌐 API: http://$SERVER_IP:$PORT"
echo "  📋 Admin: http://$SERVER_IP:$PORT/admin"
echo "  📁 Папка: $APP_DIR"
echo "  🔧 Сервис: safety-api"
echo ""

echo -e "${YELLOW}⚙️  Команды управления:${NC}"
echo "  sudo systemctl status safety-api     # Статус сервиса"
echo "  sudo systemctl restart safety-api    # Перезагрузить"
echo "  sudo systemctl stop safety-api       # Остановить"
echo "  sudo systemctl logs -u safety-api    # Логи"
echo "  tail -f $APP_DIR/logs.txt            # Реал-тайм логи"
echo ""

echo -e "${YELLOW}🔐 Следующие шаги:${NC}"
echo "  1. Обновить в расширении API_BASE_URL на http://$SERVER_IP:$PORT/api"
echo "  2. Настроить SSL сертификат (Let's Encrypt)"
echo "  3. Установить Nginx reverse proxy"
echo "  4. Настроить backup базы данных"
echo ""

echo -e "${BLUE}Версия сервера:${NC}"
systemctl status safety-api.service | head -5
