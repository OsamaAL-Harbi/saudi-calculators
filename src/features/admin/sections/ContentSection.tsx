import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { CALCULATORS } from '@/features/registry'
import { translate } from '@/lib/i18n'
import { queryKeys } from '@/services/queryKeys'
import {
  deleteRule,
  fetchAdminRules,
  fetchCalculators,
  RuleEditSchema,
  setRulePublished,
  updateCalculator,
  updateRule,
  type AdminRule,
  type RuleEdit,
} from '../adminService'
import { Card, ConfirmButton, ErrorText, Field, Loading, Table, TextArea, Toggle } from '../ui'
import { td, when } from '../format'

export function ContentSection() {
  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">إدارة المحتوى</h1>
      <CalculatorsCard />
      <RulesCard />
    </>
  )
}

function CalculatorsCard() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: queryKeys.admin.calculators, queryFn: fetchCalculators })
  const m = useMutation({
    mutationFn: (v: { slug: string; patch: Parameters<typeof updateCalculator>[1] }) => updateCalculator(v.slug, v.patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.calculators })
      void qc.invalidateQueries({ queryKey: queryKeys.siteConfig })
    },
  })
  return (
    <Card title="الحاسبات (إخفاء، تثبيت، ترتيب)">
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorText error={q.error} />
      ) : (
        <Table head={['الحاسبة', 'مخفية', 'مثبتة', 'الترتيب']}>
          {q.data.map((c) => {
            const meta = CALCULATORS.find((x) => x.slug === c.slug)
            return (
              <tr key={c.slug}>
                <td className={td}>{meta ? translate('ar', meta.label) : c.slug}</td>
                <td className={td}>
                  <Toggle label="مخفية" checked={c.is_hidden} onChange={(v) => m.mutate({ slug: c.slug, patch: { is_hidden: v } })} />
                </td>
                <td className={td}>
                  <Toggle label="مثبتة" checked={c.is_pinned} onChange={(v) => m.mutate({ slug: c.slug, patch: { is_pinned: v } })} />
                </td>
                <td className={td}>
                  <input
                    type="number"
                    aria-label={`ترتيب ${c.slug}`}
                    defaultValue={c.sort_order}
                    min={-1000}
                    max={1000}
                    className="w-20 rounded-sm border-2 border-line bg-bg p-2"
                    onBlur={(e) => {
                      const n = Number(e.target.value)
                      if (Number.isInteger(n) && n !== c.sort_order) m.mutate({ slug: c.slug, patch: { sort_order: n } })
                    }}
                  />
                </td>
              </tr>
            )
          })}
        </Table>
      )}
      <ErrorText error={m.error} />
    </Card>
  )
}

function RulesCard() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: queryKeys.admin.rules, queryFn: fetchAdminRules })
  const [editing, setEditing] = useState<string | null>(null)
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.admin.rules })
    void qc.invalidateQueries({ queryKey: queryKeys.rules })
  }
  const toggle = useMutation({ mutationFn: (v: { id: string; on: boolean }) => setRulePublished(v.id, v.on), onSuccess: invalidate })
  const del = useMutation({ mutationFn: deleteRule, onSuccess: invalidate })

  return (
    <Card title="القواعد الرسمية">
      <p className="m-0 mb-3 text-[14px] text-soft">
        أي تعديل يُقبل فقط إذا كان رابط المصدر على نطاق رسمي في القائمة البيضاء وعلى نطاق الجهة نفسها؛ الخادم يرفض غير ذلك ويعيد حساب البصمة.
      </p>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorText error={q.error} />
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0">
          {q.data.map((r) => (
            <li key={r.id} className="rounded-sm border-2 border-line p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 font-bold">{r.label_ar}</p>
                  <p className="m-0 font-num text-[13px] text-soft" dir="ltr">
                    {r.key} = {JSON.stringify(r.value)}
                  </p>
                  <p className="m-0 text-[13px] text-soft">
                    {r.source_name} · نشر {r.published_at} · تحقق {when(r.verified_at)}
                  </p>
                  {r.verification_note && <p className="m-0 text-[13px]">ملاحظة: {r.verification_note}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Toggle label="منشورة" checked={r.is_published} onChange={(on) => toggle.mutate({ id: r.id, on })} />
                  <Button variant="ghost" onClick={() => setEditing(editing === r.id ? null : r.id)} aria-expanded={editing === r.id}>
                    تعديل
                  </Button>
                  <ConfirmButton label="حذف" confirm="حذف القاعدة نهائياً؟ الحاسبة ستتوقف إن كانت القاعدة مطلوبة." onConfirm={() => del.mutate(r.id)} />
                </div>
              </div>
              {editing === r.id && <RuleEditor rule={r} onDone={() => setEditing(null)} />}
            </li>
          ))}
        </ul>
      )}
      <ErrorText error={toggle.error ?? del.error} />
    </Card>
  )
}

function RuleEditor({ rule, onDone }: { rule: AdminRule; onDone: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<RuleEdit>({
    valueJson: JSON.stringify(rule.value, null, 2),
    source_url: rule.source_url,
    published_at: rule.published_at,
    label_ar: rule.label_ar,
    label_en: rule.label_en,
    section_ar: rule.section_ar,
    section_en: rule.section_en,
    verification_note: rule.verification_note ?? '',
    is_published: rule.is_published,
  })
  const m = useMutation({
    mutationFn: () => updateRule(rule, RuleEditSchema.parse(form)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.rules })
      void qc.invalidateQueries({ queryKey: queryKeys.rules })
      onDone()
    },
  })
  const set = <K extends keyof RuleEdit>(k: K, v: RuleEdit[K]) => setForm((f) => ({ ...f, [k]: v }))
  const id = (s: string) => `re-${rule.id}-${s}`
  return (
    <form
      className="mt-3 grid grid-cols-1 gap-x-3 border-t border-line pt-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        m.mutate()
      }}
    >
      <div className="sm:col-span-2">
        <TextArea id={id('v')} label="القيمة (JSON)" dir="ltr" value={form.valueJson} onChange={(e) => set('valueJson', e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <Field id={id('u')} label="رابط المصدر الرسمي (https على gov.sa)" dir="ltr" value={form.source_url} onChange={(e) => set('source_url', e.target.value)} />
      </div>
      <Field id={id('p')} label="تاريخ النشر أو السريان" type="date" value={form.published_at} onChange={(e) => set('published_at', e.target.value)} />
      <Field id={id('n')} label="ملاحظة التحقق" value={form.verification_note} maxLength={1000} onChange={(e) => set('verification_note', e.target.value)} />
      <Field id={id('la')} label="الاسم بالعربي" value={form.label_ar} onChange={(e) => set('label_ar', e.target.value)} />
      <Field id={id('le')} label="الاسم بالإنجليزي" dir="ltr" value={form.label_en} onChange={(e) => set('label_en', e.target.value)} />
      <Field id={id('sa')} label="المادة / القسم بالعربي" value={form.section_ar} onChange={(e) => set('section_ar', e.target.value)} />
      <Field id={id('se')} label="المادة / القسم بالإنجليزي" dir="ltr" value={form.section_en} onChange={(e) => set('section_en', e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" disabled={m.isPending}>
          حفظ
        </Button>
        <Button variant="ghost" onClick={onDone}>
          إلغاء
        </Button>
      </div>
      <div className="sm:col-span-2">
        <ErrorText error={m.error} />
      </div>
    </form>
  )
}
