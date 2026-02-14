#!/bin/bash

#
# 🔄 Скрипт обновления Backend на Ubuntu
# Использование: bash update.sh
#

set -e

APP_DIR="/opt/safety-api"

echo -e "\033[0;34m"
echo "╔════════════════════════════════════╗"
echo "║  🔄 Обновление Safety API Backend  ║"
echo "╚════════════════════════════════════╝"
echo -e "\033[0m"

if [ ! -d "$APP_DIR" ]; then
    echo -e "\033[0;31m❌ Приложение не найдено в $APP_DIR${NC}"
    exit 1
fi

cd $APP_DIR

echo "🛑 Остановка сервиса..."
sudo systemctl stop safety-api.service

echo "📥 Скачивание последней версии..."
# git pull origin main  # Если используете Git
# Или копируем файлы вручную

echo "📦 Обновление зависимостей..."
npm install

echo "🔄 Перезагрузка сервиса..."
sudo systemctl start safety-api.service
sleep 2

if sudo systemctl is-active --quiet safety-api.service; then
    echo -e "\033[0;32m✓ Обновление успешно!${NC}"
    echo ""
    echo "📊 Статус:"
    sudo systemctl status safety-api.service | head -5
else
    echo -e "\033[0;31m❌ Ошибка при запуске${NC}"
    exit 1
fi
