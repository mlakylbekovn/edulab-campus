# Huawei Cloud-қа жылдам орналастыру (бір ECS сервері)

Бұл нұсқаулық EduLab Campus-ты бір Huawei Cloud ECS серверіне бір командамен орналастырады. Нәтижесінде қолданба `https://…` сілтемесі арқылы интернетте ашылады.

Толық өндірістік схема (RDS for PostgreSQL, DCS for Redis бөлек сервис ретінде) — [DEPLOY_HUAWEI_CLOUD.md](DEPLOY_HUAWEI_CLOUD.md). Жылдам нұсқада PostgreSQL мен Redis сол ECS ішінде Docker контейнерлерінде жұмыс істейді. Кейін RDS/DCS-ке ауысуға болады (8-қадам).

> Скрипт осы репозиторийде жергілікті Docker ортасында тексерілді. Нақты Huawei Cloud аккаунтында әлі іске қосылған жоқ: консольдегі мәзір атаулары аймаққа қарай сәл өзгеше болуы мүмкін.

## 1. Аккаунт және аймақ

1. [huaweicloud.com](https://www.huaweicloud.com/intl/en-us/) сайтында аккаунт ашып, верификациядан өтіңіз. Конкурс ұйымдастырушылары берген ваучер/кредит болса, оны қосыңыз.
2. Консольдің жоғарғы сол жағынан **бір аймақ** таңдаңыз. Барлық ресурс (ECS, кейін MaaS, RDS, DCS) сол аймақта болғаны дұрыс. MaaS моделі сол аймақта бар-жоғын ModelArts Studio консолінен тексеріңіз.

## 2. ECS серверін ашу

**Elastic Cloud Server → Buy ECS**:

| Параметр | Мәні |
| --- | --- |
| Billing | Pay-per-use (сынақ үшін) |
| Flavor | кемінде 2 vCPU, 4 GB RAM (2 GB болса, скрипт swap қосады, бірақ жинау баяу болады) |
| Image | Public image → **Ubuntu 22.04** немесе **24.04** server 64bit |
| System disk | 40 GB |
| Network | әдепкі VPC және subnet |
| Security Group | жаңа топ: кіріс **TCP 80**, **TCP 443** — `0.0.0.0/0`; **TCP 22** — тек өз IP-ңізден |
| EIP | **Auto assign**, bandwidth 5 Mbit/s жеткілікті |
| Login | Password (берік құпиясөз) немесе Key pair |

Сатып алғаннан кейін ECS тізімінен серверіңіздің **EIP** (ашық IP) мекенжайын көшіріп алыңыз.

## 3. Серверге кіру

Екі жолдың бірі:
- Консольде ECS қатарындағы **Remote Login** батырмасы (CloudShell).
- Өз компьютеріңізден:

```bash
ssh root@EIP_МЕКЕНЖАЙЫ
```

## 4. Бір командамен орналастыру

Серверде мына командаларды кезекпен орындаңыз:

```bash
apt-get update && apt-get install -y git
```

```bash
git clone https://github.com/mlakylbekovn/edulab-campus.git /opt/edulab-campus
```

```bash
sudo bash /opt/edulab-campus/deploy/huawei-ecs.sh
```

Скрипттің істейтіні:
1. Docker-ді орнатады (RAM аз болса, swap қосады).
2. `.env` файлына кездейсоқ құпия кілттер жазады. Олар экранға шықпайды және репозиторийге түспейді.
3. Let's Encrypt-тен тегін HTTPS сертификатын алады. Өз доменіңіз болмаса, `EIP.sslip.io` түріндегі мекенжай қолданылады (нүктелердің орнына сызықша, мысалы `1-2-3-4.sslip.io`), ол DNS баптауын қажет етпейді.
4. PostgreSQL мен Redis-ті Docker-де іске қосады, миграциялар мен бастапқы курстарды жүктейді.
5. Қолданба мен nginx-ті іске қосып, `/api/health` арқылы тексереді.

Алғашқы жинау 5–15 минут алады. Соңында экранда мыналар шығады:
- ашатын сілтеме: `https://…sslip.io`;
- демо-аккаунттар (жалған деректер): `learner@demo.edulab.local`, `teacher@demo.edulab.local` және құпиясөз;
- әкімші (admin) құпиясөзі — **бір рет қана** көрсетіледі, сақтап алыңыз.

Демо-аккаунттар керек болмаса, скриптті `PUBLIC_DEMO_ACCOUNTS=false` деп іске қосыңыз.

## 5. Өз доменіңізді қосу (міндетті емес)

DNS-те домен үшін A-жазбаны EIP мекенжайына бағыттаңыз, содан кейін:

```bash
sudo DOMAIN=edulab.example.com LE_EMAIL=you@example.com bash /opt/edulab-campus/deploy/huawei-ecs.sh
```

## 6. ModelArts Studio (MaaS) — AI-тьютор мен AI-тестті қосу

MaaS кілтінсіз платформа толық жұмыс істейді, тек AI бөлімдері «қолжетімсіз» деп көрсетіледі.

1. **ModelArts Studio (MaaS)** консолінде модельді қосыңыз (Model Inference / Real-time inference) және **API Key** жасаңыз.
2. Консольден OpenAI-үйлесімді **base URL** мен **модель атауын** көшіріп алыңыз. Құжаттама: [OpenAI-compatible APIs](https://support.huaweicloud.com/intl/en-us/model-call-maas/model-call-021.html).
3. Серверде орындаңыз. Кілт экранға және команда тарихына жазылмас үшін `read -s` арқылы енгізіледі:

```bash
read -rsp "MaaS API key: " MAAS_API_KEY; echo; export MAAS_API_KEY
```

```bash
sudo -E MAAS_BASE_URL="https://…/v1" MAAS_MODEL="модель-атауы" bash /opt/edulab-campus/deploy/huawei-ecs.sh
```

Тексеру: AI-тьюторға қазақша сұрақ қойыңыз, AI-тест жасаңыз.

## 7. Жаңарту

```bash
cd /opt/edulab-campus && git pull && sudo bash deploy/huawei-ecs.sh
```

Құпия кілттер, деректер және сертификат сақталады.

## 8. RDS for PostgreSQL және DCS for Redis-ке ауысу (міндетті емес)

RDS пен DCS даналарын сол VPC-де ашып (порттары тек ECS-тің Security Group-ына ашық), скриптті олардың ішкі мекенжайларымен іске қосыңыз:

```bash
sudo DATABASE_URL="postgres://USER:PASS@RDS_IP:5432/edulab" REDIS_URL="redis://:PASS@DCS_IP:6379" bash /opt/edulab-campus/deploy/huawei-ecs.sh
```

Ескерту: бұл жаңа бос дерекқорға қосылады; ECS ішіндегі Docker PostgreSQL деректері өздігінен көшірілмейді.

## 9. Ақаулар

| Белгі | Не істеу керек |
| --- | --- |
| Браузер «қауіпсіз емес» дейді | Let's Encrypt сертификат бере алмаған. Security Group-та TCP 80 ашық екенін тексеріп, скриптті қайта іске қосыңыз. |
| Сайт ашылмайды | Security Group-та 80/443 ашық па? `docker compose ps` — барлық контейнер `running` болуы керек. |
| Жинау кезінде жад жетпейді | 4 GB RAM-ы бар flavor алыңыз немесе скриптті қайта іске қосыңыз (swap қосылады). |
| Қолданба логтары | `cd /opt/edulab-campus && docker compose logs --tail=100 app` |
| Денсаулық тексерісі | `curl -s https://ДОМЕН/api/health` → `{"status":"ok"}` |
