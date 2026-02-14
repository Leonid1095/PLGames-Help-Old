# 🚀 Развёртывание Safety API на Ubuntu Server

Все скрипты готовы для быстрого и простого деплоя на Ubuntu сервер.

## 📋 Быстрый старт (2 минуты)

### Шаг 1: Подключиться к серверу
```bash
ssh root@ВАШ_IP_СЕРВЕРА
```

### Шаг 2: Запустить основной скрипт деплоя
```bash
# Загрузить скрипт
wget https://your-repo-url/deploy.sh -O deploy.sh
chmod +x deploy.sh

# Запустить с параметрами
sudo bash deploy.sh 192.168.1.100 api.example.com
```

Параметры:
- `192.168.1.100` - IP вашего сервера
- `api.example.com` - домен (опционально)
- OpenAI API key - пропустить или добавить третьим параметром

### Шаг 3: Проверить статус
```bash
# API должен быть доступен на:
curl http://localhost:3000/admin

# Внешне:
# http://ВАШ_IP:3000
# http://ВАШ_IP:3000/admin
```

---

## 🔒 Настройка SSL и Nginx (опционально)

Если хотите HTTPS и красивый домен:

```bash
# Загрузить скрипт
wget https://your-repo-url/setup-nginx.sh -O setup-nginx.sh
chmod +x setup-nginx.sh

# Запустить
sudo bash setup-nginx.sh api.example.com admin@example.com
```

Результат:
- `https://api.example.com` работает
- HTTP редирект на HTTPS
- SSL автоматически обновляется
- Nginx как reverse proxy

---

## 🔄 Обновление на сервере

После изменений в коде:

```bash
# Загрузить скрипт обновления
wget https://your-repo-url/update.sh -O update.sh
chmod +x update.sh

# Запустить
sudo bash update.sh
```

---

## ⚙️ Ручные команды управления

```bash
# Статус сервиса
sudo systemctl status safety-api.service

# Перезагрузить
sudo systemctl restart safety-api.service

# Остановить
sudo systemctl stop safety-api.service

# Запустить
sudo systemctl start safety-api.service

# Логи
sudo journalctl -u safety-api.service -f

# Строка запуска
ps aux | grep node
```

---

## 📊 API Endpoints

После развёртывания доступны:

```
POST   /api/check-domain     - Проверка репутации сайта
POST   /api/report           - Отправка отчёта
POST   /api/ai-chat          - AI помощник
GET    /api/stats/:user_id   - Статистика
GET    /api/filters          - Фильтры рекламы
GET    /admin                - Админ-панель
```

Тестирование:
```bash
curl -X POST http://localhost:3000/api/check-domain \
  -H "Content-Type: application/json" \
  -d '{"domain":"free-bitcoin.tk"}'
```

---

## 🗂️ Структура файлов на сервере

```
/opt/safety-api/
├── server.js              # Основной сервер
├── package.json           # Зависимости
├── .env                   # Конфигурация (PORT, API ключи)
└── database.sqlite        # База данных
```

---

## 🔧 Конфигурация (.env)

Отредактировать:
```bash
sudo nano /opt/safety-api/.env
```

Параметры:
```env
PORT=3000                                    # Порт сервера
DB_PATH=./database.sqlite                    # Путь к БД
OPENAI_API_KEY=sk-xxxxxxx                    # OpenAI ключ (для AI)
AI_MODEL=gpt-3.5-turbo                       # Модель AI
NODE_ENV=production                          # Окружение
```

После изменений:
```bash
sudo systemctl restart safety-api.service
```

---

## 🐛 Troubleshooting

### Порт уже занят
```bash
# Узнать что слушает порт 3000
sudo lsof -i :3000

# Убить процесс
sudo kill -9 ПID
```

### Ошибка в логах
```bash
# Смотреть логи
sudo journalctl -u safety-api.service -e

# Следить в реал-тайме
sudo journalctl -u safety-api.service -f
```

### Nginx не запускается
```bash
# Проверить синтаксис
sudo nginx -t

# Перезагрузить
sudo systemctl reload nginx
```

### База данных повреждена
```bash
# Удалить
rm /opt/safety-api/database.sqlite

# Перезагрузить сервис (пересоздаст)
sudo systemctl restart safety-api.service
```

---

## 📝 Обновление расширения Chrome

После развёртывания на сервере:

1. Откройте [src/utils.ts](../src/utils.ts)
2. Обновите `API_BASE_URL`:
   ```typescript
   export const API_BASE_URL = 'https://api.example.com/api';  // Ваш домен
   ```
3. Пересоберите: `npm run build`
4. Перезагрузите расширение в Chrome

---

## 🚀 Полная цепочка развёртывания

```bash
# 1. SSH на сервер
ssh root@192.168.1.100

# 2. Основной деплой
sudo bash deploy.sh 192.168.1.100 api.example.com sk-xxx

# 3. (опционально) Настройка Nginx+SSL
sudo bash setup-nginx.sh api.example.com admin@example.com

# 4. Проверить
curl https://api.example.com/admin

# 5. Вернуться локально
exit
```

Готово! API работает 24/7 🎉

---

## 📞 Поддержка

Если есть проблемы:
1. Проверьте логи: `sudo journalctl -u safety-api.service -e`
2. Убедитесь, что Node.js установлен: `node -v`
3. Проверьте зависимости: `cd /opt/safety-api && npm list`
4. Перезагрузите: `sudo systemctl restart safety-api.service`
