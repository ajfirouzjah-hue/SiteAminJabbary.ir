# سایت امین جباری فیروزجاه — نسخه ۳.۰.۰

وب‌سایت چندصفحه‌ای + **هویت برند و تایپوگرافی ساختاریافته** + **ویرایشگر بلوکی محتوا** (متن، تیتر، لیست، جدول، تصویر، لینک، ویدئو، صدا/موسیقی، نقل‌قول، کد، فایل و کادر دعوت به اقدام) + پنل مدیریت محتوا (CMS) + سیستم مستقل «سرنخ‌ها و فروش» (CRM)، آماده اجرا روی **Cloudflare Workers + D1** بدون هیچ حالت نمایشی.

> نسخه ۲.۰.۰ در پوشه `../amin-site-v2` و نسخه ۱ در `../amin-portfolio` دست‌نخورده باقی مانده‌اند. هر نسخه پوشه و شماره نسخه مستقل دارد.

---

## ۱) معماری

```
amin-site-v3/
├─ public/                     فایل‌های استاتیک (سورس فرانت‌اند)
│  ├─ index.html               صفحه اصلی (هیرو، نمونه‌کار شاخص، خدمات، محصولات، مقالات، CTA)
│  ├─ portfolio.html · project.html        فهرست و صفحه /portfolio/:slug
│  ├─ services.html · service.html         فهرست و صفحه /services/:slug
│  ├─ products.html · product.html         فهرست و صفحه محصول /products/:slug   ← جدید
│  ├─ articles.html · article.html         فهرست و صفحه /articles/:slug
│  ├─ page.html                            صفحه سفارشی /pages/:slug             ← جدید
│  ├─ order.html · about.html · contact.html
│  ├─ login.html · admin.html (CMS) · crm.html (CRM مستقل)
│  └─ assets/{css,js,fonts,img}
├─ src/
│  ├─ worker.js                مسیریاب: API، صفحات پویا + متادیتای SEO، brand.css، sitemap/robots/rss، ASSETS
│  ├─ lib/
│  │  ├─ brand.js              هویت برند: اعتبارسنجی رنگ/فونت/استایل + تولید brand.css
│  │  ├─ blocks.js             موتور بلوک‌ها: اعتبارسنجی، رندر HTML امن، متن ساده
│  │  ├─ validate.js · content.js · http.js · auth.js · markdown.js · pages.js · password.js
│  └─ api/                     public.js · auth.js · cms.js · crm.js
├─ migrations/
│  ├─ 0001_schema.sql          اسکیمای پایه (نسخه ۲)
│  ├─ 0002_seed_content.sql    محتوای واقعی اولیه (نسخه ۲)
│  └─ 0003_brand_and_blocks.sql  ← جدید: ستون blocks، جدول‌های products و pages، تنظیمات brand، بذر محصولات/صفحات و تبدیل مقالات به بلوک
├─ scripts/                    build · dev-server · d1-shim · hash-password · reset-db
├─ tests/run-tests.mjs         ۱۴۶ تست خودکار (API، امنیت، برند، بلوک‌ها، محصولات، صفحات، CMS، CRM)
├─ wrangler.jsonc              Workers + Assets (run_worker_first) + D1
├─ docs/WORKLOG.md · docs/DEPLOY_CLOUDFLARE.md
└─ package.json (v3.0.0)
```

**جریان:** مرورگر → Worker → API یا ASSETS. `brand.css` به‌صورت پویا از تنظیمات `brand` در D1 ساخته می‌شود و در همه صفحات عمومی بعد از `tokens.css` لینک شده است. محتوای مقاله/محصول/صفحه به‌صورت JSON بلوکی در D1 ذخیره و در سرور به HTML امن تبدیل می‌شود؛ پیش‌نمایش پنل هم از همان رندرر سرور استفاده می‌کند.

**تفکیک پنل‌ها:** `admin.html` (مدیریت محتوا: نمونه‌کار، مقالات، خدمات، محصولات، صفحات سفارشی، هویت برند، تنظیمات — تم زمردی) و `crm.html` (سرنخ‌ها، سفارش‌ها، پیام‌ها، اعضا، فروش، بازدیدکنندگان — تم کهربایی، API جدا `/api/crm/*`).

---

## ۲) اجرای محلی

پیش‌نیاز: Node.js 22+.

```bash
npm install
npm run dev          # http://127.0.0.1:8787
```

- در اولین اجرا `.dev.vars` با یک **رمز تصادفی** ساخته و در کنسول چاپ می‌شود (در git نیست). نام کاربری `admin`.
- آدرس‌ها: `/` سایت، `/admin` مدیریت محتوا، `/crm` سرنخ‌ها و فروش، `/login` ورود.
- پایگاه داده محلی: `.dev-data/local.sqlite` (پاک‌سازی: `npm run db:reset`).

**اجرای محیط واقعی کلادفلر به‌صورت محلی:**
```bash
npm run build
npx wrangler d1 migrations apply amin-site-db --local
npm run hash-password -- "رمز-قوی"        # خروجی pbkdf2$... را در .dev.vars به‌عنوان ADMIN_PASSWORD_HASH بگذارید
npm run preview                            # build + wrangler dev (workerd + D1 محلی)
```

**تست:** `npm test` (۱۴۶ تست) · `npm run build` · `npx wrangler deploy --dry-run`.

---

## ۳) هویت برند و تایپوگرافی (`/admin` → هویت برند)

تنظیمات در کلید `brand` جدول `settings` ذخیره و از طریق `/brand.css` روی سایت اعمال می‌شود:

- **رنگ‌ها:** رنگ تاکیدی اصلی، تاکیدی تیره (هاور)، رنگ مکمل + رنگ‌های تم تاریک (پس‌زمینه، سطح کارت، سطح دوم، متن) و تم روشن (۴ رنگ). رنگ‌های مشتق مثل `--accent-soft`، `--text-muted`، `--surface-3` و کنتراست دکمه به‌صورت خودکار محاسبه می‌شوند.
- **تایپوگرافی:** فونت متن و فونت تیتر از کتابخانه فونت (وزیرمتن، ساحل + فونت‌های سفارشی)، اندازه متن پایه (۱۲–۲۲px)، ارتفاع خط (۱٫۴–۲٫۴)، ضخامت تیتر (۶۰۰–۹۰۰)، مقیاس تیترها (۰٫۸–۱٫۴) و فاصله حروف تیتر.
- **استایل‌های پایه:** شعاع گوشه‌ها (۰–۳۲px) و عرض قالب (۹۶۰–۱۴۴۰px).
- **فونت سفارشی:** افزودن فونت با شناسه، نام نمایشی و آدرس فایل woff2 (https یا `/assets/…`).
- **پیش‌نمایش زنده** قبل از ذخیره + بازنشانی به پیش‌فرض. خروجی با ETag و `must-revalidate` سرو می‌شود.

---

## ۴) ویرایشگر بلوکی محتوا (مقاله، محصول، صفحه سفارشی)

در `/admin` → مقالات / محصولات / صفحات سفارشی، هر محتوا از چند **بلوک** ساخته می‌شود. هر بلوک کارت مستقل دارد (جابه‌جایی بالا/پایین، کپی، حذف) و پیش‌نمایش زنده با رندرر واقعی سرور نمایش داده می‌شود.

| نوع بلوک | فیلدها | خروجی |
|---|---|---|
| تیتر | سطح (H2/H3/H4)، متن | `<h2 class="blk-heading">` |
| پاراگراف | متن با **بولد**، *ایتالیک*، `کد`، [لینک](url) | `<p class="blk-p">` |
| لیست | شماره‌دار یا نقطه‌ای، هر خط یک مورد | `<ul>/<ol class="blk-list">` |
| تصویر | آدرس، alt، توضیح | `<figure class="blk-figure">` با `loading="lazy"` |
| جدول | عنوان، سرستون‌ها (کاما)، سطرها (هر خط یک سطر با `|`) | جدول واکنش‌گرا با اسکرول افقی |
| لینک | عنوان، آدرس، توضیح، حالت کارت/دکمه | کارت لینک یا دکمه |
| ویدئو | آدرس mp4/webm، پوستر، توضیح | `<video controls>` |
| صدا / موسیقی | آدرس mp3/ogg/wav، عنوان، توضیح | `<audio controls>` |
| نقل‌قول | متن، منبع | `<blockquote class="blk-quote">` |
| کد | زبان، کد | `<pre class="blk-code">` (escape کامل) |
| خط جداکننده | — | `<hr class="blk-divider">` |
| کادر دعوت به اقدام | عنوان، متن، دکمه، لینک | کادر CTA با دکمه |
| فایل | آدرس، عنوان، توضیح | لینک دانلود |

**اعتبارسنجی و امنیت بلوک‌ها (سمت سرور):** حداکثر ۱۰۰ بلوک؛ آدرس‌های مجاز فقط `https://`، `/` نسبی، `mailto:` (برای لینک) و `#`؛ `javascript:`، `data:` و `//` رد می‌شوند؛ همه متن‌ها escape می‌شوند؛ HTML خام پذیرفته نمی‌شود. متن ساده بلوک‌ها برای جستجو و زمان مطالعه در ستون `content` ذخیره می‌شود.

**محصول:** عنوان، زیرعنوان، دسته، قیمت (صفر = استعلامی با برچسب دلخواه)، کاور، آیکون، امکانات، متن دکمه و لینک، وضعیت انتشار، ویژه، ترتیب + محتوای بلوکی. صفحه عمومی: `/products` و `/products/:slug` (با JSON-LD Product و محصولات مرتبط).

**صفحه سفارشی:** عنوان، نامک، توضیح، محتوای بلوکی، وضعیت، نمایش در فوتر، ترتیب. صفحه عمومی: `/pages/:slug`.

> خدمات همچنان با ویرایشگر Markdown (متن ساده) مدیریت می‌شوند؛ اگر برای خدمتی بلوک ذخیره شود، رندر بلوکی در اولویت است.

---

## ۵) امنیت

| موضوع | پیاده‌سازی |
|---|---|
| XSS | escape همه خروجی‌ها؛ رندر امن بلوک‌ها و Markdown؛ CSP سخت‌گیرانه (`script-src 'self'`، `media-src 'self' https:`، `img-src 'self' data: https:`) روی همه پاسخ‌ها از جمله فایل‌های استاتیک |
| CSRF | کوکی `HttpOnly; SameSite=Strict` + هدر `X-CSRF-Token` + بررسی `Origin` |
| رمز عبور | PBKDF2-SHA256 (۱۰۰٬۰۰۰ تکرار) با مقایسه زمان‌ثابت؛ فقط هش در Secret |
| Brute force | محدودیت نرخ در D1 + قفل ۱۵ دقیقه‌ای پس از ۵ تلاش ناموفق |
| ورودی‌ها | اعتبارسنجی سرور در `src/lib/validate.js`، `blocks.js` و `brand.js` (طول، الگو، enum، رنگ hex، عدد محدود، URL امن) |
| تله ربات | honeypot در فرم‌های تماس/عضویت/سفارش |
| هدرها | CSP، `X-Frame-Options: DENY`، `nosniff`، `Referrer-Policy`، `Permissions-Policy`، COOP/CORP، HSTS |
| اسرار | `.dev.vars`، `.dev-data/`، `.wrangler/`، `dist/`، `node_modules/` در `.gitignore`؛ هیچ رمزی در مخزن نیست |

---

## ۶) APIهای جدید نسخه ۳

| متد و مسیر | توضیح |
|---|---|
| `GET /brand.css` | استایل پویا از تنظیمات برند (ETag/304) |
| `GET /api/public/products` · `/api/public/products/:slug` | فهرست و جزئیات محصول (با `blocksHtml` و محصولات مرتبط) |
| `GET /api/public/pages/:slug` | صفحه سفارشی منتشرشده |
| `POST /api/cms/preview` | پیش‌نمایش بلوک‌ها با رندرر سرور (نیازمند نشست + CSRF) |
| `GET/POST/PUT/DELETE /api/cms/products` · `/api/cms/pages` | مدیریت محصولات و صفحات |
| `PUT /api/cms/settings` با `key: "brand"` | ذخیره هویت برند |

---

## ۷) انتشار روی کلادفلر

راهنمای کامل: [`docs/DEPLOY_CLOUDFLARE.md`](docs/DEPLOY_CLOUDFLARE.md)

```bash
npx wrangler login
npm run setup:d1                             # ساخت amin-site-db و جایگزینی خودکار database_id در wrangler.jsonc
npm run build
npm run db:migrate:remote                    # اعمال مهاجرت‌های 0001 تا 0003 روی D1 واقعی
npm run hash-password -- "رمز-قوی-مدیر"
npx wrangler secret put ADMIN_PASSWORD_HASH
npx wrangler deploy
```

**ساخت خودکار D1 در بیلد کلادفلر (از ۳.۰.۱):** اسکریپت `scripts/build.mjs` در محیط Workers Builds (وقتی `WORKERS_CI` یا توکن کلادفلر موجود باشد) و در صورت جایگزین‌بودن `database_id`، به‌صورت خودکار پایگاه داده `amin-site-db` را می‌سازد یا پیدا می‌کند، شناسه را در `wrangler.jsonc` می‌نویسد و مهاجرت‌ها را روی D1 واقعی اعمال می‌کند؛ سپس مرحله deploy همان بیلد موفق می‌شود. اگر توکن CI اجازه D1 نداشته باشد، پیام راهنما در لاگ بیلد چاپ می‌شود و باید `npm run setup:d1` را روی سیستم خود اجرا و `wrangler.jsonc` را push کنید.

**اگر مخزن را به Workers Builds کلادفلر وصل کرده‌اید:** نام Worker در `wrangler.jsonc` برابر `siteaminjabbary-ir` است (هم‌نام پروژه). فقط کافی است یک‌بار روی سیستم خودتان `npx wrangler login` و سپس `npm run setup:d1` را اجرا کنید، `wrangler.jsonc` به‌روزشده را commit و push کنید و `npm run db:migrate:remote` را بزنید. اگر `database_id` هنوز صفر بماند، دیپلوی کلادفلر با خطای «D1 binding 'DB' references database ... not found» متوقف می‌شود.

> اگر نسخه ۲ را قبلاً روی D1 مستقر کرده‌اید، فقط مهاجرت `0003_brand_and_blocks.sql` به‌صورت خودکار اعمال می‌شود و داده‌های موجود حفظ می‌شوند.

---

## ۸) وضعیت کار

لاگ زنده فازها و کارهای باقی‌مانده: [`docs/WORKLOG.md`](docs/WORKLOG.md) — تاریخچه تغییرات: [`CHANGELOG.md`](CHANGELOG.md).
