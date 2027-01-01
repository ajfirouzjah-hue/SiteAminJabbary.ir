# WORKLOG — نسخه ۳.۰.۰ سایت امین جباری فیروزجاه (`amin-site-v3`)

این فایل لاگ زنده‌ی کار است؛ در صورت توقف، با خواندن آن ادامه‌ی کار ممکن است.
هر فاز فقط پس از تست و تایید کیفیت بسته شده است. رمزها و مقادیر حساس در این فایل نیستند.

## وضعیت کلی

| فاز | عنوان | وضعیت |
|---|---|---|
| ۰ | بررسی و پایه‌گذاری نسخه ۳ (کپی از v2 + فونت ساحل) | ✅ تکمیل |
| ۱ | هویت برند: lib/brand، brand.css پویا، اعتبارسنجی، تست | ✅ تکمیل |
| ۲ | موتور بلوک‌ها: lib/blocks (۱۳ نوع)، رندر امن، تست | ✅ تکمیل |
| ۳ | محصولات و صفحات سفارشی: مهاجرت 0003، API، صفحات عمومی، سئو | ✅ تکمیل |
| ۴ | ویرایشگر بلوکی پنل + پیش‌نمایش سرور (مقاله/محصول/صفحه) | ✅ تکمیل (تست مرورگر) |
| ۵ | بخش هویت برند در پنل + پیش‌نمایش زنده | ✅ تکمیل (تست مرورگر) |
| ۶ | تست جامع، build، dry-run، workerd، موبایل | ✅ تکمیل (۱۴۶ تست موفق) |
| ۷ | commit و push نسخه 3.0.0 به مخزن | ✅ تکمیل (کامیت e98d2e0) |
| ۸ | رفع خطای بیلد Cloudflare Workers Builds | ✅ تکمیل (نام Worker اصلاح شد؛ اسکریپت setup:d1 اضافه شد) |
| ۹ | ساخت خودکار D1 در بیلد CI (رفع دائمی خطای 10181) | ✅ تکمیل (تست محلی و مسیر خطا؛ منتظر بیلد بعدی کلادفلر) |

## فاز ۰ — پایه‌گذاری (تکمیل‌شده)
- نسخه ۲ در `../amin-site-v2` و نسخه ۱ در `../amin-portfolio` دست‌نخورده ماندند.
- نسخه ۳ در پوشه مستقل `amin-site-v3` (package 3.0.0) از سورس v2 ساخته شد.
- فونت ساحل (Sahel Regular/Bold/Black woff2) دانلود و به `public/assets/fonts` و `tokens.css` اضافه شد.

## فاز ۱ — هویت برند (تکمیل‌شده)
- `src/lib/brand.js`: `DEFAULT_BRAND`، `FONT_LIBRARY` (وزیرمتن، ساحل)، `validateBrand`، `brandCss` (تولید @font-face سفارشی، متغیرهای رنگ/فونت/شعاع/عرض قالب، محاسبه رنگ‌های مشتق و کنتراست، تم روشن و تاریک، قواعد تیترها).
- کلید `brand` به `SETTING_KEYS` (content و validate) اضافه شد؛ `validateSetting` برای brand از `validateBrand` استفاده می‌کند.
- مسیر `GET /brand.css` در Worker با ETag/304 و `Cache-Control: must-revalidate`.
- لینک `/brand.css` در همه صفحات عمومی (به‌جز admin/crm/login) بعد از `tokens.css`.

## فاز ۲ — موتور بلوک‌ها (تکمیل‌شده)
- `src/lib/blocks.js`: `validateBlocks`، `renderBlocks`، `blocksToPlain`، `inline` (بولد/ایتالیک/کد/لینک امن).
- ۱۳ نوع: heading، paragraph، list، image، table، link، video، audio، quote، code، divider، cta، file.
- همه متن‌ها escape؛ URLها با `safeUrl` محدود (https/نسبی/mailto برای لینک)؛ `javascript:`/`data:`/`//` رد می‌شوند.
- CSP به‌روزرسانی شد: `media-src 'self' https:` برای پخش ویدئو/صدا.

## فاز ۳ — محصولات و صفحات (تکمیل‌شده)
- مهاجرت `0003_brand_and_blocks.sql`: `ALTER TABLE articles/services ADD COLUMN blocks`، جدول‌های `products` و `pages`، درج تنظیمات `brand`، تبدیل مقالات بذر به بلوک، بذر ۲ محصول و ۲ صفحه (قوانین، پرسش‌های متداول).
- API عمومی: `products`، `products/:slug`، `pages/:slug`؛ `site` حالا `pages` فوتر و `brand` را هم برمی‌گرداند؛ مقاله/خدمت در صورت وجود بلوک از رندرر بلوکی استفاده می‌کنند.
- CMS: مجموعه‌های `products` و `pages` + `POST /api/cms/preview`؛ `validateProduct`/`validatePage`؛ `overview` شمارش محصولات/صفحات.
- Worker: مسیرهای `/products/:slug` و `/pages/:slug` با تزریق متادیتا و JSON-LD؛ سایت‌مپ شامل محصولات/صفحات.
- فرانت‌اند: `products.html`، `product.html`، `page.html` + `products.js`، `product.js`، `page.js`؛ کارت محصول، بخش محصولات صفحه اصلی، لینک محصولات در هدر/فوتر و صفحات فوتر، استایل بلوک‌ها و محصولات در `pages.css`.

## فاز ۴ — ویرایشگر بلوکی پنل (تکمیل‌شده)
- `public/assets/js/admin/blocks-editor.js`: کارت هر بلوک با فیلدهای مخصوص نوع، جابه‌جایی بالا/پایین، کپی، حذف، افزودن بلوک از منوی نوع.
- `admin.js`: `blockEditorHtml`/`setupBlockEditor` با پیش‌نمایش زنده از `POST /api/cms/preview` (دیبانس ۷۰۰ms + دکمه به‌روزرسانی)؛ ویرایشگر مقاله، محصول و صفحه بازنویسی شد.
- تست مرورگر: ویرایش مقاله (۱۱ بلوک، ۶ بلوک پیش‌نمایش)، ویرایش محصول (۶ بلوک، پیش‌نمایش ۳)، ویرایش صفحه (۷ بلوک)، ساخت محصول جدید با دو بلوک از طریق UI و حذف آن؛ پیش‌نمایش روی workerd هم تست شد.

## فاز ۵ — بخش هویت برند در پنل (تکمیل‌شده)
- `renderBrand` در `admin.js`: پیش‌نمایش زنده (کارت نمونه با رنگ/فونت/شعاع/مقیاس)، ۱۱ فیلد رنگ (color picker + hex)، انتخاب فونت متن/تیتر/وزن تیتر، اندازه پایه، ارتفاع خط، مقیاس تیتر، فاصله حروف، شعاع، عرض قالب، فونت‌های سفارشی (repeater).
- ذخیره (`PUT /api/cms/settings` key=brand)، بازنشانی به پیش‌فرض با تایید؛ تست مرورگر: تغییر رنگ تاکیدی به #2563eb و فونت به ساحل و اندازه ۱۷px → brand.css به‌روزرسانی شد؛ بازنشانی → پیش‌فرض برگشت.

## فاز ۶ — تست و کیفیت (تکمیل‌شده)
- `npm test`: ۱۴۶ موفق، ۰ ناموفق (شامل گروه‌های جدید: هویت برند، موتور بلوک‌ها، محصولات، صفحات سفارشی، ویرایشگر بلوکی و صفحات پویا).
- `npm run build`: ۱۶ فایل HTML، ۳۲ دارایی نسخه‌گذاری‌شده، ۷۴۵KB.
- `npx wrangler deploy --dry-run`: موفق (Worker ۱۳۴KB / gzip ۲۷.۵KB).
- `wrangler d1 migrations apply --local`: اعمال افزایشی 0003 روی D1 موجود موفق؛ `wrangler dev` (workerd) بالا آمد؛ همه مسیرها ۲۰۰، CSP با media-src، ورود و پیش‌نمایش بلوک‌ها تست شد.
- QA موبایل ۳۹۰px: رفع سرریز افقی صفحات دارای جدول بلوکی (گریدهای تک‌ستونی با minmax(0,1fr)).

## فاز ۷ — مخزن (در حال انجام)
- [ ] بازبینی فایل‌های قابل کامیت (بدون `.dev.vars`، `.dev-data`، `.wrangler`، `dist`، `node_modules`)
- [ ] commit نسخه 3.0.0 و push به `https://github.com/ajfirouzjah-hue/SiteAminJabbary.ir` (شاخه main)
- [ ] کلون تازه: تست + build + اسکن رمز

## مراحل باقی‌مانده برای کاربر (اتصال به کلادفلر)
1. `npx wrangler login`
2. `npx wrangler d1 create amin-site-db` (یا استفاده از همان D1 نسخه ۲) و جایگزینی `database_id` در `wrangler.jsonc`
3. `npx wrangler d1 migrations apply amin-site-db --remote` (اگر D1 نسخه ۲ دارید فقط 0003 اعمال می‌شود)
4. `npm run hash-password -- "رمز-قوی"` و `npx wrangler secret put ADMIN_PASSWORD_HASH`
5. `npm run build` و `npx wrangler deploy`
6. اتصال دامنه `aminjabbary.ir` از Domains & Routes

## یادداشت‌های محلی (خارج از مخزن)
- رمز محلی توسعه در `.dev.vars` است (در اولین اجرا تصادفی ساخته شد؛ در git نیست).
- پایگاه داده محلی Node: `.dev-data/local.sqlite`؛ پایگاه داده محلی workerd: `.wrangler/state/v3/d1`.

## فاز ۸ — رفع خطای بیلد کلادفلر (تکمیل‌شده)

- لاگ بیلد Workers Builds نشان داد دو مشکل وجود دارد:
  1. نام Worker در wrangler.jsonc برابر site-amin-jabbary بود ولی پروژه CI نام siteaminjabbary-ir دارد → نام به siteaminjabbary-ir تغییر کرد.
  2. خطای D1 (کد 10181): database_id هنوز 00000000-0000-0000-0000-000000000000 بود و پایگاه داده در حساب کاربر ساخته نشده بود.
- چون این محیط به حساب کلادفلر کاربر دسترسی ندارد (wrangler whoami: not authenticated)، شناسه واقعی D1 از اینجا قابل دریافت نیست.
- افزوده شد: اسکریپت scripts/setup-d1.mjs (npm run setup:d1) که پس از wrangler login، پایگاه داده amin-site-db را می‌سازد/پیدا می‌کند و database_id را خودکار در wrangler.jsonc می‌نویسد.
- build.mjs در صورت باقی‌ماندن شناسه جایگزین هشدار می‌دهد؛ README و docs/DEPLOY_CLOUDFLARE.md به‌روزرسانی شدند.
- مراحل باقی‌مانده برای کاربر: npx wrangler login → npm run setup:d1 → commit و push wrangler.jsonc → npm run db:migrate:remote → ثبت Secret ADMIN_PASSWORD_HASH → بیلد مجدد در کلادفلر.

## فاز ۹ — ساخت خودکار D1 در بیلد کلادفلر (تکمیل‌شده)

- لاگ دوم نشان داد نام Worker درست شده اما خطای 10181 (database_id صفر) باقی است؛ کاربر هنوز D1 نساخته و این محیط هم به حساب کلادفلر دسترسی ندارد.
- راه‌حل: scripts/build.mjs در محیط CI (WORKERS_CI/CI یا توکن کلادفلر) و در صورت صفر بودن database_id، به‌صورت خودکار:
  1. wrangler d1 list --json → یافتن amin-site-db یا wrangler d1 create amin-site-db --location apac
  2. نوشتن شناسه در wrangler.jsonc (در همان workspace بیلد تا مرحله deploy از آن استفاده کند)
  3. wrangler d1 migrations apply amin-site-db --remote --force
- در محیط محلی (بدون CI) فقط هشدار می‌دهد و سریع رد می‌شود؛ مسیر خطا با توکن نامعتبر تست شد (بیلد موفق، بدون تغییر config).
- مستندات README و DEPLOY_CLOUDFLARE به‌روزرسانی شد.
- پس از push، Workers Builds خودکار بیلد جدید را اجرا می‌کند؛ اگر توکن CI اجازه D1 داشته باشد دیپلوی موفق می‌شود. سپس فقط ثبت Secret ADMIN_PASSWORD_HASH و اتصال دامنه می‌ماند.
