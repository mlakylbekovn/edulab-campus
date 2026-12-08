# Развёртывание на Huawei Cloud

Инструкция описывает целевую схему. **На момент написания она не выполнялась на реальном аккаунте Huawei Cloud**: названия пунктов консоли, доступность сервисов в регионе и модели MaaS сверяйте с актуальной консолью и документацией выбранного региона.

## 0. Что понадобится

- Аккаунт Huawei Cloud с прошедшей верификацией и выбранный регион, где доступны ECS, RDS for PostgreSQL, DCS for Redis и ModelArts Studio (MaaS).
- Домен (для TLS) или хотя бы EIP.
- Этот репозиторий.

## 1. Регион и доступность сервисов

Выберите один регион для всех ресурсов (задержки и трафик внутри VPC). Убедитесь, что в нём доступна MaaS и нужная модель: список моделей и регионов меняется. Ориентиры: [Quickly Calling Preset Models](https://support.huaweicloud.com/intl/en-us/model-call-modelarts/model-call-modelarts-0001.html).

## 2. VPC и подсеть

Создайте VPC (например, `10.0.0.0/16`) и подсеть для приложения и баз. Все ресурсы ниже — в этой VPC.

## 3. Security Groups

| Группа | Входящие правила |
| --- | --- |
| `sg-web` (ECS) | TCP 80, 443 — из интернета; TCP 22 — только с вашего IP администратора (или используйте bastion/CloudShell) |
| `sg-db` (RDS, DCS) | TCP 5432 и 6379 — **только** из `sg-web` |

Порты PostgreSQL и Redis наружу не открываются. Порт приложения 3000 тоже не публикуется — его видит только nginx внутри Docker-сети.

## 4. RDS for PostgreSQL

- Движок PostgreSQL 16 (или ближайшая поддерживаемая версия), в той же VPC/подсети, группа `sg-db`, без публичного адреса.
- Создайте базу `edulab` и пользователя с правами владельца этой базы.
- Включите автоматическое резервное копирование и задайте срок хранения по требованиям вашей организации.
- Строка подключения: `DATABASE_URL=postgres://USER:PASSWORD@RDS_PRIVATE_IP:5432/edulab` (при требовании TLS добавьте `?sslmode=require`).

## 5. DCS for Redis

- Redis 7 (или поддерживаемая версия), та же VPC, группа `sg-db`, с паролем.
- `REDIS_URL=redis://:PASSWORD@DCS_PRIVATE_IP:6379`.
- Если Redis недоступен, приложение продолжает работать: сессии читаются из PostgreSQL, AI-запросы отклоняются, `/api/health` отвечает `degraded`.

## 6. ModelArts Studio (MaaS)

- В консоли MaaS включите/разверните выбранную модель и создайте API-ключ.
- Возьмите из консоли **реальные** OpenAI-совместимый base URL, имя модели и ключ:
  - `MAAS_BASE_URL=` (адрес из консоли, заканчивается на версию API)
  - `MAAS_MODEL=` (имя модели из консоли)
  - `MAAS_API_KEY=` (ключ; хранится только на сервере)
- Проверьте на выбранной модели: streaming, ответ на казахском, стабильность JSON для тестов. Код допускает отсутствие режима structured output: JSON извлекается из текста и валидируется Zod.
- Без этих переменных AI отображается недоступным, остальная платформа работает.

## 7. OBS

В этом релизе не используется (загрузки медиа нет). Когда появится загрузка аудио/видео, файлы будут храниться в OBS через серверный storage adapter.

## 8. ECS

- Ubuntu 22.04/24.04 LTS, 2 vCPU / 4 GB RAM как минимум для старта; та же VPC, группа `sg-web`.
- Установите Docker Engine и плагин Compose.
- Скопируйте репозиторий (`git clone …`).

## 9. Конфигурация

```bash
cp .env.example .env
```

Заполните `.env`:

```
NODE_ENV=production
DATABASE_URL=postgres://…@RDS_PRIVATE_IP:5432/edulab
REDIS_URL=redis://:…@DCS_PRIVATE_IP:6379
BETTER_AUTH_SECRET=<длинная случайная строка: openssl rand -hex 32>
BETTER_AUTH_URL=https://ваш-домен
MAAS_BASE_URL=…
MAAS_API_KEY=…
MAAS_MODEL=…
AI_RATE_LIMIT_PER_HOUR=40
AUTH_IP_HEADER=x-real-ip
SEED_DEMO_ACCOUNTS=false
```

`.env` не коммитится. Если в вашей организации используется сервис секретов (например, Data Encryption Workshop / KMS), передавайте значения из него в переменные окружения контейнера.

## 10. EIP, DNS, TLS

- Привяжите EIP к ECS, создайте A-запись домена.
- Получите сертификат (например, Let's Encrypt через certbot в режиме webroot — nginx уже отдаёт `/.well-known/acme-challenge/`) или используйте сертификат из Huawei Cloud SSL Certificate Manager.
- Положите `fullchain.pem` и `privkey.pem` в `deploy/certs/`.

## 11. Миграции и seed

```bash
docker compose --profile setup run --rm migrate
```

```bash
docker compose --profile setup run --rm seed
```

Seed повторяемый: обновляет только системные учебные курсы и не трогает материалы преподавателей. В production демо-аккаунты не создаются.

## 12. Запуск

```bash
docker compose up -d --build app nginx
```

Первый администратор: зарегистрируйтесь в приложении обычным образом, затем:

```bash
docker compose --profile setup run --rm migrate npm run admin:grant -- ваш@email
```

## 13. Проверка

```bash
curl -s https://ваш-домен/api/health
```

Ожидается `{"status":"ok"}` (или `degraded`, если Redis недоступен). Затем вручную: регистрация, вход, урок, AI-тьютор (streaming идёт частями — значит, `proxy_buffering off` работает), AI-тест, офлайн-сохранение курса.

## 14. Эксплуатация

- **Логи:** `docker compose logs -f app`. Приложение не пишет в логи пароли, токены, промпты и сообщения детей.
- **Обновление:** `git pull`, затем `docker compose --profile setup run --rm migrate` и `docker compose up -d --build app`.
- **Резервные копии:** автоматические бэкапы RDS + периодическая проверка восстановления в отдельный экземпляр (минимум раз в квартал и перед пилотом).
- **Удаление данных пользователя:** удаление строки `user` каскадно удаляет сессии, профили, настройки, прогресс, баллы, попытки, сообщения тьютору, членство в группах и ответы. Курсы, принадлежащие преподавателю, удаление блокируют (`ON DELETE RESTRICT`) — их нужно сначала передать или удалить осознанно.
- **Масштабирование:** при нескольких экземплярах приложения вынесите лимит входа Better Auth в общее хранилище (Redis) — сейчас он хранится в памяти процесса.

## Проверено локально (не на Huawei Cloud)

- Миграции применяются к пустой базе; seed в `NODE_ENV=production` не создаёт демо-аккаунтов и повторяем.
- Docker-образ собирается; полный стек `docker compose --profile dev` (app + nginx с самоподписанным сертификатом + PostgreSQL + Redis) отвечает на `/api/health` через HTTPS — см. результат в `docs/STATUS.md`.
