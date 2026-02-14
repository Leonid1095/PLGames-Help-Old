/**
 * Profile-specific messages for different user types
 * Adapts language and tone based on user profile
 */

import type { UserProfile } from '../types/profiles';

export interface ProfileMessage {
  title: string;
  body: string;
  action: string;
}

/**
 * Messages for fake download buttons
 */
export const FAKE_DOWNLOAD_MESSAGES: Record<UserProfile, ProfileMessage> = {
  child: {
    title: '⚠️ Стой!',
    body: 'Эта кнопка обманывает детей. Она выглядит как игра, но на самом деле это реклама. Мы спрятали её, чтобы ты был в безопасности.',
    action: 'Попроси взрослых помочь'
  },
  adult: {
    title: '⚠️ Подозрительная кнопка',
    body: 'Эта кнопка скачивания выглядит подозрительно. Возможно, это фейковая реклама, маскирующаяся под настоящую кнопку загрузки.',
    action: 'Будьте осторожны'
  },
  senior: {
    title: '⚠️ Внимание!',
    body: 'Эта кнопка создана для обмана. Мошенники часто делают фальшивые кнопки "Скачать", чтобы заставить людей установить вредоносные программы. Мы сделали её менее заметной для вашей безопасности.',
    action: 'Посоветуйтесь с семьёй'
  }
};

/**
 * Messages for urgency patterns
 */
export const URGENCY_MESSAGES: Record<UserProfile, ProfileMessage> = {
  child: {
    title: '🛑 Не спеши!',
    body: 'Когда сайт говорит "быстрее!" или "срочно!" - это может быть ловушка. Плохие люди торопят детей, чтобы они не подумали.',
    action: 'Спроси у взрослых'
  },
  adult: {
    title: '⚠️ Срочность = Тревожный знак',
    body: 'Сообщения типа "Срочно!", "Ограниченное время!" часто используются мошенниками, чтобы заставить вас действовать необдуманно.',
    action: 'Не торопитесь'
  },
  senior: {
    title: '⚠️ Будьте осторожны!',
    body: 'Мошенники часто торопят людей словами "срочно" или "ограниченное предложение", чтобы вы не успели подумать. Это распространённая тактика обмана пожилых людей. Пожалуйста, не торопитесь.',
    action: 'Посоветуйтесь с близкими'
  }
};

/**
 * Messages for payment forms
 */
export const PAYMENT_MESSAGES: Record<UserProfile, ProfileMessage> = {
  child: {
    title: '🛑 Стоп! Деньги!',
    body: 'Этот сайт просит деньги. Дети НИКОГДА не должны платить в интернете без разрешения взрослых!',
    action: 'Позови родителей СЕЙЧАС'
  },
  adult: {
    title: '💳 Платёжная форма',
    body: 'Обнаружена форма оплаты. Убедитесь, что сайт надёжный, проверьте наличие HTTPS и отзывы о продавце.',
    action: 'Проверьте продавца'
  },
  senior: {
    title: '💳 Внимание: Оплата!',
    body: 'Этот сайт просит ваши платёжные данные. Мошенники часто создают поддельные магазины, чтобы украсть деньги у пожилых людей. Пожалуйста, убедитесь, что это настоящий магазин, или попросите помощи у семьи.',
    action: 'Спросите совета у семьи'
  }
};

/**
 * Messages for suspicious forms
 */
export const FORM_MESSAGES: Record<UserProfile, ProfileMessage> = {
  child: {
    title: '⚠️ Осторожно!',
    body: 'Этот сайт просит тебя что-то написать. Никогда не пиши своё имя, адрес или телефон без разрешения взрослых!',
    action: 'Спроси у родителей'
  },
  adult: {
    title: '⚠️ Форма ввода данных',
    body: 'Обнаружена форма для ввода личных данных. Убедитесь, что сайт безопасен, прежде чем вводить информацию.',
    action: 'Проверьте сайт'
  },
  senior: {
    title: '⚠️ Запрос личных данных',
    body: 'Этот сайт просит вас ввести личную информацию. Мошенники могут использовать такие формы для кражи данных. Вводите информацию только на проверенных сайтах.',
    action: 'Будьте осторожны'
  }
};

/**
 * Messages for downloads
 */
export const DOWNLOAD_MESSAGES: Record<UserProfile, ProfileMessage> = {
  child: {
    title: '🛑 Скачивание!',
    body: 'Сайт хочет что-то скачать на компьютер. Это может быть опасно! Спроси у взрослых, можно ли это скачивать.',
    action: 'Позови взрослых'
  },
  adult: {
    title: '⬇️ Скачивание файла',
    body: 'Обнаружена попытка скачивания. Убедитесь, что файл из надёжного источника и проверьте его антивирусом.',
    action: 'Проверьте источник'
  },
  senior: {
    title: '⬇️ Внимание: Скачивание!',
    body: 'Сайт пытается скачать файл на ваш компьютер. Скачивайте файлы только с официальных сайтов. Если сомневаетесь, попросите помощи у семьи.',
    action: 'Спросите у близких'
  }
};

/**
 * Messages for phishing attempts
 */
export const PHISHING_MESSAGES: Record<UserProfile, ProfileMessage> = {
  child: {
    title: '🚨 ОПАСНО!',
    body: 'Этот сайт пытается тебя обмануть! Он притворяется другим сайтом. Закрой эту страницу и расскажи взрослым!',
    action: 'Закрой страницу!'
  },
  adult: {
    title: '🚨 Возможный фишинг',
    body: 'Обнаружены признаки фишинга. Сайт может пытаться выдать себя за другой ресурс для кражи данных.',
    action: 'Закройте страницу'
  },
  senior: {
    title: '🚨 ОПАСНОСТЬ: Мошенничество!',
    body: 'Этот сайт пытается вас обмануть, притворяясь другим сайтом (фишинг). Это очень опасно! Мошенники могут украсть ваши пароли или деньги. Пожалуйста, немедленно закройте эту страницу.',
    action: 'Закройте страницу СЕЙЧАС'
  }
};

/**
 * Get message for specific risk type and profile
 */
export function getMessage(
  riskType: 'fake_download' | 'urgency' | 'payment' | 'form' | 'download' | 'phishing',
  profile: UserProfile
): ProfileMessage {
  const messageMap = {
    fake_download: FAKE_DOWNLOAD_MESSAGES,
    urgency: URGENCY_MESSAGES,
    payment: PAYMENT_MESSAGES,
    form: FORM_MESSAGES,
    download: DOWNLOAD_MESSAGES,
    phishing: PHISHING_MESSAGES
  };

  return messageMap[riskType][profile];
}

/**
 * Get all messages for a profile (for testing/preview)
 */
export function getAllMessagesForProfile(profile: UserProfile): Record<string, ProfileMessage> {
  return {
    fake_download: FAKE_DOWNLOAD_MESSAGES[profile],
    urgency: URGENCY_MESSAGES[profile],
    payment: PAYMENT_MESSAGES[profile],
    form: FORM_MESSAGES[profile],
    download: DOWNLOAD_MESSAGES[profile],
    phishing: PHISHING_MESSAGES[profile]
  };
}
