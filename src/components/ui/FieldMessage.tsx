export function FieldMessage({ id, error, hint }: { id: string; error?: string | null; hint?: string }) {
  if (error) {
    return (
      <p id={id} role="alert" className="mt-1.5 text-[13px] font-medium text-danger">
        {error}
      </p>
    )
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 text-[13px] text-soft">
        {hint}
      </p>
    )
  }
  return null
}
