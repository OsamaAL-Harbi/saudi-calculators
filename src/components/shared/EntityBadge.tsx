/**
 * A neutral badge with the body's short name. Official logos are trademarks: add them under
 * public/logos/<domain>.svg only with permission, then set `logo`.
 */
export function EntityBadge({ short, logo }: { short: string; logo?: string }) {
  if (logo) return <img src={logo} alt="" width={40} height={40} loading="lazy" className="size-10 rounded-sm bg-white object-contain p-1" />
  return (
    <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-sm bg-ink px-1 text-center font-num text-[11px] font-bold leading-tight text-bg">
      {short.slice(0, 6)}
    </span>
  )
}
