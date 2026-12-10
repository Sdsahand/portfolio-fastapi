<div dir="rtl">

# Portfolio: سایت رزومه + بک‌اند FastAPI

یک سایت رزومه فارسی (راست‌به‌چپ) با طراحی مدرن، انیمیشن و دکمه‌های شیشه‌ای، همراه با یک بک‌اند واقعی که با **FastAPI** نوشته شده است. فرم تماس سایت پیام‌ها را اعتبارسنجی می‌کند، در دیتابیس ذخیره می‌کند و در صورت تنظیم SMTP برایتان ایمیل می‌فرستد.

## امکانات

- صفحه رزومه ریسپانسیو با حالت روشن و تیره (هماهنگ با تنظیمات دستگاه)
- انیمیشن‌های اسکرول، نوار پیشرفت و ادیتور کد متحرک (با احترام به تنظیم «کاهش حرکت»)
- فرم تماس با اعتبارسنجی سمت سرور (Pydantic)
- **محدودیت نرخ درخواست** برای جلوگیری از اسپم (۵ پیام در ۱۰ دقیقه برای هر IP)
- **فیلد honeypot** برای فریب ربات‌ها
- ذخیره پیام‌ها در SQLite
- ارسال ایمیل اطلاع‌رسانی (اختیاری)
- **پنل مدیریت** (`/admin`) برای خواندن و حذف پیام‌ها، محافظت‌شده با توکن
- مستندات خودکار API در `/docs`

## فناوری‌ها

| بخش | ابزار |
|---|---|
| بک‌اند | Python، FastAPI، Uvicorn |
| اعتبارسنجی | Pydantic v2 |
| دیتابیس | SQLite |
| فرانت‌اند | HTML، CSS و JavaScript خالص (بدون فریم‌ورک) |

## ساختار پروژه

<div dir="ltr">

```
portfolio-fastapi/
├── app/
│   ├── main.py            # API and static file serving
│   └── static/
│       ├── index.html     # page structure
│       ├── admin.html     # admin panel (/admin)
│       ├── css/           # style.css, admin.css
│       └── js/            # main.js (site), admin.js (panel)
├── requirements.txt
├── .env.example           # sample settings
├── .gitignore
├── LICENSE
└── README.md
```

</div>

## اجرا روی سیستم خودتان

پیش‌نیاز: Python نسخه ۳.۱۰ یا بالاتر.

**۱. گرفتن پروژه**

<div dir="ltr">

```bash
git clone https://github.com/Sdsahand/portfolio-fastapi.git
cd portfolio-fastapi
```

</div>

**۲. ساخت و فعال‌سازی محیط مجازی**

<div dir="ltr">

```bash
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS / Linux
source .venv/bin/activate
```

</div>

**۳. نصب وابستگی‌ها**

<div dir="ltr">

```bash
pip install -r requirements.txt
```

</div>

**۴. اجرا**

<div dir="ltr">

```bash
uvicorn app.main:app --reload
```

</div>

سایت روی `http://127.0.0.1:8000` و مستندات API روی `http://127.0.0.1:8000/docs` در دسترس است. فایل تنظیمات لازم نیست؛ هنگام اجرا یک توکن ادمین تصادفی در ترمینال چاپ می‌شود.

## API

| متد | مسیر | توضیح |
|---|---|---|
| `GET` | `/api/health` | بررسی سلامت سرویس |
| `POST` | `/api/contact` | ارسال پیام از فرم تماس |
| `GET` | `/api/messages` | لیست پیام‌ها (نیازمند هدر `X-Admin-Token`) |
| `DELETE` | `/api/messages/{id}` | حذف یک پیام (نیازمند هدر `X-Admin-Token`) |
| `GET` | `/admin` | پنل مدیریت پیام‌ها |

نمونه ارسال پیام:

<div dir="ltr">

```bash
curl -X POST http://127.0.0.1:8000/api/contact \
  -H "Content-Type: application/json" \
  -d '{"name":"Sara","email":"sara@example.com","message":"Hello, I like your work!"}'
```

</div>

مشاهده پیام‌ها (به‌جای `abc123` توکن خودتان را بگذارید):

<div dir="ltr">

```bash
curl http://127.0.0.1:8000/api/messages -H "X-Admin-Token: abc123"
```

</div>

## پنل مدیریت

برای خواندن و حذف پیام‌ها بدون ترمینال، آدرس زیر را در مرورگر باز کنید:

<div dir="ltr">

```
http://127.0.0.1:8000/admin
```

</div>

توکنی را که هنگام اجرا در ترمینال چاپ شده وارد کنید (یا `ADMIN_TOKEN` خودتان را در `.env` تعیین کنید تا ثابت بماند). توکن فقط تا بستن تب در مرورگر نگه داشته می‌شود. بعد از ۱۰ تلاش ناموفق، آن IP برای مدتی مسدود می‌شود.

> ⚠️ روی سرور واقعی حتماً از HTTPS استفاده کنید و یک توکن طولانی و تصادفی بگذارید، چون توکن در هدر درخواست ارسال می‌شود.

## متغیرهای محیطی

| نام | توضیح | پیش‌فرض |
|---|---|---|
| `ADMIN_TOKEN` | توکن پنل مدیریت؛ اگر خالی باشد در هر اجرا یک توکن تصادفی ساخته و در ترمینال چاپ می‌شود | تصادفی |
| `DB_PATH` | مسیر فایل SQLite | `messages.db` |
| `RATE_LIMIT` | حداکثر تعداد پیام در هر بازه | `5` |
| `RATE_WINDOW_SECONDS` | طول بازه به ثانیه | `600` |
| `SMTP_HOST`، `SMTP_PORT`، `SMTP_USER`، `SMTP_PASSWORD`، `MAIL_TO` | تنظیمات ایمیل (اختیاری) | خالی |

> ⚠️ اگر `.env` می‌سازید، هرگز آن را در گیت‌هاب قرار ندهید. این فایل در `.gitignore` هست.

## دیپلوی روی Render (اختیاری)

1. ریپو را به حساب Render وصل کنید و یک **Web Service** جدید بسازید.
2. Build Command: `pip install -r requirements.txt`
3. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. در بخش Environment مقدار `ADMIN_TOKEN` را با یک رشته طولانی و تصادفی تنظیم کنید تا بعد از هر دیپلوی ثابت بماند.

نکته: در پلن رایگان Render سرویس بعد از مدتی بی‌کاری می‌خوابد و دیسک موقتی است، پس فایل SQLite ممکن است با هر دیپلوی پاک شود. برای استفاده واقعی می‌توانید از PostgreSQL (مثلاً Supabase) استفاده کنید.

## ایده‌های توسعه

- [ ] مهاجرت از SQLite به PostgreSQL
- [ ] پنل ساده مدیریت پیام‌ها
- [ ] افزودن تست با `pytest` و `httpx`
- [ ] اضافه کردن Docker و GitHub Actions
- [ ] بلاگ با مدیریت محتوا از طریق API

## مجوز

این پروژه تحت مجوز [MIT](LICENSE) منتشر شده است. می‌توانید از آن به‌عنوان قالب استفاده کنید.

## نسخه زنده

این نسخه بک‌اند دارد و برای اجرا به یک سرور نیاز دارد، به همین دلیل آنلاین منتشر نشده است. برای دیدن ظاهر و انیمیشن‌های سایت، **نسخه استاتیک** (بدون بک‌اند و فرم تماس) آنلاین است:

🌐 **[sdsahand.github.io/portfolio-static](https://sdsahand.github.io/portfolio-static/)**

📦 کد نسخه استاتیک: [github.com/Sdsahand/portfolio-static](https://github.com/Sdsahand/portfolio-static)

</div>
