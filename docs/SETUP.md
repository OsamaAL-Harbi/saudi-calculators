# الإعداد والإجراءات اليدوية

هذه الخطوات لا يمكن عملها من داخل الكود، وتحتاج حساباتك أنت. رتّبتها بالتسلسل.

## 1. مشروع Supabase

1. أنشئ مشروعاً في supabase.com (اختر منطقة قريبة، مثل Frankfurt أو Mumbai).
2. ثبّت Supabase CLI ثم من مجلد المشروع:
   ```bash
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase db push                       # يطبّق كل ملفات supabase/migrations بالترتيب
   ```
3. من لوحة Supabase: **Database ← Extensions** تأكد أن `pg_cron` و `pg_net` مفعّلة. إذا فعّلتها بعد `db push`، شغّل محتوى
   `supabase/migrations/20261211000003_schedule.sql` مرة ثانية من **SQL Editor**.
4. من **Authentication ← Providers ← Email**: أطفئ *Allow new users to sign up* (الموقع ليس فيه حسابات عامة).
5. من **Authentication ← Multi-Factor**: فعّل TOTP.

## 2. الأسرار (لا تُكتب في الكود أبداً)

ولّد سراً عشوائياً طويلاً للمهمة المجدولة:
```bash
openssl rand -hex 32
```
ثم:
```bash
supabase secrets set CRON_SECRET=<السر> SITE_ORIGIN=https://your-domain.sa
supabase functions deploy check-sources
```
أو بدون CLI: من **Edge Functions ← Deploy a new function ← Via Editor** باسم `check-sources`، والصق
`supabase/functions-dashboard/check-sources.ts` (يتولّد بـ `node scripts/bundle-function.mjs`)، ثم أطفئ **Verify JWT** في إعدادات الدالة.
وفي **SQL Editor** (نفس السر):
```sql
select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'project_url');
select vault.create_secret('<السر>', 'cron_secret');
```
المهمة تعمل كل 6 ساعات (الدقيقة 17)، وتفحص كل مصدر في طلب مستقل حتى لا يستهلك مصدر بطيء أو ملف كبير وقت الباقين.
الملفات الأكبر من 8 ميغابايت تُعرَّف ببصمة من رؤوسها (الحجم وETag وتاريخ التعديل) بدل تحميلها. للتأكد: **Database ← Cron Jobs**، أو قسم "المهام والأخطاء" في اللوحة.

## 3. حساب المشرف

1. **Authentication ← Users ← Invite user** وأدخل بريدك، ثم افتح الرابط من بريدك واختر كلمة مرور قوية (12 حرفاً على الأقل).
2. في **SQL Editor** امنح نفسك دور المشرف (أول مشرف فقط؛ البقية من اللوحة):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'YOUR@EMAIL';
   ```
3. افتح مسار اللوحة السري (الخطوة 4)، سجّل الدخول، وامسح رمز QR بتطبيق مصادقة. **المصادقة الثنائية إلزامية**؛ بدونها لا تفتح اللوحة ولا ترجع قاعدة البيانات أي بيانات إدارية.

## 4. متغيرات البناء

في منصة الاستضافة (Vercel / Netlify / Cloudflare Pages) أضف:

| المتغير | القيمة | ملاحظة |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://<PROJECT_REF>.supabase.co` | عام |
| `VITE_SUPABASE_ANON_KEY` | من **Settings ← API** (anon public) | عام بطبيعته، RLS يحمي البيانات |
| `VITE_SITE_URL` | `https://your-domain.sa` | للروابط الأساسية و sitemap |
| `ADMIN_PATH` | `ctrl-` + 12–40 حرفاً صغيراً/رقماً | اختياري. **سري**: لا تضعه في المستودع. المرجع هو بصمته في `admin-path.sha256` (البصمة علنية أصلاً في ملفات الموقع). لتغيير المسار: `printf %s ctrl-... \| sha256sum` وضع الناتج في الملف |

ولّد مساراً عشوائياً:
```bash
echo "ctrl-$(openssl rand -hex 12)"
```
**لا تضع أبداً** مفتاح `service_role` في أي متغير يبدأ بـ `VITE_`.

أمر البناء: `npm run build`، مجلد الإخراج: `dist`. ملف `vercel.json` و `public/_headers` فيهما رؤوس الأمان (CSP و X-Frame-Options و Referrer-Policy و HSTS).

## 5. التحقق من المصادر الرسمية (مهم قبل الإطلاق)

بيئة التطوير لم تستطع فتح مواقع gov.sa مباشرة، فالروابط أُخذت من نتائج البحث. افتح كل رابط بنفسك وتأكد من الرقم:

| القاعدة | القيمة | المصدر | ما يلزم |
|---|---|---|---|
| مكافأة نهاية الخدمة (المادتان 84 و 85) | نصف شهر لأول 5 سنوات، شهر بعدها؛ الاستقالة ⅓ / ⅔ / كاملة | hrsd.gov.sa (نظام العمل) | قارن بنص المادتين |
| نصاب الذهب | 85 غرام | دليل زكاة الأفراد (zatca.gov.sa) | ورد في الدليل حسب البحث |
| نصاب الفضة | 595 غرام | نفس الدليل | **غير مؤكد**: إن لم يرد، ألغِ نشر القاعدة من اللوحة فيختفي حقل الفضة |
| نسبة الزكاة الهجرية | 2.5% | نفس الدليل | ورد حسب البحث |
| نسبة الزكاة للسنة الميلادية | 2.5775% | نفس الدليل | **غير مؤكد**: إن لم يرد، ألغِ نشرها فيختفي خيار الميلادية |
| سقف الأجر للتأمينات | 45,000 | دليل الاشتراكات (gosi.gov.sa) | تحقق |
| المعاشات (المشتركون القدامى) | 9% | نفس الملف | تحقق |
| جدول المعاشات للمشتركين الجدد | 9 ← 9.5 ← 10 ← 10.5 ← 11 (كل يوليو) | نفس الملف | تحقق من التواريخ |
| ساند | 0.75% | نفس الملف | مصدر ثانوي ذكر 1% |
| الأخطار المهنية (على صاحب العمل) | 2% | نفس الملف | صفحة قديمة ذكرت 1.5% |
| ضريبة القيمة المضافة | 15% من 1 يوليو 2020 | zatca.gov.sa | مؤكدة |

لتعديل أي رقم: اللوحة ← المحتوى ← تعديل. الخادم يرفض أي رابط ليس https على نطاق في القائمة البيضاء وعلى نطاق الجهة نفسها،
ويعيد حساب البصمة ويصفّر تاريخ التحقق. بعد التعديل اضغط "افحص الآن" في قسم المصادر.

ولتحديث النسخة المضمّنة في الموقع (تُستخدم إذا انقطعت قاعدة البيانات): عدّل `data/official-rules.json` ثم:
```bash
node scripts/gen-seed.mjs    # يعيد توليد supabase/migrations/20261211000002_seed.sql
```

## 6. الشعارات الرسمية

الموقع يعرض اختصاراً نصياً للجهة (مثل ZATCA) وليس شعارها، لأن استخدام شعارات الجهات الحكومية يحتاج إذناً.
إذا حصلت على إذن مكتوب، ضع الشعار في `public/logos/` وعدّل `src/components/shared/EntityBadge.tsx`.

## 7. الإعلانات (اختياري)

بعد قبولك في Google AdSense: اللوحة ← الإعدادات ← الإعلانات، أدخل `ca-pub-…` ورقم الوحدة وفعّلها. سياسة CSP تسمح بنطاقات AdSense فقط.

## 8. فحوصات قبل كل نشر

```bash
npm ci
npm run typecheck && npm run lint && npm test
npm run build
# اختبار قاعدة البيانات (يحتاج Postgres محلي):
PGHOST=... PGPORT=... PGUSER=postgres scripts/test-db.sh
# فحص المتصفح:
node e2e/serve.mjs 4173 & node e2e/smoke.mjs http://localhost:4173
```
ومن لوحة Supabase: **Advisors ← Security Advisor** يجب أن يكون بلا تحذيرات.
