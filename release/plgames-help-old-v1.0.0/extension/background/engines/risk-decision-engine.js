/**
 * Risk Decision Engine
 * Core logic for determining risk level and appropriate actions
 */
/**
 * Main decision engine
 */
export function riskDecisionEngine(input) {
    let score = 0;
    const reasons = [];
    // 1. Base risk scoring
    switch (input.type) {
        case 'download':
            score += 40;
            reasons.push('Попытка скачивания файла');
            // Check file extension
            if (input.context.fileExtension?.match(/\.(exe|apk|dmg|msi|bat|sh)$/i)) {
                score += 30;
                reasons.push('Исполняемый файл');
            }
            else if (input.context.fileExtension?.match(/\.(zip|rar|7z)$/i)) {
                score += 15;
                reasons.push('Архив');
            }
            break;
        case 'payment':
            score += 30;
            reasons.push('Ввод платёжных данных');
            break;
        case 'form':
            score += 20;
            reasons.push('Заполнение формы');
            // Check for sensitive fields
            if (input.context.formFields?.some(f => f.match(/ssn|passport|license/i))) {
                score += 25;
                reasons.push('Личные документы');
            }
            break;
        case 'suspicious-button':
            score += 35;
            reasons.push('Подозрительная кнопка');
            break;
        case 'redirect':
            score += 15;
            reasons.push('Переход на другой сайт');
            break;
    }
    // 2. Site reputation modifier
    switch (input.siteReputation) {
        case 'danger':
            score += 40;
            reasons.push('Опасный сайт');
            break;
        case 'suspicious':
            score += 25;
            reasons.push('Подозрительный сайт');
            break;
        case 'unknown':
            score += 15;
            reasons.push('Новый или неизвестный сайт');
            break;
    }
    // 3. Urgency detection
    if (input.context.urgencyDetected) {
        score += 10;
        reasons.push('Срочность действия');
    }
    // 4. Profile-based thresholds
    const thresholds = {
        child: { caution: 20, danger: 40 },
        adult: { caution: 40, danger: 70 },
        senior: { caution: 30, danger: 60 }
    };
    const threshold = thresholds[input.userProfile];
    let level;
    if (score >= threshold.danger) {
        level = 'DANGER';
    }
    else if (score >= threshold.caution) {
        level = 'CAUTION';
    }
    else {
        level = 'SAFE';
    }
    // 5. Generate message and actions
    return generateDecision(input, level, score, reasons);
}
/**
 * Generate decision with profile-specific messaging
 */
function generateDecision(input, level, score, reasons) {
    const profile = input.userProfile;
    // Child profile
    if (profile === 'child') {
        if (level === 'DANGER' || level === 'CAUTION') {
            return {
                level,
                score,
                reasons,
                actions: {
                    warn: true,
                    hideElement: level === 'DANGER',
                    delayAction: 10,
                    suggestAI: false,
                    requireChecklist: true
                },
                message: {
                    title: '⛔ СТОП!',
                    body: getChildMessage(input.type),
                    tone: 'firm'
                },
                buttons: [
                    { text: 'Отменить', action: 'cancel', style: 'primary' },
                    { text: 'Позвать родителей', action: 'ask-parent', style: 'info' }
                ]
            };
        }
    }
    // Senior profile
    if (profile === 'senior') {
        if (level === 'DANGER') {
            return {
                level,
                score,
                reasons,
                actions: {
                    warn: true,
                    hideElement: false,
                    delayAction: 5,
                    suggestAI: true,
                    requireChecklist: false
                },
                message: {
                    title: '🛡️ Помощник безопасности',
                    body: getSeniorMessage(input.type, 'danger'),
                    tone: 'gentle'
                },
                buttons: [
                    { text: '❌ Закрыть страницу', action: 'close-page', style: 'danger' },
                    { text: '💬 Попросить помощи', action: 'ask-ai', style: 'info' },
                    { text: '✅ Продолжить', action: 'continue', style: 'success' }
                ]
            };
        }
        else if (level === 'CAUTION') {
            return {
                level,
                score,
                reasons,
                actions: {
                    warn: true,
                    hideElement: false,
                    delayAction: 3,
                    suggestAI: true,
                    requireChecklist: false
                },
                message: {
                    title: '🟡 Будьте внимательны',
                    body: getSeniorMessage(input.type, 'caution'),
                    tone: 'gentle'
                },
                buttons: [
                    { text: 'Отменить', action: 'cancel', style: 'secondary' },
                    { text: '💬 Спросить совета', action: 'ask-ai', style: 'info' },
                    { text: 'Продолжить', action: 'continue', style: 'primary' }
                ]
            };
        }
    }
    // Adult profile (default)
    if (level === 'DANGER') {
        return {
            level,
            score,
            reasons,
            actions: {
                warn: true,
                hideElement: false,
                delayAction: 5,
                suggestAI: true,
                requireChecklist: false
            },
            message: {
                title: '🔴 Опасное действие',
                body: getAdultMessage(input.type, 'danger'),
                tone: 'firm'
            },
            buttons: [
                { text: 'Отменить', action: 'cancel', style: 'danger' },
                { text: '💬 Спросить AI', action: 'ask-ai', style: 'info' },
                { text: 'Продолжить', action: 'continue', style: 'secondary' }
            ]
        };
    }
    else if (level === 'CAUTION') {
        return {
            level,
            score,
            reasons,
            actions: {
                warn: true,
                hideElement: false,
                delayAction: 3,
                suggestAI: true,
                requireChecklist: false
            },
            message: {
                title: '🟡 Будьте осторожны',
                body: getAdultMessage(input.type, 'caution'),
                tone: 'calm'
            },
            buttons: [
                { text: 'Отменить', action: 'cancel', style: 'secondary' },
                { text: 'Продолжить', action: 'continue', style: 'primary' },
                { text: '💬 Спросить AI', action: 'ask-ai', style: 'info' }
            ]
        };
    }
    // SAFE - no warning needed
    return {
        level: 'SAFE',
        score,
        reasons: [],
        actions: {
            warn: false,
            hideElement: false,
            delayAction: 0,
            suggestAI: false,
            requireChecklist: false
        },
        message: {
            title: '',
            body: '',
            tone: 'calm'
        },
        buttons: []
    };
}
/**
 * Message templates for child profile
 */
function getChildMessage(type) {
    const messages = {
        download: 'Ты хочешь скачать файл. Это может быть опасно!\n\nПозови родителей, чтобы они проверили.',
        payment: 'Здесь просят номер банковской карты.\n\nНИКОГДА не вводи такие данные без родителей!',
        form: 'Эта форма просит личную информацию.\n\nСпроси у родителей, можно ли её заполнять.',
        'suspicious-button': 'Эта кнопка может быть обманом.\n\nНе нажимай без разрешения родителей.',
        default: 'Это действие может быть опасным.\n\nПозови родителей!'
    };
    return messages[type] || messages.default;
}
/**
 * Message templates for senior profile
 */
function getSeniorMessage(type, level) {
    if (level === 'danger') {
        const messages = {
            download: 'Вы нажали на кнопку "Скачать".\n\nЭто может быть опасная программа, которая навредит вашему компьютеру.\n\nЧто вы хотите сделать?',
            payment: 'Вы собираетесь ввести данные банковской карты.\n\nЕсли вы не уверены в этом сайте, лучше не продолжать.\n\nМожете попросить помощи у близких.',
            form: 'Эта форма просит ваши личные данные.\n\nУбедитесь, что вы доверяете этому сайту.',
            default: 'Это действие может быть опасным.\n\nВы уверены, что хотите продолжить?'
        };
        return messages[type] || messages.default;
    }
    else {
        const messages = {
            download: 'Вы скачиваете файл.\n\nУбедитесь, что вы доверяете этому сайту.',
            payment: 'Вы вводите платёжные данные.\n\nПроверьте, что адрес сайта правильный.',
            form: 'Вы заполняете форму с личными данными.\n\nБудьте внимательны.',
            default: 'Будьте внимательны при выполнении этого действия.'
        };
        return messages[type] || messages.default;
    }
}
/**
 * Message templates for adult profile
 */
function getAdultMessage(type, level) {
    if (level === 'danger') {
        const messages = {
            download: 'Вы скачиваете исполняемый файл с подозрительного сайта.\n\nЭто может быть вредоносная программа.',
            payment: 'Вы вводите платёжные данные на сайте с низкой репутацией.\n\nЭто может быть мошенничество.',
            form: 'Вы отправляете личные данные на подозрительный сайт.\n\nЭто может быть фишинг.',
            'suspicious-button': 'Эта кнопка часто используется для обмана пользователей.\n\nМы рекомендуем не нажимать на неё.',
            default: 'Обнаружено потенциально опасное действие.'
        };
        return messages[type] || messages.default;
    }
    else {
        const messages = {
            download: 'Вы скачиваете файл с нового сайта.\n\nНовые сайты часто бывают опасными.',
            payment: 'Вы вводите платёжные данные.\n\nУбедитесь, что адрес сайта правильный.',
            form: 'Вы отправляете личную информацию.\n\nПроверьте, что вы доверяете этому сайту.',
            default: 'Будьте осторожны с этим действием.'
        };
        return messages[type] || messages.default;
    }
}
