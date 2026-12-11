# حاسبات سعودية

حاسبات مجانية لمكافأة نهاية الخدمة، والزكاة، والراتب بعد التأمينات، وضريبة القيمة المضافة.

## التشغيل

```bash
npm install
npm run dev        # خادم التطوير
npm run build      # فحص الأنواع ثم بناء نسخة الإنتاج في dist/
npm run typecheck  # TypeScript strict
npm run lint       # ESLint بدون أي تحذير
npm test           # اختبارات الوحدة (Vitest)
npm run preview & npm run e2e -- http://localhost:4173   # فحص المتصفح على مقاس جوال
```

## البنية

```
src/
  features/<calculator>/   logic.ts (الحساب فقط) · *.test.ts · <Name>Page.tsx
  features/registry.ts     قائمة الحاسبات ومساراتها
  components/ui/           حقول وأزرار عامة
  components/layout/       الهيدر والفوتر والتبويبات
  components/shared/       بطاقة النتيجة وإطار الحاسبة
  hooks/                   حفظ المدخلات، النسخ، عنوان الصفحة، جلب القواعد
  lib/                     التنسيق، التواريخ، التحقق (zod)
  services/                rulesService: النسب والحدود المعتمدة
  types/                   أنواع القواعد
  styles/tokens.css        كل الألوان والخطوط والمسافات
```

## قواعد المشروع

- النسب والحدود تُقرأ من `rulesService` فقط، ولا تُكتب داخل الواجهة أو منطق الحساب.
- كل معادلة لها اختبار وحدة.
- `console.log` ممنوع عبر ESLint.

## النشر

ملف `public/_redirects` لـ Cloudflare Pages و`vercel.json` لـ Vercel، عشان تفتح الروابط المباشرة مثل `/zakat`.
