import { useQuery } from '@tanstack/react-query'
import { fetchRules } from '@/services/rulesService'
import { queryKeys } from '@/services/queryKeys'

export function useRules() {
  return useQuery({ queryKey: queryKeys.rules, queryFn: fetchRules, staleTime: 10 * 60_000 })
}
