import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/services/queryKeys'
import { Button } from '@/components/ui/Button'
import { fetchUsers, grantAdmin, revokeAdmin } from '../adminService'
import { Card, ConfirmButton, ErrorText, Loading, Table } from '../ui'
import { td, when } from '../format'

export function UsersSection() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: queryKeys.admin.users, queryFn: fetchUsers })
  const inv = () => void qc.invalidateQueries({ queryKey: queryKeys.admin.users })
  const grant = useMutation({ mutationFn: grantAdmin, onSuccess: inv })
  const revoke = useMutation({ mutationFn: revokeAdmin, onSuccess: inv })
  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">المستخدمون والأدوار</h1>
      <Card>
        <p className="m-0 mb-3 text-[14px] text-soft">
          التسجيل العام مغلق. لإضافة مستخدم: ادعه من لوحة Supabase (Authentication ← Users ← Invite)، ثم امنحه دور المشرف هنا. المشرف لا يدخل اللوحة إلا بعد تفعيل المصادقة الثنائية،
          ولا يمكن إزالة آخر مشرف.
        </p>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <ErrorText error={q.error} />
        ) : (
          <Table head={['البريد', 'أُنشئ', 'آخر دخول', 'MFA', 'الدور', '']}>
            {q.data.map((u) => (
              <tr key={u.id}>
                <td className={td} dir="ltr">
                  {u.email ?? u.id}
                </td>
                <td className={td}>{when(u.created_at)}</td>
                <td className={td}>{when(u.last_sign_in_at)}</td>
                <td className={td}>{u.mfa_enabled ? 'مفعّلة' : 'غير مفعّلة'}</td>
                <td className={td}>{u.is_admin ? 'مشرف' : 'مستخدم'}</td>
                <td className={td}>
                  {u.is_admin ? (
                    <ConfirmButton label="سحب الدور" confirm="سحب دور المشرف؟" onConfirm={() => revoke.mutate(u.id)} />
                  ) : (
                    <Button variant="ghost" onClick={() => grant.mutate(u.id)}>
                      منح دور مشرف
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <ErrorText error={grant.error ?? revoke.error} />
      </Card>
    </>
  )
}
