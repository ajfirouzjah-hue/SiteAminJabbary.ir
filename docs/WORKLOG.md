# WORKLOG — نسخه ۲.۰.۰ سایت امین جباری فیروزجاه (`amin-site-v2`)

این فایل لاگ زنده‌ی کار است؛ در صورت توقف، با خواندن آن ادامه‌ی کار ممکن است.
هر فاز فقط پس از تست و تایید کیفیت بسته شده است. رمزها و مقادیر حساس در این فایل نیستند.

## وضعیت کلی

| فاز | عنوان | وضعیت |
|---|---|---|
| ۰ | بررسی پروژه، محیط و مخزن | ✅ تکمیل |
| ۱ | معماری، اسکیمای D1، هسته Worker و احراز هویت | ✅ تکمیل (۷۶ تست موفق) |
| ۲ | صفحات عمومی سایت + API عمومی | ✅ تکمیل (۱۰ صفحه + سایت‌مپ/RSS؛ تست مرورگر و فرم سفارش) |
| ۳ | پنل مدیریت محتوا (CMS) | ✅ تکمیل (ورود، CRUD نمونه‌کار/مقاله/خدمت، تنظیمات؛ تست مرورگر) |
| ۴ | پنل سرنخ‌ها و فروش (CRM متمایز) | ✅ تکمیل (داشبورد، کانبان، سفارش، پیام، اعضا، فروش، بازدیدکنندگان؛ تست مرورگر) |
| ۵ | پیکربندی build و انتشار کلادفلر | ✅ تکمیل (build، wrangler dry-run، اجرای واقعی workerd + D1 محلی، مستندات) |
| ۶ | تست جامع، امنیت و بازبینی کیفیت | ✅ تکمیل (تست‌ها، اسکن رمز، موبایل/دسکتاپ، هدرها) |
| ۷ | انتقال به مخزن GitHub و push نهایی | ✅ تکمیل (کامیت `ef39083` روی `main`؛ کلون تازه تست و build شد) |

## فاز ۰ — بررسی (تکمیل‌شده)
- نسخه ۱ در `../amin-portfolio` دست‌نخورده می‌ماند؛ نسخه ۲ در پوشه مستقل `amin-site-v2`.
- مخزن `ajfirouzjah-hue/SiteAminJabbary.ir` فقط `README.md` داشت (کامیت `2044a36`). اعتبارنامه GitHub در Git Credential Manager ذخیره است.
- `node:sqlite` در Node 22.23 فعال است → شبیه‌ساز D1 برای اجرای محلی و تست. `wrangler 4.177` نصب شد (devDependency).

## فاز ۱ — معماری و هسته (تکمیل‌شده)
- `migrations/0001_schema.sql` (۱۳ جدول) و `0002_seed_content.sql` (تنظیمات واقعی، ۶ خدمت، ۶ نمونه‌کار، ۲ مقاله).
- `scripts/d1-shim.mjs`، `scripts/dev-server.mjs`، `scripts/hash-password.mjs`، `src/lib/{http,auth,password,validate,markdown,pages,content}.js`، `src/api/{public,auth,cms,crm}.js`، `src/worker.js`.
- تست: `tests/run-tests.mjs` — ۷۶ موفق، ۰ ناموفق.

## فاز ۲ — سایت عمومی (تکمیل‌شده)
- صفحات: `index`, `portfolio`, `project`, `services`, `service`, `articles`, `article`, `order`, `about`, `contact` + `login`.
- JS: `core/{utils,api,tracker}`, `site/{common,cards,home,portfolio,project,articles,article,services,service,order,about,contact}`.
- تست مرورگر: همه صفحات بدون خطا؛ فرم سفارش کد `ORD-2027-0001` تولید کرد؛ متادیتای مقاله/نمونه‌کار و سایت‌مپ بررسی شد.

## فاز ۳ — مدیریت محتوا (تکمیل‌شده)
- `public/admin.html`، `assets/css/{admin,cms}.css`، `assets/js/admin/admin.js`، `public/login.html`، `assets/js/panel/login.js`.
- تست مرورگر: ورود، افزودن/حذف نمونه‌کار، ویرایشگر مقاله با پیش‌نمایش، ذخیره و بازگردانی تنظیمات هیرو.

## فاز ۴ — سرنخ‌ها و فروش (تکمیل‌شده)
- `public/crm.html`، `assets/css/crm.css` (تم کهربایی/ناوبری افقی)، `assets/js/crm/crm.js`.
- تست مرورگر: چرخش همه تب‌ها، تبدیل سرنخ به فروش (کانبان + ثبت فاکتور)، کشوی مسیر بازدیدکننده، مودال سفارش.

## فاز ۵ — انتشار کلادفلر (تکمیل‌شده)
- `wrangler.jsonc`: Worker `site-amin-jabbary`، Assets از `dist/public` با `run_worker_first: true`، D1 `amin-site-db`، vars نام مدیر.
- `npm run build` → ۱۳ فایل HTML، ۲۸ دارایی نسخه‌گذاری‌شده، ۵۵۹KB.
- `npx wrangler deploy --dry-run` موفق (Worker: ۹۱KB / gzip ۱۹.۸KB).
- `npx wrangler d1 migrations apply amin-site-db --local` موفق؛ `wrangler dev` (workerd واقعی) بالا آمد و ورود، API، سفارش و هدرهای امنیتی روی پاسخ استاتیک هم تست شد.
- مستندات: `README.md`، `docs/DEPLOY_CLOUDFLARE.md`، `CHANGELOG.md`.

## فاز ۶ — تست و کیفیت (تکمیل‌شده)
- ۷۶/۷۶ تست بک‌اند؛ اسکن رمز در سورس بدون یافته (رمز محلی فقط در `.dev.vars` که gitignore است).
- QA مرورگر روی build واقعی (workerd): ۱۱ مسیر بدون خطا، بدون سرریز افقی؛ موبایل ۳۹۰px برای صفحه اصلی، سفارش، مقاله، مدیریت محتوا و CRM.
- رفع سرریز ۳px پنل مدیریت در موبایل (`min-width: 0`).

## فاز ۷ — مخزن (تکمیل‌شده)
- [x] بازبینی فایل‌های قابل کامیت (۷۴ فایل؛ `.dev.vars`، `.dev-data`، `.wrangler`، `dist`، `node_modules` طبق `.gitignore` خارج شدند)
- [x] اسکن رمز در فایل‌های مرحله‌بندی‌شده: بدون یافته
- [x] commit و push به `https://github.com/ajfirouzjah-hue/SiteAminJabbary.ir` شاخه `main` — کامیت `ef39083` روی کامیت اولیه `2044a36`
- [x] کلون تازه مخزن بررسی شد: بدون فایل ممنوعه/رمز، `npm test` → ۷۶ موفق، `npm run build` موفق

## مراحل باقی‌مانده برای کاربر (اتصال به کلادفلر)
1. `npx wrangler login`
2. `npx wrangler d1 create amin-site-db` و جایگزینی `database_id` در `wrangler.jsonc`
3. `npx wrangler d1 migrations apply amin-site-db --remote`
4. `npm run hash-password -- "رمز-قوی"` و `npx wrangler secret put ADMIN_PASSWORD_HASH`
5. `npx wrangler deploy`
6. اتصال دامنه `aminjabbary.ir` از بخش Domains & Routes

## یادداشت‌های محلی (خارج از مخزن)
- رمز محلی توسعه در `.dev.vars` است (در اولین اجرا تصادفی ساخته شد؛ قابل تغییر).
- پایگاه داده محلی توسعه: `.dev-data/local.sqlite` — شامل یک سفارش آزمایشی و رویدادهای تست مرورگر (فقط محلی، در git نیست).
- پایگاه داده محلی workerd: `.wrangler/state/v3/d1` — شامل یک سفارش آزمایشی (فقط محلی، در git نیست).
