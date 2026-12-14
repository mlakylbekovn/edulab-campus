# EduLab Campus-ты Windows компьютерінде іске қосу

Бағдарлама компьютеріңізде браузер арқылы ашылады: **http://localhost:3000**. Оны тек осы компьютерден ашуға болады, интернетте басқаларға көрінбейді.

## 1. Бір рет қана: Docker Desktop орнату

1. [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/) сайтынан **Docker Desktop for Windows** жүктеп, орнатыңыз. Орнату кезінде **WSL 2** белгісін қалдырыңыз.
2. Компьютерді қайта қосыңыз (орнатушы сұраса).
3. Docker Desktop-ты ашыңыз. Төменгі сол жақта **Engine running** жазуы шыққанша күтіңіз.

Жүйе талабы: Windows 10/11 64-bit, кемінде 8 GB RAM, бос диск 10 GB.

## 2. Бағдарламаны іске қосу

1. `EduLab-Campus-Windows.zip` архивін ашып (оң жақ батырма → **Extract All**), мысалы `C:\EduLab` қалтасына шығарыңыз.
2. Қалтадағы **`EduLab-Start.bat`** файлын екі рет басыңыз.
3. Windows «Windows protected your PC» деп ескертсе: **More info → Run anyway**.
4. **Алғашқы іске қосу 5–15 минут** алады (бағдарлама жиналады, интернет керек). Келесі жолы бірнеше секундта ашылады.
5. Дайын болғанда браузер өзі **http://localhost:3000** бетін ашады, ал терезеде демо-аккаунттар шығады.

Демо-аккаунттар (жалған деректер) **`EduLab-accounts.txt`** файлында да сақталады:
- оқушы: `learner@demo.edulab.local`
- мұғалім: `teacher@demo.edulab.local`
- әкімші: `admin@demo.edulab.local`
- топқа қосылу коды: `DEMO-7A`

Құпиясөздер әр компьютерде жаңадан жасалады.

## 3. Тоқтату және қайта қосу

| Не керек | Не басасыз |
| --- | --- |
| Бағдарламаны тоқтату (деректер сақталады) | `EduLab-Stop.bat` |
| Қайта іске қосу | `EduLab-Start.bat` |
| Бәрін өшіріп, басынан бастау | `EduLab-Reset.bat` (растау үшін `YES` деп жазасыз) |

`EduLab-Stop.bat` арқылы тоқтатпаған болсаңыз, компьютерді қайта қосып, Docker Desktop ашылғанда бағдарлама өзі іске қосылады.

## 4. AI-тьютор мен AI-тестті қосу (Huawei Cloud MaaS)

Кілтсіз бағдарлама толық жұмыс істейді, тек AI бөлімдері «қолжетімсіз» деп көрсетіледі.

1. Huawei Cloud **ModelArts Studio (MaaS)** консолінде модельді қосып, **API Key** жасаңыз; base URL мен модель атауын көшіріп алыңыз.
2. Қалтадағы `.env.local-app` файлын Notepad-пен ашып, толтырыңыз:

```
MAAS_BASE_URL=https://...
MAAS_API_KEY=кілтіңіз
MAAS_MODEL=модель-атауы
```

3. Сақтап, `EduLab-Stop.bat`, содан кейін `EduLab-Start.bat` басыңыз.

`.env.local-app` файлында құпиясөздер мен кілт тұр: оны ешкімге жібермеңіз.

## 5. Ақаулар

| Белгі | Не істеу керек |
| --- | --- |
| «Docker Desktop is not installed» | 1-қадамды орындаңыз. |
| «Docker Desktop did not start» | Docker Desktop-ты қолмен ашып, **Engine running** шыққанша күтіп, қайта басыңыз. |
| «Build failed» | Интернетті тексеріңіз; Docker Desktop → Settings → Resources-та жадты кемінде 4 GB қойыңыз. |
| Бет ашылмайды | Браузерге `http://localhost:3000` деп өзіңіз жазыңыз (https емес). |
| Жаңа нұсқаға жаңарту | Жаңа файлдарды көшіріп, `EduLab-Start.bat --rebuild` (немесе `cmd` ішінде `EduLab-Start.bat --rebuild`). |
