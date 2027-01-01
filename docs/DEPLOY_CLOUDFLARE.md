# راهنمای انتشار روی Cloudflare (Workers + D1 + Assets)

این پروژه یک Worker کلادفلر است که هم API را اجرا می‌کند، هم صفحات پویا (جزئیات نمونه‌کار/مقاله/خدمت، سایت‌مپ، RSS) را می‌سازد و هم فایل‌های استاتیک را از طریق Assets سرو می‌کند. پایگاه داده D1 است.

> این مراحل باید روی حساب کلادفلر خودتان انجام شود؛ در مخزن هیچ رمز یا شناسه‌ای ذخیره نشده است.

---

## پیش‌نیازها

- حساب Cloudflare (پلن رایگان کافی است)
- Node.js 22+
- دسترسی به دامنه `aminjabbary.ir` در Cloudflare (برای اتصال دامنه سفارشی)
- ورود wrangler: `npx wrangler login` (مرورگر باز می‌شود)

---

## گام ۱ — ساخت پایگاه داده D1

```bash
npx wrangler d1 create amin-site-db
```

خروجی شامل `database_id` است، مثلاً:

```toml
[[d1_databases]]
binding = "DB"
database_name = "amin-site-db"
database_id = "1a2b3c4d-...."
```

فایل `wrangler.jsonc` را باز کنید و در بخش `d1_databases` مقدار `database_id` را جایگزین `00000000-0000-0000-0000-000000000000` کنید.

> **راه سریع‌تر:** پس از `npx wrangler login` کافی است `npm run setup:d1` را اجرا کنید؛ این اسکریپت پایگاه داده `amin-site-db` را می‌سازد (یا پیدا می‌کند) و `database_id` را خودکار در `wrangler.jsonc` می‌نویسد.

## گام ۲ — اعمال مهاجرت‌ها (ساخت جدول‌ها + محتوای اولیه)

```bash
npx wrangler d1 migrations apply amin-site-db --remote
```

سه مهاجرت اجرا می‌شود (نسخه ۳):
- `0001_schema.sql`: جدول‌های settings، projects، articles، services، orders، leads، messages، members، sales، events، sessions، rate_limits، login_locks
- `0002_seed_content.sql`: تنظیمات واقعی سایت، ۶ خدمت، ۶ نمونه‌کار و ۲ مقاله اولیه (قابل ویرایش از پنل)
- `0003_brand_and_blocks.sql`: هویت برند، ستون بلوک‌های محتوا، جدول‌های محصولات و صفحات سفارشی، بذر ۲ محصول و ۲ صفحه (نسخه ۳)

## گام ۳ — ساخت خروجی و ثبت رمز مدیر

```bash
npm run build
npm run hash-password -- "رمز-قوی-مدیر"
```

خروجی دستور دوم چیزی شبیه `pbkdf2$100000$...` است. آن را به‌صورت Secret ثبت کنید:

```bash
npx wrangler secret put ADMIN_PASSWORD_HASH
# مقدار pbkdf2$... را paste کنید
```

اختیاری: نام کاربری و نام نمایشی در `wrangler.jsonc` بخش `vars` هستند (`ADMIN_USERNAME` و `ADMIN_DISPLAY`). برای تغییر نام کاربری همان‌جا ویرایش کنید یا Secret جدا ثبت کنید.

## گام ۴ — انتشار

```bash
npx wrangler deploy
```

خروجی آدرسی شبیه `https://siteaminjabbary-ir.<subdomain>.workers.dev` می‌دهد. همان لحظه قابل تست است:

- `/` سایت
- `/login` ورود مدیر
- `/admin` مدیریت محتوا
- `/crm` سرنخ‌ها و فروش

## گام ۵ — اتصال دامنه سفارشی

1. در Cloudflare Dashboard → Workers & Pages → پروژه `siteaminjabbary-ir` → Settings → Domains & Routes → Add → Custom domain
2. `aminjabbary.ir` (و در صورت نیاز `www.aminjabbary.ir`) را وارد کنید. رکورد DNS به‌صورت خودکار ساخته می‌شود (اگر دامنه در همان حساب Cloudflare باشد).
3. گواهی SSL به‌صورت خودکار صادر می‌شود. چون Worker روی HTTPS اجرا می‌شود، کوکی نشست با پرچم `Secure` ارسال می‌شود و HSTS هم فعال است.

> اگر دامنه در Cloudflare نیست، ابتدا Nameserverها را به Cloudflare منتقل کنید یا از روش Custom Domain با تأیید مالکیت استفاده کنید.

## گام ۶ — بررسی نهایی پس از انتشار

```bash
curl -I https://aminjabbary.ir/                       # باید CSP و X-Frame-Options را نشان دهد
curl https://aminjabbary.ir/api/health                # {"ok":true,"mode":"worker",...}
curl https://aminjabbary.ir/sitemap.xml | head        # آدرس‌های سایت
curl https://aminjabbary.ir/robots.txt                # Disallow: /admin, /crm, /api/
```

سپس در مرورگر:
1. `/login` → ورود با رمز مدیر
2. `/admin` → ویرایش یک نمونه‌کار یا مقاله و مشاهده آن در سایت
3. `/crm` → مشاهده سفارش آزمایشی ثبت‌شده از فرم `/order`

---

## روش جایگزین: اتصال مخزن GitHub به Cloudflare (Workers Builds)

اگر می‌خواهید با هر push به مخزن، انتشار خودکار انجام شود:

1. در Cloudflare Dashboard → Workers & Pages → Create → Workers → Import a repository
2. مخزن `ajfirouzjah-hue/SiteAminJabbary.ir` را انتخاب کنید
3. Build command: `npm run build` — Deploy command: `npx wrangler deploy`
4. در بخش Variables & Secrets، مقدار `ADMIN_PASSWORD_HASH` را به‌صورت Secret اضافه کنید
5. اتصال D1 (`DB`) و Assets در `wrangler.jsonc` تعریف شده است؛ فقط `database_id` واقعی باید در فایل باشد. نام Worker در `wrangler.jsonc` برابر `siteaminjabbary-ir` است تا با نام پروژه Workers Builds یکی باشد.
6. اگر بیلد با خطای «D1 binding DB references database 00000000-... not found» متوقف شد، یعنی `database_id` هنوز جایگزین نشده است: روی سیستم خود `npx wrangler login` و سپس `npm run setup:d1` را اجرا کنید، `wrangler.jsonc` به‌روزشده را commit و push کنید.

> توجه: در حالت اتصال Git، هر بار که `wrangler.jsonc` را تغییر دهید باید `database_id` را در مخزن به‌روز کنید (شناسه D1 محرمانه نیست، اما اگر نمی‌خواهید در مخزن باشد از روش دستی `wrangler deploy` استفاده کنید).

---

## رفع اشکال رایج

| خطا | راه‌حل |
|---|---|
| `database_id ... not found` یا خطای D1 (کد 10181) | از نسخه ۳.۰.۱ اسکریپت build در محیط Workers Builds خودکار D1 را می‌سازد/پیدا می‌کند و مهاجرت‌ها را اعمال می‌کند. اگر باز هم خطا دیدید: `npm run setup:d1` را روی سیستم خود اجرا کنید، `wrangler.jsonc` را commit و push کنید، یا D1 را از داشبورد (Storage & Databases → D1 → Create با نام `amin-site-db`) بسازید و شناسه را در `wrangler.jsonc` بگذارید |
| هشدار `Failed to match Worker name` | نام `wrangler.jsonc` باید `siteaminjabbary-ir` باشد (در نسخه ۳ اصلاح شده است) |
| `no such table` | مهاجرت‌ها را روی محیط ریموت اجرا کنید: `npx wrangler d1 migrations apply amin-site-db --remote` |
| ورود با خطای «نام کاربری یا رمز عبور اشتباه» | مقدار `ADMIN_PASSWORD_HASH` را دوباره با `npm run hash-password` بسازید و `npx wrangler secret put ADMIN_PASSWORD_HASH` را تکرار کنید؛ نام کاربری باید با `ADMIN_USERNAME` یکی باشد |
| قفل شدن ورود | ۱۵ دقیقه صبر کنید یا در D1 رکورد `login_locks` را پاک کنید: `npx wrangler d1 execute amin-site-db --remote --command "DELETE FROM login_locks"` |
| خطای `EBUSY` در build روی ویندوز | ابتدا `wrangler dev` را متوقف کنید، سپس `npm run build` |
| صفحات ۴۰۴ بعد از deploy | مطمئن شوید `npm run build` قبل از `wrangler deploy` اجرا شده و پوشه `dist/public` وجود دارد |
| CSP مانع نمایش تصویر خارجی می‌شود | فقط تصاویر `https:` مجاز هستند؛ آدرس تصویر را با `https://` وارد کنید |

---

## پشتیبان‌گیری و بازگردانی

```bash
# خروجی کامل پایگاه داده (SQL)
npx wrangler d1 export amin-site-db --remote --output backup-$(date +%F).sql

# بازگردانی
npx wrangler d1 execute amin-site-db --remote --file backup-2027-01-01.sql
```

خروجی CSV هر جدول (سفارش‌ها، سرنخ‌ها، اعضا، فروش، بازدیدکنندگان) هم از دکمه «خروجی CSV» در پنل CRM در دسترس است.

## هزینه

- Workers (پلن رایگان): ۱۰۰٬۰۰۰ درخواست در روز
- D1 (پلن رایگان): ۵ میلیون خواندن و ۱۰۰٬۰۰۰ نوشتن در روز، ۵ گیگابایت ذخیره‌سازی
- Assets: نامحدود و رایگان

برای یک سایت شخصی این محدودیت‌ها بسیار بیشتر از نیاز است.
