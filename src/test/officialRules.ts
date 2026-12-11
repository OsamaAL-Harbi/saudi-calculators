import { snapshotRuleSet } from '@/services/rulesService'
import type { Rules } from '@/types/rules'

/** The bundled official rules, with every section required (tests fail loudly if one is missing). */
function required(): { [K in keyof Rules]: NonNullable<Rules[K]> } {
  const r = snapshotRuleSet().rules
  if (!r.endOfService || !r.zakat || !r.gosi || !r.vat) throw new Error('snapshot is missing a rule section')
  return { endOfService: r.endOfService, zakat: r.zakat, gosi: r.gosi, vat: r.vat }
}
export const OFFICIAL = required()
