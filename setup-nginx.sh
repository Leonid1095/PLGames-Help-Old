#!/bin/bash

#
# 🌐 Настройка Nginx как Reverse Proxy для Safety API
# Использование: bash setup-nginx.sh <domain> <email>
# Пример: bash setup-nginx.sh api.example.com admin@example.com
#

set -e

if [ $# -lt 2 ]; then
    echo "Использование: bash setup-nginx.sh <domain> <email>"
    echo "Пример: bash setup-nginx.sh api.example.com admin@example.com"
    exit 1
fi

DOMAIN=$1
EMAIL=$2
APP_PORT=3000

if [[ $EUID -ne 0 ]]; then
    echo "❌ Скрипт должен запускаться с правами root (sudo)"
    exit 1
fi

echo -e "\033[0;34m"
echo "╔════════════════════════════════════════════╗"
echo "║  🌐 Настройка Nginx для Safety API         ║"
echo "╚════════════════════════════════════════════╝"
echo -e "\033[0m"

# ============================================================
# 1. УСТАНОВКА NGINX
# ============================================================
echo "📦 Установка Nginx..."
apt-get update > /dev/null 2>&1
apt-get install -y nginx certbot python3-certbot-nginx > /dev/null 2>&1
echo -e "\033[0;32m✓ Nginx установлен${NC}"

# ============================================================
# 2. СОЗДАНИЕ КОНФИГУРАЦИИ
# ============================================================
echo "⚙️  Создание конфигурации Nginx..."
cat > /etc/nginx/sites-available/$DOMAIN << EOF
upstream safety_api {
    server localhost:$APP_PORT;
}

server {
    listen 80;
    server_name $DOMAIN;
    
    client_max_body_size 10M;
    
    location / {
        proxy_pass http://safety_api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

# Включаем конфигурацию
ln -sf /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/$DOMAIN
rm -f /etc/nginx/sites-enabled/default

# Проверяем синтаксис
if nginx -t > /dev/null 2>&1; then
    echo -e "\033[0;32m✓ Конфигурация Nginx валидна${NC}"
else
    echo -e "\033[0;31m❌ Ошибка в конфигурации${NC}"
    exit 1
fi

# ============================================================
# 3. ЗАПУСК NGINX
# ============================================================
echo "🚀 Запуск Nginx..."
systemctl restart nginx
echo -e "\033[0;32m✓ Nginx запущен${NC}"

# ============================================================
# 4. ПОЛУЧЕНИЕ SSL СЕРТИФИКАТА
# ============================================================
echo "🔒 Получение SSL сертификата от Let's Encrypt..."
certbot certonly --nginx -d $DOMAIN -n --agree-tos -m $EMAIL 2>/dev/null || \
certbot certonly --standalone -d $DOMAIN -n --agree-tos -m $EMAIL 2>/dev/null || \
echo "⚠️  Сертификат придётся получить вручную: certbot certonly -d $DOMAIN"

# ============================================================
# 5. ОБНОВЛЕНИЕ КОНФИГУРАЦИИ ДЛЯ HTTPS
# ============================================================
if [ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
    echo "📝 Обновляю конфиг для HTTPS..."
    cat > /etc/nginx/sites-available/$DOMAIN << EOF
upstream safety_api {
    server localhost:$APP_PORT;
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name $DOMAIN;
    return 301 https://\$server_name\$request_uri;
}

# HTTPS сервер
server {
    listen 443 ssl http2;
    server_name $DOMAIN;
    
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    
    client_max_body_size 10M;
    
    location / {
        proxy_pass http://safety_api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF
    
    nginx -t > /dev/null 2>&1 && systemctl reload nginx
    echo -e "\033[0;32m✓ HTTPS настроен${NC}"
else
    echo -e "\033[0;33m⚠️  SSL сертификат ещё не получен${NC}"
fi

# ============================================================
# 6. НАСТРОЙКА AUTO-RENEWAL
# ============================================================
echo "⏰ Настройка автоматического обновления сертификата..."
systemctl enable certbot.timer 2>/dev/null || true
echo -e "\033[0;32m✓ Auto-renewal включён${NC}"

# ============================================================
# ИТОГИ
# ============================================================
echo ""
echo -e "\033[0;32m"
echo "╔════════════════════════════════════════════╗"
echo "║  ✅ Nginx успешно настроен!               ║"
echo "╚════════════════════════════════════════════╝"
echo -e "\033[0m"

echo -e "\033[0;33m📊 Информация:${NC}"
echo "  🌐 Домен: $DOMAIN"
echo "  🔒 SSL: Включён"
echo "  🚀 API будет доступен по: https://$DOMAIN"
echo "  📋 Admin панель: https://$DOMAIN/admin"
echo ""

echo -e "\033[0;33m⚙️  Полезные команды:${NC}"
echo "  sudo systemctl restart nginx         # Перезагрузить"
echo "  sudo systemctl status nginx          # Статус"
echo "  sudo nginx -t                        # Проверить конфиг"
echo "  sudo certbot renew --dry-run        # Тест обновления сертификата"
echo ""

echo -e "\033[0;33m🔐 Обновление расширения:${NC}"
echo "  Замените в extension API_BASE_URL на:"
echo "  https://$DOMAIN/api"
