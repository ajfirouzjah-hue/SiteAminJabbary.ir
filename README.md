# سایت امین جباری فیروزجاه — نسخه ۲.۰.۰

وب‌سایت چندصفحه‌ای حرفه‌ای + پنل مدیریت محتوا (CMS) + سیستم مستقل «سرنخ‌ها و فروش» (CRM)، ساخته‌شده برای اجرا روی **Cloudflare Workers + D1** بدون هیچ حالت نمایشی یا داده دمو.

> نسخه قبلی در پوشه `../amin-portfolio` دست‌نخورده باقی مانده است؛ این نسخه در پوشه مستقل `amin-site-v2` توسعه داده شده و نسخه‌های بعدی نیز باید پوشه و نسخه جداگانه داشته باشند.

---

## ۱) معماری در یک نگاه

```
amin-site-v2/
├─ public/                     فایل‌های استاتیک (سورس فرانت‌اند)
│  ├─ index.html               صفحه اصلی (هیرو، نمونه‌کارهای شاخص، خدمات، مقالات، CTA)
│  ├─ portfolio.html           فهرست نمونه‌کارها + فیلتر دسته
│  ├─ project.html             قالب صفحه /portfolio/:slug (متادیتا را Worker تزریق می‌کند)
│  ├─ services.html            فهرست خدمات + روند کار
│  ├─ service.html             قالب صفحه /services/:slug
│  ├─ articles.html            فهرست مقالات + جستجو + فیلتر + بارگذاری بیشتر
│  ├─ article.html             قالب صفحه /articles/:slug
│  ├─ order.html               فرم حرفه‌ای ثبت سفارش (کد پیگیری یکتا)
│  ├─ about.html               درباره من (متن، آمار، ارزش‌ها، مهارت‌ها، روند کار)
│  ├─ contact.html             تماس با من + فرم پیام + عضویت خبرنامه
│  ├─ login.html               ورود مدیر
│  ├─ admin.html               پنل «مدیریت محتوا» (CMS)
│  ├─ crm.html                 پنل «سرنخ‌ها و فروش» (CRM — کاملاً متمایز)
│  └─ assets/{css,js,fonts,img}
├─ src/
│  ├─ worker.js                نقطه ورود Worker: مسیریاب API، صفحات پویا، sitemap/robots/rss، سرو ASSETS
│  ├─ lib/                     http، auth، validate، markdown، pages، content، password
│  └─ api/                     public.js، auth.js، cms.js، crm.js
├─ migrations/
│  ├─ 0001_schema.sql          اسکیمای D1 (settings, projects, articles, services, orders, leads, messages, members, sales, events, sessions, rate_limits, login_locks)
│  └─ 0002_seed_content.sql    محتوای واقعی اولیه (تنظیمات، ۶ خدمت، ۶ نمونه‌کار، ۲ مقاله)
├─ scripts/
│  ├─ build.mjs                ساخت dist/public + نسخه‌گذاری هش‌دار CSS/JS
│  ├─ dev-server.mjs           اجرای همان Worker روی Node با شبیه‌ساز D1 (node:sqlite)
│  ├─ d1-shim.mjs              شبیه‌ساز D1 برای محیط محلی و تست
│  ├─ hash-password.mjs        ساخت هش PBKDF2 برای رمز مدیر
│  └─ reset-db.mjs             پاک‌کردن پایگاه داده محلی
├─ tests/run-tests.mjs         ۷۶ تست خودکار بک‌اند (API، امنیت، CMS، CRM، Markdown)
├─ wrangler.jsonc              پیکربندی Cloudflare Workers + Assets + D1
├─ docs/WORKLOG.md             لاگ زنده فازها و وضعیت کار
├─ docs/DEPLOY_CLOUDFLARE.md   راهنمای گام‌به‌گام انتشار
├─ .dev.vars.example           نمونه متغیرهای محلی (فایل واقعی .dev.vars در git نیست)
└─ package.json
```

**جریان کار:** مرورگر → Worker (`src/worker.js`) → API یا ASSETS. Worker برای صفحات `/portfolio/:slug`، `/articles/:slug`، `/services/:slug` قالب را از ASSETS می‌گیرد و متادیتای SEO (title، description، canonical، OG، JSON-LD) را از D1 تزریق می‌کند. همه درخواست‌ها از Worker عبور می‌کنند (`run_worker_first: true`) تا CSP و هدرهای امنیتی روی پاسخ‌های استاتیک هم اعمال شود.

**تفکیک کامل دو پنل:**
- `admin.html` (مدیریت محتوا): نمونه‌کارها، مقالات (ویرایشگر Markdown با پیش‌نمایش زنده)، خدمات، تنظیمات سایت (اطلاعات تماس، هیرو، درباره من، مهارت‌ها/روند، فرم‌ها/دسته‌ها، سئو). تم زمردی، نوار کناری راست.
- `crm.html` (سرنخ‌ها و فروش): داشبورد فروش، قیف سرنخ‌ها (کانبان ۶ مرحله‌ای)، سفارش‌ها، پیام‌ها، اعضا، فروش، بازدیدکنندگان با مسیر پیمایش. تم کهربایی، ناوبری افقی بالا، API و جدول‌های جدا (`/api/crm/*`).
- ورود مشترک از `login.html`؛ نشست و CSRF مشترک است اما داده‌ها و منطق دو بخش کاملاً جدا هستند.

---

## ۲) اجرای محلی

پیش‌نیاز: Node.js ۲۲ به بالا (برای `node:sqlite`).

```bash
npm install          # فقط wrangler (ابزار انتشار) را نصب می‌کند
npm run dev          # http://127.0.0.1:8787
```

- در اولین اجرا فایل `.dev.vars` با یک **رمز تصادفی** ساخته می‌شود و در کنسول چاپ می‌شود (این فایل در git نیست). نام کاربری `admin` است. رمز را می‌توانید در `.dev.vars` تغییر دهید (مقدار `ADMIN_PASSWORD`).
- آدرس‌ها: سایت `/`، مدیریت محتوا `/admin`، سرنخ‌ها و فروش `/crm`، ورود `/login`.
- پایگاه داده محلی: `.dev-data/local.sqlite` (با `npm run db:reset` پاک و با اجرای بعدی از نو ساخته می‌شود).

**اجرای محیط واقعی کلادفلر به‌صورت محلی:**

```bash
npm run build
npx wrangler d1 migrations apply amin-site-db --local
npm run preview      # build + wrangler dev (workerd + D1 محلی)
```
برای `wrangler dev` باید در `.dev.vars` مقدار `ADMIN_PASSWORD_HASH` وجود داشته باشد:
```bash
npm run hash-password -- "رمز-قوی-شما"   # خروجی pbkdf2$... را در .dev.vars بگذارید
```

---

## ۳) تست و کیفیت

```bash
npm test             # ۷۶ تست بک‌اند (API عمومی، فرم‌ها، رهگیری، محدودیت نرخ، احراز هویت، CMS، CRM، Markdown امن)
npm run build        # ساخت خروجی dist/public + بررسی فایل‌های الزامی + نسخه‌گذاری هش دارایی‌ها
npx wrangler deploy --dry-run   # اعتبارسنجی پیکربندی Worker/Assets/D1 بدون انتشار
```

---

## ۴) امنیت

| موضوع | پیاده‌سازی |
|---|---|
| XSS | escape همه خروجی‌ها در فرانت‌اند و رندر Markdown امن در سرور (HTML خام پذیرفته نمی‌شود)؛ CSP سخت‌گیرانه `script-src 'self'` روی همه پاسخ‌ها |
| CSRF | کوکی نشست `HttpOnly; SameSite=Strict` + هدر `X-CSRF-Token` برای همه نوشتن‌ها + بررسی `Origin` |
| رمز عبور | PBKDF2-SHA256 (۱۰۰٬۰۰۰ تکرار، نمک تصادفی) با مقایسه زمان‌ثابت؛ رمز فقط به‌صورت هش در Secret کلادفلر |
| Brute force | محدودیت نرخ در D1 برای ورود/تماس/عضویت/سفارش/رهگیری + قفل ۱۵ دقیقه‌ای پس از ۵ تلاش ناموفق |
| ورودی‌ها | اعتبارسنجی و پاک‌سازی سمت سرور در `src/lib/validate.js` (طول، الگو، enum، URL امن، مبلغ) |
| تله ربات | فیلد honeypot در فرم‌های تماس/عضویت/سفارش |
| Path Traversal | مسیرها با resolve محدود به پوشه assets؛ فایل‌های پنهان و `server/` مسدود |
| هدرها | CSP، `X-Frame-Options: DENY`، `nosniff`، `Referrer-Policy`، `Permissions-Policy`، COOP/CORP، HSTS در HTTPS |
| نشست | توکن تصادفی ۲۵۶ بیتی؛ در D1 فقط SHA-256 توکن ذخیره می‌شود؛ انقضای ۸ ساعته |
| داده حساس | `.dev.vars`، `.dev-data/`، `.wrangler/`، `dist/` و `node_modules/` در `.gitignore`؛ هیچ رمزی در مخزن نیست |

---

## ۵) افزودن یا حذف محتوا

همه محتوا از پنل `/admin` مدیریت می‌شود (نیازی به دست‌زدن به کد نیست):

- **نمونه‌کار**: افزودن/ویرایش/حذف، تعیین دسته، تصویر، گرادیان، آیکون، شاخص/منتشرشده، ترتیب. حذف پروژه بلافاصله از `/portfolio` و سایت‌مپ حذف می‌شود.
- **مقاله**: نوشتن با Markdown (عنوان، بولد، لیست، لینک، نقل‌قول، کد) + پیش‌نمایش زنده، پیش‌نویس/منتشرشده، برچسب، کاور، مقاله ویژه. انتشار مقاله آن را در `/articles`، RSS و سایت‌مپ قرار می‌دهد.
- **خدمت**: شرح کامل Markdown، ویژگی‌ها، قیمت پایه، مدت، آیکون، ترتیب.
- **تنظیمات سایت**: اطلاعات تماس (تکرارشونده)، هیرو و آمار، درباره من، مهارت‌ها/نرم‌افزارها/روند کار، گزینه‌های فرم و دسته‌ها، سئو.

> برای افزودن یک نمونه‌کار جدید از پنل: مدیریت محتوا → نمونه‌کارها → «افزودن نمونه‌کار». نامک (slug) خالی را خودکار از عنوان می‌سازد و در صورت تکراری بودن شماره اضافه می‌کند.

---

## ۶) انتشار روی کلادفلر

راهنمای کامل و گام‌به‌گام: [`docs/DEPLOY_CLOUDFLARE.md`](docs/DEPLOY_CLOUDFLARE.md)

خلاصه:
```bash
npx wrangler login
npx wrangler d1 create amin-site-db          # database_id را در wrangler.jsonc جایگزین کنید
npm run build
npx wrangler d1 migrations apply amin-site-db --remote
npm run hash-password -- "رمز-قوی-مدیر"      # خروجی را به‌صورت Secret ثبت کنید
npx wrangler secret put ADMIN_PASSWORD_HASH
npx wrangler deploy
```
سپس دامنه `aminjabbary.ir` (و `www`) را در بخش Domains & Routes پروژه Worker متصل کنید.

---

## ۷) نگهداری

- **بازسازی پس از تغییر استاتیک‌ها:** `npm run build` (اگر `wrangler dev` در حال اجراست، ابتدا آن را متوقف کنید؛ در ویندوز فایل‌های `dist` قفل می‌شوند). سپس `npx wrangler deploy`.
- **پشتیبان‌گیری از داده‌ها:** از پنل CRM خروجی CSV بگیرید یا با `npx wrangler d1 export amin-site-db --remote --output backup.sql` نسخه کامل D1 تهیه کنید.
- **تغییر رمز مدیر:** `npm run hash-password -- "رمز-جدید"` و سپس `npx wrangler secret put ADMIN_PASSWORD_HASH`.
- **بازنشانی کامل پایگاه داده:** `npx wrangler d1 delete amin-site-db` (احتیاط: همه داده‌ها پاک می‌شود) و ساخت مجدد طبق راهنما.

---

## ۸) وضعیت کار و ادامه

لاگ زنده فازها، تصمیم‌ها و کارهای باقی‌مانده در [`docs/WORKLOG.md`](docs/WORKLOG.md) نگهداری می‌شود. تاریخچه تغییرات در [`CHANGELOG.md`](CHANGELOG.md).
