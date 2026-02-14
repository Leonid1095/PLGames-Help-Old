# 🛡️ Безопасный интернет - Лендинг

Современный лендинг для проекта "Безопасный интернет" в стиле affine.pro с современными градиентами, анимациями и интерактивными элементами.

## 🎨 Дизайн

Дизайн вдохновлен современными трендами:
- **Glassmorphism** - эффект матового стекла для карточек
- **Gradient Orbs** - анимированные градиентные сферы на фоне
- **Smooth Animations** - плавные переходы и анимации
- **Modern Typography** - шрифт Inter для чистого вида
- **Responsive Design** - адаптивная верстка для всех устройств

### Цветовая схема

- **Primary**: `#1e96eb` - синий
- **Secondary**: `#5438ff` - фиолетовый
- **Accent**: `#ff6b6b` - красный
- **Gradients**: Линейные градиенты с переходами синего к фиолетовому

## 📁 Структура файлов

```
website/
├── index.html          # Главная страница
├── style.css           # Стили с градиентами и анимациями
├── script.js           # Интерактивные элементы
└── README.md           # Документация
```

## ✨ Функции

### Анимации
- ✅ Scroll animations (AOS - Animate On Scroll)
- ✅ Typing animation для AI чата
- ✅ Counter animations для статистики
- ✅ Gradient orbs parallax эффект
- ✅ Card hover spotlight
- ✅ Code preview typing effect
- ✅ Scroll progress indicator

### Интерактивность
- ✅ Responsive mobile menu
- ✅ Smooth scroll navigation
- ✅ Cursor spotlight на карточках
- ✅ Parallax эффекты при движении мыши
- ✅ Lazy loading изображений
- ✅ Easter egg (Konami code)

### UI/UX
- ✅ Glassmorphism эффекты
- ✅ Современные градиенты
- ✅ Плавные transitions
- ✅ Sticky header с эффектом
- ✅ Адаптивная верстка

## 🚀 Запуск

### Локально

Просто откройте `index.html` в браузере:

```bash
# Из корня проекта
cd website
open index.html  # macOS
start index.html # Windows
xdg-open index.html # Linux
```

### С локальным сервером

Для полной функциональности рекомендуется использовать локальный сервер:

```bash
# Python 3
cd website
python -m http.server 8000

# Node.js (npx)
npx serve website

# PHP
cd website
php -S localhost:8000
```

Затем откройте: `http://localhost:8000`

## 📝 Настройка

### 1. Обновите ссылки на GitHub

В файле `index.html` найдите и замените:

```html
<!-- Строка ~484 -->
<a href="https://github.com/yourusername/browser-ai-safety-extension"
   class="btn btn-large btn-github" target="_blank">

<!-- Строка ~669 -->
<a href="#" class="social-link" title="GitHub">
```

Замените `yourusername` на ваш GitHub username.

### 2. Добавьте ссылки на скачивание

В файле `index.html` обновите секцию Download:

```html
<!-- Строка ~633 -->
<a href="#" class="btn btn-large btn-primary">
    <span class="btn-icon">📥</span>
    Скачать для Chrome
</a>
```

Замените `href="#"` на реальную ссылку для скачивания.

### 3. Настройте метаданные

В `<head>` секции обновите:

```html
<meta name="description" content="Ваше описание">
<meta property="og:title" content="Безопасный интернет">
<meta property="og:description" content="Ваше описание">
<meta property="og:image" content="url-to-preview-image.jpg">
```

## 🎯 Секции сайта

### 1. Hero
- Главный заголовок с градиентным текстом
- Call-to-action кнопки
- Статистика проекта (85%, 23 API, 6.6K строк)
- Демо карточка с предупреждением

### 2. Features
- 6 карточек с основными функциями:
  - AI Помощник
  - Профили пользователей
  - Блокировка рекламы
  - Soft Control
  - Детектор рисков
  - Метрики и отчёты

### 3. AI Section
- Демо AI чата с typing animation
- Описание возможностей AI
- 3 ключевых преимущества

### 4. Profiles
- 3 профиля: Child, Adult, Senior
- Особенности каждого профиля
- Featured badge для Adult профиля

### 5. Tech Stack
- 6 технологий:
  - TypeScript
  - Chrome Manifest V3
  - Node.js + Express
  - SQLite
  - OpenAI GPT-3.5
  - Security First

### 6. GitHub
- Статистика кода
- Ссылка на репозиторий
- Code preview с syntax highlighting

### 7. Other Projects
- Ссылки на другие ваши проекты:
  - PLGames Doki
  - FlaiDNS Client
  - PLGames Board

### 8. Download
- CTA секция для скачивания
- Преимущества: Бесплатно, Open Source, Без рекламы

### 9. Footer
- Ссылки на все секции
- Социальные сети
- Копирайт

## 🎨 Кастомизация

### Изменить цвета

В `style.css` обновите CSS переменные:

```css
:root {
    --primary-color: #1e96eb;
    --secondary-color: #5438ff;
    --accent-color: #ff6b6b;
    /* ... */
}
```

### Изменить градиенты

```css
:root {
    --gradient-primary: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    --gradient-secondary: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    /* ... */
}
```

### Изменить шрифт

В `index.html` в `<head>`:

```html
<link href="https://fonts.googleapis.com/css2?family=YourFont:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
```

В `style.css`:

```css
body {
    font-family: 'YourFont', sans-serif;
}
```

## 🐛 Easter Egg

На сайте есть секретный код! Попробуйте ввести **Konami Code**:

```
↑ ↑ ↓ ↓ ← → ← → B A
```

## 📱 Responsive Breakpoints

- **Desktop**: > 968px
- **Tablet**: 640px - 968px
- **Mobile**: < 640px

## 🔧 Технические детали

### Производительность
- Lazy loading для изображений
- Optimized animations (GPU acceleration)
- Debounced scroll events
- Minimal dependencies (vanilla JS)

### Совместимость
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

### SEO
- Semantic HTML5
- Meta tags
- Open Graph protocol ready
- Fast load time

## 📦 Деплой

### GitHub Pages

1. Создайте репозиторий на GitHub
2. Загрузите папку `website`
3. В Settings → Pages выберите branch
4. Сайт будет доступен по `https://yourusername.github.io/repo-name/`

### Netlify

1. Перетащите папку `website` на https://app.netlify.com/drop
2. Или подключите GitHub репозиторий
3. Build command: (оставьте пустым)
4. Publish directory: `website`

### Vercel

```bash
cd website
vercel
```

### Обычный хостинг

Загрузите все файлы из папки `website` на ваш хостинг через FTP.

## 📄 Лицензия

MIT License - см. основной проект

## 👨‍💻 Автор

Создано для проекта "Безопасный интернет"

---

Сделано с ❤️ для безопасного интернета
