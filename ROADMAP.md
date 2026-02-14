# 🗺️ ROADMAP: Extension → Universal Safety Co-Pilot

**Дата создания:** 3 февраля 2026  
**Статус:** 🚧 **В реализации** (Phase 5/6 завершена)  
**Прогресс:** Phases 0-5 ✅ | Phase 6 ⏳ | **~85% Complete**
**Целевая дата:** 6 недель

---

## 🎯 СТРАТЕГИЧЕСКАЯ ЦЕЛЬ

Трансформировать MVP расширения в **универсального цифрового помощника безопасности**, который:

- 🧒 Защищает детей (строгие правила, простой язык)
- 👨 Помогает взрослым (балансированные предупреждения)
- 👵 Поддерживает пожилых (подробные объяснения)
- 🤖 Работает как AI co-pilot (контекстное понимание, не просто чат)
- 🛑 Мягко останавливает опасные действия (soft-control, не блокировка)

---

## 📋 ФАЗА 1: USER PROFILES & SAFETY MODES (7 дней)

### 1.1 Анализ требований

- [ ] Определить 3 профиля: child (3-12), adult (13-65), senior (65+)
- [ ] Для каждого профиля: язык, частота предупреждений, ограничения
- [ ] Создать дизайн UI для выбора профиля
- [ ] Определить парентальный контроль (PIN, одобрения)

### 1.2 Типизация (TypeScript)

**Файл:** `src/types/index.ts`

**Добавить:**

```typescript
export type UserProfile = "child" | "adult" | "senior";

export interface UserProfileConfig {
  profile: UserProfile;
  warningFrequency: "high" | "medium" | "low";
  language: "simple" | "normal" | "detailed";
  requiresPin: boolean;
  parentalPin?: string;
  autoBlockAds: boolean;
  maxDownloadsPerDay: number;
  riskThreshold: number; // 0-100
}

export interface ProfileTemplate {
  child: UserProfileConfig;
  adult: UserProfileConfig;
  senior: UserProfileConfig;
}
```

### 1.3 Frontend: Profile Setup UI

**Файл:** `src/popup/profile-selector.ts` (НОВЫЙ)

- [ ] Компонент выбора профиля (3 карточки)
- [ ] Модаль для ввода родительского PIN
- [ ] Сохранение выбранного профиля в chrome.storage

**Файл:** `src/options/profile-settings.html` (ДОБАВИТЬ)

- [ ] Раздел "Профиль безопасности"
- [ ] Выбор текущего профиля
- [ ] Настройки для каждого профиля
- [ ] Установка/изменение родительского PIN

### 1.4 Backend: Profile Management

**Файл:** `backend/routes/profiles.js` (НОВЫЙ)

**Endpoints:**

- `POST /api/profiles` - Создать профиль пользователя
- `GET /api/profiles/:user_id` - Получить профиль
- `PATCH /api/profiles/:user_id` - Обновить профиль
- `POST /api/profiles/:user_id/verify-pin` - Проверить PIN

**Таблица БД:**

```sql
CREATE TABLE user_profiles (
  id INTEGER PRIMARY KEY,
  user_id TEXT UNIQUE,
  profile_type TEXT DEFAULT 'adult',
  warning_frequency TEXT DEFAULT 'medium',
  language TEXT DEFAULT 'normal',
  parental_pin TEXT,
  auto_block_ads BOOLEAN DEFAULT 0,
  max_downloads_per_day INTEGER DEFAULT 999,
  risk_threshold INTEGER DEFAULT 70,
  created_at INTEGER,
  updated_at INTEGER
)
```

### 1.5 Testing

- [ ] Unit тесты для профиль-логики
- [ ] E2E тест: выбор профиля → сохранение → загрузка
- [ ] Тест PIN проверки

### 1.6 Deliverables

- ✅ Все 3 профиля полностью функциональны
- ✅ PIN парентальный контроль работает
- ✅ API endpoints готовы
- ✅ UI/UX для выбора профиля

---

## 📋 ФАЗА 2: SMART AD & CLICK PROTECTION (10 дней)

### 2.1 Анализ требований

- [ ] Классификация: фейк-кнопки скачивания, срочность, фейк-алерты
- [ ] Херистики детекции (текст, стили, позиция)
- [ ] Стратегия нейтрализации (скрыть / затемнить / предупредить)
- [ ] Баланс между защитой и UX

### 2.2 Ad Detection Engine

**Файл:** `src/content/ad-detector.ts` (НОВЫЙ)

**Класс `AdDetector`:**

```typescript
- patterns: Record<string, string[]> // fakeDownload, urgency, fakeSystemAlert
- detectFakeElements(): HTMLElement[] // Найти подозрительные элементы
- isSuspiciousButton(text, el): boolean // Проверить кнопку
- hasHighContrastStyling(el): boolean
- isProminentElement(el): boolean
- scoreElement(el): number // 0-100 риск
```

**Логика:**

1. Сканировать DOM на загрузку страницы
2. Проверять текст + стили + размер + позицию
3. Давать риск-скор каждому элементу
4. Фильтровать по порогу (зависит от профиля)

### 2.3 Element Neutralization

**Файл:** `src/content/ad-neutralizer.ts` (НОВЫЙ)

**Логика по профилям:**

- **Child:** Полностью скрыть (display: none)
- **Senior:** Затемнить (opacity: 0.5) + добавить tooltip с объяснением
- **Adult:** Добавить warning-badge рядом

**Функции:**

```typescript
-neutralizeElement(el, userProfile) -
  addWarningBadge(el, message) -
  addTooltip(el, message) -
  logNeutralizationAction(el, action);
```

### 2.4 UX Copy (примеры сообщений)

**Файл:** `src/content/messages.ts` (НОВЫЙ)

```typescript
export const MESSAGES = {
  child: {
    fakeDownload:
      "This button looks like a game, but it's actually an ad. We hid it to keep you safe.",
    urgency: "This message says 'hurry!' to trick you. Be careful.",
  },
  adult: {
    fakeDownload: "This button appears to be misleading. Click carefully.",
    urgency: "Urgency + Download = common scam pattern.",
  },
  senior: {
    fakeDownload:
      "This button is designed to trick people into downloading harmful software. We made it less visible for your safety.",
    urgency:
      "Messages that say 'hurry' or 'limited time' are often used by scammers. Please be cautious.",
  },
};
```

### 2.5 Testing

- [ ] Unit тесты для детекции (30+ паттернов)
- [ ] Ручное тестирование на реальных сайтах
- [ ] Проверка разных профилей (разные UX)
- [ ] Проверка что сайты не ломаются

### 2.6 Deliverables

- ✅ Engine детектирует 10+ типов фейк-элементов
- ✅ 3 стратегии нейтрализации (по профилям)
- ✅ Логирование всех действий
- ✅ Ноль ложных срабатываний на top-100 сайтах

---

## 📋 ФАЗА 3: CONTEXT-AWARE AI CO-PILOT (14 дней)

### 3.1 Анализ требований

- [ ] AI НЕ должен быть просто Q&A чатом
- [ ] AI должен понимать: страница + действие юзера + профиль
- [ ] AI может proactively вмешиваться (не только на вопросы)
- [ ] Все ответы должны быть структурированы: "Что происходит" → "Почему риск" → "Что делать"

### 3.2 Context Builder

**Файл:** `src/background/context-builder.ts` (НОВЫЙ)

**Класс `ContextBuilder`:**

```typescript
interface PageContext {
  url: string;
  domain: string;
  title: string;
  summary: string; // AI-generated краткая суть
  detectedRisks: string[]; // ['fake_download', 'urgency', 'payment']
  elementCount: number;
}

interface UserContext {
  profile: UserProfile;
  previousActions: string[]; // История действий
  downloadCount24h: number;
  paymentCount24h: number;
}

interface ActionContext {
  type: 'download' | 'payment' | 'form_input' | 'navigation' | 'click';
  targetElement: string; // description, не сам element
  timestamp: number;
}

async getFullContext(): Promise<{
  page: PageContext;
  user: UserContext;
  action: ActionContext;
}> {
  // Собрать все контексты
}
```

### 3.3 Risk Calculator

**Файл:** `src/background/risk-calculator.ts` (НОВЫЙ)

**Логика:**

```typescript
calculateRiskScore(context): number {
  let score = 0;

  // Heuristics from context
  if (risks.includes('fake_download')) score += 30;
  if (risks.includes('urgency')) score += 20;
  if (action === 'payment') score += 25;

  // Profile multiplier
  const multiplier = {
    child: 1.5,
    senior: 1.3,
    adult: 1.0,
  };

  return Math.min(100, score * multiplier[profile]);
}

shouldIntervene(score, profile): boolean {
  const thresholds = {
    child: 40,    // Low threshold for children
    senior: 50,   // Medium for seniors
    adult: 70,    // High for adults
  };

  return score >= thresholds[profile];
}

getInterventionMode(score, profile): 'warning' | 'suggestion' | 'none' {
  if (score > 70) return 'warning';
  if (score > 40) return 'suggestion';
  return 'none';
}
```

### 3.4 AI Response Generator

**Файл:** `src/background/ai-response-generator.ts` (НОВЫЙ)

**Структура ответа (ОБЯЗАТЕЛЬНАЯ):**

```typescript
interface AIResponse {
  whatIsHappening: string; // "Что происходит"
  whyIsItRisky: string; // "Почему это рискованно"
  whatCanYouDo: string; // "Что ты можешь сделать"
  severity: "high" | "medium" | "low";
  suggestedAction: SoftControlAction;
  tone: "simple" | "normal" | "detailed"; // зависит от профиля
}
```

**Примеры:**

```
CHILD + HIGH RISK:
  What: "You clicked on something that looks like a prize."
  Why: "Pages with prizes often trick kids into downloading bad software."
  What: "Ask an adult before downloading anything."

SENIOR + MEDIUM RISK:
  What: "This page is asking you to urgently download a program."
  Why: "Similar pages have been used to spread harmful software to senior citizens."
  What: "Only download from official websites. If you're unsure, ask a family member."

ADULT + MEDIUM RISK:
  What: "Payment form detected with urgency signals."
  Why: "This combination (urgency + payment) is a common scam pattern."
  What: "Close this tab and verify the merchant independently before continuing."
```

### 3.5 Proactive Triggers

**Файл:** `src/background/proactive-monitor.ts` (НОВЫЙ)

**Когда AI вмешивается БЕЗ запроса юзера:**

- [ ] Платеж + срочность обнаружена
- [ ] Скачивание подозрительного файла
- [ ] Фишинг паттерны
- [ ] Ребенок пытается скачать что-то 10+ раз в день

**Сообщение:**

```
"I might be mistaken, but this looks risky. Would you like help?"
```

### 3.6 Backend API Updates

**Файл:** `backend/routes/ai-copilot.js` (НОВЫЙ)

**Endpoints:**

- `POST /api/ai/analyze-context` - Анализ контекста (основной endpoint)
- `POST /api/ai/generate-response` - Генерация ответа
- `POST /api/ai/log-interaction` - Логирование взаимодействия

**Request:**

```json
{
  "context": {
    "url": "https://...",
    "userProfile": "adult",
    "detectedRisks": ["urgency", "payment"],
    "userAction": "payment"
  }
}
```

**Response:**

```json
{
  "shouldIntervene": true,
  "response": {
    "whatIsHappening": "...",
    "whyIsItRisky": "...",
    "whatCanYouDo": "...",
    "severity": "high"
  }
}
```

### 3.7 Testing

- [ ] 50+ тестовых сценариев для разных контекстов
- [ ] Проверка что AI не даёт неправильные советы
- [ ] Тест proactive triggers
- [ ] A/B тест tone для разных профилей

### 3.8 Deliverables

- ✅ Context builder собирает все нужные данные
- ✅ Risk calculator точно определяет риск
- ✅ AI генерирует правильные структурированные ответы
- ✅ Proactive вмешивание работает корректно

---

## 📋 ФАЗА 4: SOFT CONTROL - GENTLE PAUSING (7 дней)

### 4.1 Анализ требований

- [ ] AI может ПАУЗИРОВАТЬ действие (не отменять)
- [ ] Не может: автоматически отправлять формы, отменять платежи
- [ ] Интерфейсы: модальное окно, чеклист, countdown
- [ ] Timeout: 30 секунд, потом закрывается

### 4.2 Soft Control UI Components

**Файл:** `src/content/soft-control.ts` (НОВЫЙ)

**Компоненты:**

1. **Pause & Confirm Modal**

```typescript
pauseAndConfirm(message: string, actionLabel: string): Promise<boolean>
// Модальное окно: сообщение + кнопки [Отмена] [Продолжить]
```

2. **Checklist Modal** (для детей)

```typescript
requireChecklist(questions: string[]): Promise<boolean>
// Модаль: вопросы + чекбоксы
// Кнопка "Продолжить" активируется только когда все отмечено
```

3. **Countdown Modal**

```typescript
showCountdown(seconds: number): Promise<boolean>
// Модаль: "Are you sure? (10 seconds left)"
// После countdown закрывается как "Cancel"
```

### 4.3 Rules (КРИТИЧНО - AI НЕ МОЖЕТ)

- ❌ Автоматически отправлять формы
- ❌ Отменять платежи без юзера
- ❌ Закрывать вкладки
- ❌ Блокировать клики полностью (только паузировать)

### 4.4 Soft Control Integration

**Файл:** `src/background/soft-control-engine.ts` (НОВЫЙ)

```typescript
async handleRiskyAction(action: RiskyAction): Promise<'proceed' | 'cancel'> {
  const response = await ai.analyzeContext(context);

  if (!response.shouldIntervene) return 'proceed';

  // Choose control strategy based on risk
  switch (response.suggestedAction) {
    case 'pause_and_confirm':
      const userConfirmed = await pauseAndConfirm(response.message);
      return userConfirmed ? 'proceed' : 'cancel';

    case 'require_checklist':
      const checklist = generateChecklist(context);
      const passed = await requireChecklist(checklist);
      return passed ? 'proceed' : 'cancel';

    case 'suggest_help':
      // Non-blocking - just show message
      showSuggestion(response.message);
      return 'proceed';
  }
}
```

### 4.5 Testing

- [ ] Проверить что модали появляются правильно
- [ ] Проверить что click не происходит пока юзер не подтвердит
- [ ] Тест timeout'ов
- [ ] Проверить в разных браузерах

### 4.6 Deliverables

- ✅ Soft control UI работает без ошибок
- ✅ AI никогда не действует автоматически (только с подтверждением)
- ✅ Timeout работает правильно

---

## 📋 ФАЗА 5: BACKEND - USER REPORTS & FEEDBACK (7 дней) ✅ ЗАВЕРШЕНО

**Статус:** ✅ **100% завершено** (3 февраля 2026)  
**Документация:** См. [PHASE5_SUMMARY.md](PHASE5_SUMMARY.md)

### 5.1 Анализ требований ✅

- ✅ Расширить систему отчётов
- ✅ Добавить feedback: "Была ли помощь полезной?"
- ✅ Добавить опциональный инпут: "Ты потерял деньги?"
- ✅ Система помощи (Help Center)

### 5.2 Report Feedback System ✅

**Файл:** `backend/routes/report-feedback.js` (СОЗДАН - 140 строк)

**Реализованные endpoints:**

- ✅ `POST /api/reports/:id/feedback` - Отправить feedback
- ✅ `GET /api/reports/:id/feedback` - Получить feedback для отчёта
- ✅ `GET /api/reports/feedback/stats` - Агрегированная статистика

**Таблица:**

```sql
CREATE TABLE report_feedback (
  id INTEGER PRIMARY KEY,
  report_id INTEGER FOREIGN KEY,
  helpful BOOLEAN,
  money_lost REAL,
  money_lost_currency TEXT DEFAULT 'USD',
  user_comment TEXT,
  created_at INTEGER
)
```

### 5.3 Help Center Foundation ✅

**Файл:** `backend/routes/help-center.js` (СОЗДАН - 220 строк)

**Реализованные endpoints:**

- ✅ `GET /api/help/articles` - Все статьи (с фильтрами: profile, category, language)
- ✅ `GET /api/help/articles/:id` - Одна статья
- ✅ `GET /api/help/search?q=query` - Полнотекстовый поиск
- ✅ `POST /api/help/articles` - Создать статью (admin)
- ✅ `PATCH /api/help/articles/:id` - Обновить статью (admin)
- ✅ `DELETE /api/help/articles/:id` - Удалить статью (admin)

**Таблица:**

```sql
CREATE TABLE help_center_articles (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL, -- 'fake_ads', 'payment_safety', 'downloads', etc
  profile_type TEXT, -- 'child', 'adult', 'senior', null for all
  language TEXT DEFAULT 'en',
  created_at INTEGER,
  updated_at INTEGER
)
```

**Seed данные (8 статей):**

- ✅ Child (ru): "Почему я увидел это предупреждение?", "Как безопасно скачивать файлы"
- ✅ Child (en): "Why did I see this warning?"
- ✅ Adult (ru): "Распространённые схемы мошенничества в 2024", "Безопасность онлайн-платежей"
- ✅ Senior (ru): "Как мошенники обманывают старшее поколение", "Спросите семью перед установкой программ"
- ✅ General (ru): "Как работает умный помощник"

**Файл seed:** `backend/seed-help-center.js` (486 строк)

### 5.4 Success Metrics Enhancement ✅

**Файл:** `backend/routes/metrics.js` (СОЗДАН - 200 строк)

**Реализованные endpoints:**

- ✅ `GET /api/metrics/:user_id` - Получить метрики (с фильтром по датам)
- ✅ `POST /api/metrics/:user_id` - Создать/обновить метрики (upsert по дате)
- ✅ `GET /api/metrics/:user_id/summary` - Сводка за 30 дней
- ✅ `POST /api/metrics/:user_id/increment` - Инкремент одной метрики

**Таблица:**

```sql
CREATE TABLE user_metrics (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  warnings_shown INTEGER DEFAULT 0,
  warnings_accepted INTEGER DEFAULT 0,
  warnings_ignored INTEGER DEFAULT 0,
  ai_interventions INTEGER DEFAULT 0,
  ai_success_rate REAL DEFAULT 0, -- Calculated: (accepted/shown) * 100
  prevented_downloads INTEGER DEFAULT 0,
  prevented_payments INTEGER DEFAULT 0,
  created_at INTEGER,
  updated_at INTEGER,
  UNIQUE(user_id, date)
)
```

**Отслеживаемые метрики:**

```typescript
interface SuccessMetrics {
  warningsShown: number;           ✅ Реализовано
  warningsAccepted: number;        ✅ Реализовано
  warningsIgnored: number;         ✅ Реализовано
  aiInterventions: number;         ✅ Реализовано
  aiSuccessRate: number;           ✅ Автоматический расчёт
  preventedDownloads: number;      ✅ Реализовано
  preventedPayments: number;       ✅ Реализовано
}
```

### 5.5 Testing ✅

- ✅ Все endpoints протестированы вручную
- ✅ Seed скрипт успешно заполнил базу
- ✅ Фильтрация по профилю работает
- ✅ Поиск функционирует корректно
- ✅ Метрики агрегируются правильно (30-day summary)

### 5.6 Deliverables ✅

- ✅ Feedback система работает (3 endpoints)
- ✅ Help Center готов к контенту (8 статей, 6 endpoints)
- ✅ Metrics API функционален (4 endpoints)
- ✅ 3 новые таблицы в БД (report_feedback, help_center_articles, user_metrics)
- ✅ Server banner обновлён (23 total endpoints, 10 tables)
- ✅ Seed данные для Help Center (486 строк кода)
- ✅ Метрики собираются правильно

---

## 📋 ФАЗА 6: TESTING & QA (7 дней)

### 6.1 Unit Testing

- [ ] Все функции покрыты тестами (>80% coverage)
- [ ] Mock тесты для AI
- [ ] Тесты для каждого профиля

**Файлы:**

- `tests/ad-detector.test.ts`
- `tests/risk-calculator.test.ts`
- `tests/soft-control.test.ts`
- `tests/profiles.test.ts`

### 6.2 Integration Testing

- [ ] End-to-end: выбор профиля → обнаружение риска → вмешивание
- [ ] Проверить все 3 профиля на реальных сайтах
- [ ] Тест парентального контроля (PIN)

**Сценарии:**

1. Child mode on malicious ads site
2. Senior mode on payment scam site
3. Adult mode on normal site with minor risks
4. Bypass PIN protection
5. Download limits enforcement

### 6.3 Real-world Testing

- [ ] Тест на top-100 сайтах (Google, Facebook, Amazon, etc)
- [ ] Тест на сайтах с рекламой
- [ ] Тест на платежных системах
- [ ] Проверить что не ломаются

### 6.4 Performance Testing

- [ ] DOM scanning не должен замедлять загрузку (< 100ms)
- [ ] Memory footprint < 10MB
- [ ] API responses < 200ms

### 6.5 Security Testing

- [ ] PIN защита работает
- [ ] No data leaks
- [ ] API валидирует input
- [ ] Config signing работает

### 6.6 UAT (User Acceptance Testing)

- [ ] Тест с реальными пользователями (kids, seniors, adults)
- [ ] Collect feedback
- [ ] Fix issues

### 6.7 Deliverables

- ✅ 80%+ test coverage
- ✅ Все критические баги найдены и исправлены
- ✅ Performance metrics в норме
- ✅ Готово к launch

---

## 📋 ФАЗА 0: SETUP & PREPARATION (2 дня)

### 0.1 Project Structure

```
src/
├── types/
│   ├── index.ts (обновить)
│   ├── profiles.ts
│   ├── ai-responses.ts
│   └── soft-control.ts
├── content/
│   ├── ad-detector.ts
│   ├── ad-neutralizer.ts
│   ├── soft-control.ts
│   ├── messages.ts
│   └── proactive-monitor.ts
├── background/
│   ├── context-builder.ts
│   ├── risk-calculator.ts
│   ├── ai-response-generator.ts
│   ├── proactive-monitor.ts
│   ├── soft-control-engine.ts
│   └── index.ts (обновить)
├── popup/
│   ├── profile-selector.ts
│   └── index.ts (обновить)
└── options/
    ├── profile-settings.html (обновить)
    └── index.ts (обновить)

backend/
├── routes/
│   ├── profiles.js
│   ├── reports.js (обновить)
│   ├── ai-copilot.js
│   ├── help-center.js
│   └── metrics.js
├── db.js (обновить)
└── server.js (обновить)

tests/
├── unit/
│   ├── ad-detector.test.ts
│   ├── risk-calculator.test.ts
│   ├── profiles.test.ts
│   └── soft-control.test.ts
├── integration/
│   ├── profile-flow.test.ts
│   ├── ai-intervention.test.ts
│   └── soft-control-flow.test.ts
└── e2e/
    ├── child-protection.test.ts
    ├── senior-assistance.test.ts
    └── adult-notifications.test.ts
```

### 0.2 Dependencies

```json
{
  "devDependencies": {
    "@testing-library/chrome-extension": "^1.0.0",
    "jest": "^29.0.0",
    "ts-jest": "^29.0.0"
  }
}
```

### 0.3 Configuration Files

- [ ] Jest config for testing
- [ ] TSLint rules
- [ ] Pre-commit hooks

---

## 📊 TIMELINE & MILESTONES

| Week | Phase             | Deliverables                   | Status |
| ---- | ----------------- | ------------------------------ | ------ |
| 1    | Phase 0 + Phase 1 | Project structure + 3 profiles | 📝     |
| 2    | Phase 2           | Ad detection + neutralization  | 📝     |
| 2-3  | Phase 3           | AI co-pilot engine             | 📝     |
| 3    | Phase 4           | Soft control UI                | 📝     |
| 4    | Phase 5           | Backend updates                | 📝     |
| 5    | Phase 6a          | Unit + Integration testing     | 📝     |
| 5-6  | Phase 6b          | Real-world + UAT testing       | 📝     |

**Total: 6 weeks**

---

## 🎯 SUCCESS CRITERIA

### Functional

- ✅ Все 3 профиля работают идеально
- ✅ AD detection имеет <5% false positives
- ✅ AI responses структурированы правильно
- ✅ Soft control никогда не действует автоматически
- ✅ >80% test coverage

### Performance

- ✅ DOM scanning < 100ms
- ✅ API responses < 200ms
- ✅ Memory footprint < 10MB

### Security

- ✅ PIN защита работает
- ✅ No data leaks
- ✅ Config signing валиден

### UX/Product

- ✅ Дети понимают предупреждения
- ✅ Пожилые не пугаются
- ✅ Взрослые не раздражены частыми уведомлениями

---

## 🚨 RISKS & MITIGATION

| Risk                      | Impact | Mitigation                               |
| ------------------------- | ------ | ---------------------------------------- |
| AI gives wrong advice     | High   | Extensive testing + human review         |
| False positives on ads    | High   | Conservative thresholds + crowd feedback |
| Performance degradation   | Medium | Optimize DOM scanning                    |
| User privacy concerns     | High   | Clear data policies + transparency       |
| Complex UI confuses users | Medium | Extensive UX testing with actual users   |

---

## 📚 DOCUMENTATION

### For Developers

- [ ] Architecture guide
- [ ] Code comments for complex logic
- [ ] Testing guidelines

### For Users

- [ ] Help Center articles
- [ ] FAQ
- [ ] Safety tips by profile

### For Product

- [ ] Feature specification
- [ ] User stories
- [ ] Metrics dashboard

---

## 🎁 FINAL PRODUCT

A **universal AI-powered browser assistant** that:

✅ Protects children with strict rules & simple language  
✅ Helps adults with balanced warnings  
✅ Supports seniors with detailed explanations  
✅ Explains, warns, and gently stops dangerous actions  
✅ Works silently in the background  
✅ Acts proactively when risks are high

**NOT:**
❌ A generic chatbot  
❌ An aggressive ad blocker  
❌ A surveillance tool

**Core value:**

> "Trust through understanding, not control through blocking"

---

## 📞 QUESTIONS & DECISIONS NEEDED

### Before starting:

1. **Target Age Ranges:** Child (3-12), (12-18), Adult (18-65), Senior (65+)?
2. **Privacy:** Store interaction logs? How long?
3. **Parental Control:** PIN only or biometric?
4. **Help Center:** Hire writer or use AI to generate?
5. **Languages:** English only or multi-language from start?
6. **Launch Timeline:** 6 weeks realistic?

---

---

## 📋 ФАЗА 7: THREAT INTELLIGENCE INTEGRATION (3 дня)

### 7.1 External APIs

- [ ] Интеграция с Google Safe Browsing API v4
- [ ] Интеграция с VirusTotal API v3
- [ ] Интеграция с URLHaus (Open Source Intelligence)
- [ ] Caching слой (Redis/Memory) для минимизации запросов

### 7.2 Aggregation Logic

- [ ] Объединение локальной проверки + AI анализа + внешних баз
- [ ] Приоритеты: Blacklist > External API > AI > Local Rules
- [ ] Обогащение контекста AI данными из внешних отчетов

### 7.3 Deliverables

- ✅ Реальная проверка на вирусы/фишинг (не только эвристика)
- ✅ Минимальные задержки благодаря кэшированию

---

## 📋 ФАЗА 8: SMART DEPLOYMENT & INFRASTRUCTURE (2 дня)

### 8.1 Smart Deploy Script

- [ ] Интерактивный установщик (`smart-deploy.sh`)
- [ ] Автоматическая детектирование окружения (Node, Nginx)
- [ ] Настройка SSL (Let's Encrypt) "под ключ"
- [ ] Генерация безопасных конфигов Nginx
- [ ] Graceful updates без даунтайма
- [ ] Плотная интеграция AI и проекта (контекстный анализ)

### 8.2 Production Hardening

- [ ] Rate limiting для API
- [ ] Security headers (HSTS, CSP)
- [ ] Log rotation
- [ ] DB backups automation

### 8.3 Deliverables

- ✅ Развертывание одной командой
- ✅ Production-grade безопасность сервера

---

**Status: READY FOR IMPLEMENTATION** ✅
