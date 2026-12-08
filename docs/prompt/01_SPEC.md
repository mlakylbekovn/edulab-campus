# EduLab Campus — 01. Техническая спецификация

Справочник для всех этапов. Приоритеты: **P0** — нужно для конкурсной демонстрации; **P1** — желательно до подачи; **P2** — следующая стадия (архитектуру предусмотреть, в UI не показывать как работающее).

## 1. Стек

- Next.js (App Router, TypeScript, `output: 'standalone'`). Версия фиксируется lockfile. Перед кодом читать документацию установленной версии (`node_modules/next/dist/docs`): в Next 16 middleware называется `proxy.ts`.
- Tailwind CSS, lucide-react; общие доступные компоненты в `src/components/ui`.
- PostgreSQL (Huawei Cloud RDS for PostgreSQL в production) + Drizzle ORM + postgres.js.
- Redis (Huawei Cloud DCS for Redis): secondary storage сессий, лимиты AI. Redis не определяет права и баллы. При недоступности Redis: сессии читаются из БД, AI-лимит работает по безопасному правилу (отказ), а не открывает доступ.
- Better Auth: email/password, Drizzle adapter, Redis secondaryStorage.
- AI: AI SDK + `@ai-sdk/openai-compatible` → Huawei ModelArts Studio (MaaS). Переменные `MAAS_BASE_URL`, `MAAS_API_KEY`, `MAAS_MODEL`. Только на сервере.
- Zod — валидация всех входов и структурированных AI-ответов.
- Three.js + `@react-three/fiber` + `@react-three/drei`, WebXR — ленивой загрузкой (P0 — лаборатория, P1 — кампус).
- PWA: manifest, `public/sw.js`, Cache Storage для явно скачанных уроков.
- Медиа: storage adapter (local для разработки, Huawei OBS — P1, когда появится загрузка файлов).
- Тесты: Vitest (unit/интеграция с БД), Playwright + axe-core (e2e, a11y).

## 2. Приоритеты функций

| Область | P0 | P1 | P2 |
| --- | --- | --- | --- |
| Аккаунты | Регистрация/вход, роли ученик/преподаватель/админ, заявка преподавателя + подтверждение админом | Онбординг полностью, смена роли в UI | Родитель/сопровождающий с разрешениями |
| Доступность | Настройки: размер текста, интервал, тема (тёмная/светлая/высокий контраст), спокойный режим, reduced motion, пошаговая подача | Предпросмотр, озвучка через Web Speech с проверкой голоса | Подготовленные аудиоверсии на kk |
| i18n | kk/ru/en для UI, контента seed, AI-промптов; `i18n:check` | Версионируемые переводы, сделанные преподавателем | Автоперевод-черновик |
| Курсы | Каталог из БД, фильтр, курс, урок, зачисление (+20), завершение урока (+50) | Отзывы реальных участников, сообщение о барьере доступности | Платные курсы |
| AI-тьютор | `/api/tutor` streaming, проверка доступа, rate limit, честная недоступность | Голосовой ввод с согласием | — |
| AI-тест | 5×4, Zod, ключи только на сервере, попытки, идемпотентность, +10/верный | Лимит времени от преподавателя с доп. временем | — |
| Преподаватель | Создание курса/урока с клавиатуры, перестановка кнопками, автосохранение, публикация, группы, назначение, проверка, письменная обратная связь, AI-черновик урока | Шаблоны, история версий, расписание с перерывами и лимитом нагрузки, проверка доступности перед публикацией | Портфолио, запросы на занятия |
| Занятия | Текстовая комната группы (polling, история в БД) | Расписание, перенос/отмена, уведомления | Видеосвязь |
| Лаборатория | «Строение атома»: 2D + 3D (браузер), одинаковый зачёт | WebXR-вход, gaze selector | Другие лаборатории |
| Кампус | 2D-каталог помещений | 3D-обзор кампуса, интерьеры, hotspots | Спорт, кафе |
| Офлайн | Скачивание курса, чтение без сети после перезапуска, очистка при выходе | Аудио/видео в пакете по выбору | Очередь офлайн-ответов |
| Достижения | Баллы, 3 достижения («Первый шаг», «Книжный червь», «Отличный результат») | Остальные 4, серии с часовым поясом, скрытие серий | — |
| Рейтинг | — | Только в разрешённой группе, псевдонимы, выключен по умолчанию | — |
| Деплой | Dockerfile, docker-compose, nginx, `/api/health`, `DEPLOY_HUAWEI_CLOUD.md` | Реальный деплой на Huawei (делает человек) | — |

## 3. Дизайн и доступность

- Палитра: фон `#090a1c`, градиент `#4f6bff → #7c5cff`, акцент `#2dd4bf`; светлая тема и высокий контраст (без прозрачностей и градиентов под текстом).
- Шрифт Manrope (latin, cyrillic, cyrillic-ext) + fallback Noto Sans для `ә ғ қ ң ө ұ ү һ і`, если Manrope их не покрывает.
- Цель WCAG 2.2 AA: контраст 4,5:1 / 3:1, 200% текст, reflow при 320 px, цели ≥ 24×24 (основные кнопки 44×44), видимый фокус, не перекрытый навигацией, skip-link, landmarks, labels, ошибки связаны с полями, цвет не единственный носитель смысла, `prefers-reduced-motion`, `forced-colors`, нет автозвука и вспышек, у drag-and-drop есть кнопочная альтернатива.
- Mobile-first: 316×626, 320, 360, 390 px, планшет, desktop.

## 4. i18n

`kk` по умолчанию, `ru`, `en`. Словарь `src/lib/i18n/dictionary.json`, `getT()` (server), `useT()` (client). Выбор в cookie; переключатель `ҚАЗ / ENG / РУС`. `<html lang>` соответствует языку. Нет перевода — показываем оригинал с отметкой языка. Числа и время форматируются через `Intl` и часовой пояс профиля. Seed-переводы — JSON по slug курса и порядку урока.

## 5. Права (сервер проверяет всегда)

| Роль | Доступ |
| --- | --- |
| Ученик | Свои данные; опубликованные курсы; свои группы |
| Преподаватель (подтверждённый) | Свои курсы; свои группы и их работы; адаптации учеников — только разрешённые |
| Администратор | Подтверждение преподавателей, модерация; действия в `audit_logs` |

`userId`, роль и права из тела запроса не доверяются. Проверяются ownership, членство в группе, роль. Неподтверждённый преподаватель не получает доступ к детским группам.

## 6. Модель данных (P0)

Better Auth: `user`, `session`, `account`, `verification`.
Свои таблицы: `user_roles`, `learner_profiles`, `teacher_profiles`, `accessibility_preferences`, `courses` (+`course_translations`), `lessons` (+`lesson_translations`), `enrollments` UNIQUE(user, course), `lesson_progress` UNIQUE(user, lesson) с отдельными `completed_at` и `mastered_at`, `point_events` UNIQUE(user, reason, ref_key), `quizzes`, `quiz_questions`, `quiz_attempts` UNIQUE(quiz, learner, attempt_no) + idempotency key, `quiz_answers`, `tutor_threads`, `tutor_messages`, `classes`, `class_memberships`, `assignments`, `submissions`, `teacher_feedback`, `session_messages`, `notifications`, `user_achievements`, `audit_logs`.
P1/P2: `lesson_versions`, `lesson_resources`, `teacher_availability`, `teaching_sessions`, `course_reviews`, `accessibility_reports`, `guardian_links`, `support_permissions`, `learning_plans`, `teacher_portfolio_items`, `teaching_requests`.

## 7. Баллы

+20 первое зачисление (`enroll:<courseId>`), +50 первое завершение урока (`lesson:<lessonId>`), +10 за верный ответ первой учитываемой сдачи блока (`quiz:<lessonId>` или `quiz:assignment:<id>`; максимум 50 за блок). Начисление — транзакция + уникальное событие. Скорость, подсказки, субтитры, 2D вместо VR награду не уменьшают.

## 8. AI-тьютор и AI-тест

- Тьютор: локализованные system prompts в `src/lib/ai/prompts/{kk,ru,en}.ts`, общие правила в одном модуле. Контекст — только текст урока, уровень и выбранные настройки подачи. Урок и сообщения — недоверенный контент. Не ставит диагнозов, не уходит от учёбы, при сообщении о травле/угрозе поддерживает и советует обратиться к доверенному взрослому. Ответ на выбранном языке, без Markdown-таблиц.
- Тест: генерация → Zod (5 вопросов, 4 варианта, индекс 0–3, объяснения, без дублей) → до 2 повторов → честный отказ. Клиент до сдачи не видит ключей. Повторная отправка той же попытки возвращает прежний результат.

## 9. Безопасность

Zod на входе; Drizzle без raw SQL; минимальные выборки; санитизация пользовательского контента (без опасного HTML); cookie Secure/HttpOnly/SameSite; проверка Origin у изменяющих запросов (Better Auth + Server Actions); лимиты размеров; security headers (CSP, frame-ancestors, Referrer-Policy); секреты только в env; `.env.example` с заглушками; RDS/Redis только внутри VPC.

## 10. Офлайн

network-only для auth, API, профиля, результатов и персонализированных страниц; cache-first для версионированной статики; явное скачивание курса в отдельный кеш на пользователя; очистка кешей пользователя при выходе; проверка наличия пакета при открытии; офлайн-полоса; завершение урока без сети не изображается как записанное.

## 11. Структура

```
src/app            маршруты, layouts, route handlers, loading/error
src/features/*     learning, tutor, quizzes, teacher, classes, campus, accessibility, offline
src/components/ui  общие доступные компоненты
src/lib/*          auth, db, permissions, i18n, ai, storage, validation
drizzle/ scripts/ public/ deploy/ docs/ tests/
```

Скрипты: `dev build start lint typecheck check i18n:check db:push db:migrate db:seed test test:e2e test:a11y`.
