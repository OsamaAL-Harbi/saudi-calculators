import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { queryKeys } from '@/services/queryKeys'
import { DEFAULT_SITE_CONFIG } from '@/services/siteConfigService'
import { fetchSettings, saveSetting, SETTING_SCHEMAS, type SettingKey } from '../adminService'
import { Card, ErrorText, Field, Loading, TextArea, Toggle } from '../ui'

type Values = {
  maintenance: { enabled: boolean }
  announcement: { enabled: boolean; text_ar: string; text_en: string }
  ads: { enabled: boolean; client: string; slot: string }
  texts: { hero_ar?: string | undefined; hero_en?: string | undefined }
}
const DEFAULTS: Values = {
  maintenance: DEFAULT_SITE_CONFIG.maintenance,
  announcement: DEFAULT_SITE_CONFIG.announcement,
  ads: DEFAULT_SITE_CONFIG.ads,
  texts: DEFAULT_SITE_CONFIG.texts,
}

export function SettingsSection() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: queryKeys.admin.settings, queryFn: fetchSettings })
  const [v, setV] = useState<Values>(DEFAULTS)
  useEffect(() => {
    if (!q.data) return
    const next = { ...DEFAULTS }
    for (const row of q.data) {
      const key = row.key as SettingKey
      if (key in SETTING_SCHEMAS) {
        const parsed = SETTING_SCHEMAS[key].safeParse(row.value)
        if (parsed.success) Object.assign(next, { [key]: parsed.data })
      }
    }
    setV(next)
  }, [q.data])
  const m = useMutation({
    mutationFn: (key: SettingKey) => saveSetting(key, v[key]),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.settings })
      void qc.invalidateQueries({ queryKey: queryKeys.siteConfig })
    },
  })
  const save = (key: SettingKey) => (
    <Button className="mt-3" onClick={() => m.mutate(key)} disabled={m.isPending}>
      حفظ
    </Button>
  )

  if (q.isPending) return <Loading />
  if (q.isError) return <ErrorText error={q.error} />
  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">الإعدادات</h1>
      {m.isSuccess && (
        <p role="status" className="m-0 mb-3">
          تم الحفظ.
        </p>
      )}
      <ErrorText error={m.error} />
      <Card title="وضع الصيانة">
        <p className="m-0 text-[14px] text-soft">يخفي الحاسبات عن الزوار ويعرض رسالة صيانة. اللوحة تبقى متاحة.</p>
        <Toggle label="تفعيل وضع الصيانة" checked={v.maintenance.enabled} onChange={(enabled) => setV({ ...v, maintenance: { enabled } })} />
        {save('maintenance')}
      </Card>
      <Card title="شريط الإعلان العام">
        <Toggle label="إظهار الشريط" checked={v.announcement.enabled} onChange={(enabled) => setV({ ...v, announcement: { ...v.announcement, enabled } })} />
        <TextArea id="st-ann-ar" label="النص بالعربي (يُسمح بروابط https وتنسيق بسيط؛ يُنقّى قبل العرض)" maxLength={500} value={v.announcement.text_ar} onChange={(e) => setV({ ...v, announcement: { ...v.announcement, text_ar: e.target.value } })} />
        <TextArea id="st-ann-en" label="النص بالإنجليزي" dir="ltr" maxLength={500} value={v.announcement.text_en} onChange={(e) => setV({ ...v, announcement: { ...v.announcement, text_en: e.target.value } })} />
        {save('announcement')}
      </Card>
      <Card title="الإعلانات (Google AdSense)">
        <Toggle label="إظهار الإعلانات" checked={v.ads.enabled} onChange={(enabled) => setV({ ...v, ads: { ...v.ads, enabled } })} />
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          <Field id="st-ad-c" label="معرّف الناشر (ca-pub-…)" dir="ltr" value={v.ads.client} onChange={(e) => setV({ ...v, ads: { ...v.ads, client: e.target.value.trim() } })} />
          <Field id="st-ad-s" label="رقم الوحدة الإعلانية" dir="ltr" inputMode="numeric" value={v.ads.slot} onChange={(e) => setV({ ...v, ads: { ...v.ads, slot: e.target.value.trim() } })} />
        </div>
        {save('ads')}
      </Card>
      <Card title="النصوص العامة">
        <Field id="st-hero-ar" label="النص التعريفي في الرئيسية (عربي)" maxLength={300} value={v.texts.hero_ar ?? ''} onChange={(e) => setV({ ...v, texts: { ...v.texts, hero_ar: e.target.value } })} />
        <Field id="st-hero-en" label="النص التعريفي في الرئيسية (إنجليزي)" dir="ltr" maxLength={300} value={v.texts.hero_en ?? ''} onChange={(e) => setV({ ...v, texts: { ...v.texts, hero_en: e.target.value } })} />
        {save('texts')}
      </Card>
    </>
  )
}
