# حاسبات سعودية

حاسبات مجانية لمكافأة نهاية الخدمة، والزكاة، والراتب بعد التأمينات، وضريبة القيمة المضافة.

## التشغيل

```bash
npm install
cp .env.example .env.local   # اختياري: بدونه يعمل الموقع على النسخة المضمّنة من القواعد
npm run dev
npm run build                # فحص الأنواع ← البناء ← توليد رؤوس الصفحات و sitemap و robots
npm run typecheck && npm run lint && npm test
node e2e/serve.mjs 4173 & node e2e/smoke.mjs http://localhost:4173   # فحص المتصفح بجوال وبرؤوس CSP
PGHOST=... PGPORT=... PGUSER=postgres scripts/test-db.sh              # RLS + Supabase linter
```

الإعداد الكامل للإنتاج (Supabase، والأسرار، والمشرف، والمصادقة الثنائية، والاستضافة): **[docs/SETUP.md](docs/SETUP.md)**.

## البنية

```
data/official-rules.json      القواعد الرسمية ومصادرها (مصدر واحد للحقيقة)
src/
  features/<calculator>/      logic.ts (الحساب فقط) · *.test.ts · <Name>Page.tsx
  features/home|rules|saved|about/
  features/admin/             لوحة التحكم (ملف منفصل، يُحمّل فقط على المسار السري)
  features/registry.ts        قائمة الحاسبات ومساراتها
  components/ui|layout|shared/
  hooks/                      القواعد، الإعدادات، الحفظ، الثيم، SEO
  lib/                        i18n (ar/en)، التحقق (zod)، التنسيق، التنقية (DOMPurify)
  services/                   rulesService، ruleSearchService، siteConfigService
supabase/
  migrations/                 المخطط + RLS + البذور + الجدولة
  functions/check-sources/    فحص المصادر الدوري (Deno)
  tests/                      اختبارات RLS و Supabase linter
scripts/                      توليد البذور، الأيقونات، ما بعد البناء
docs/                         تقارير المراحل والإعداد
```

## القواعد الذهبية

- كل رقم نظامي يُقرأ من القواعد الرسمية، ومعه رابط gov.sa مباشر. قاعدة البيانات ترفض أي رابط آخر.
- لا تغيير آلي لأي قيمة. الفحص الدوري ينبّه فقط، والمشرف يعدّل بعد قراءة المصدر.
- كل معادلة لها اختبار، وكل جدول عليه RLS، ولا أسرار في الواجهة.
