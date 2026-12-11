import { useQuery } from '@tanstack/react-query'
import { DEFAULT_SITE_CONFIG, fetchSiteConfig } from '@/services/siteConfigService'
import { queryKeys } from '@/services/queryKeys'

export function useSiteConfig() {
  const q = useQuery({ queryKey: queryKeys.siteConfig, queryFn: fetchSiteConfig, staleTime: 5 * 60_000 })
  return q.data ?? DEFAULT_SITE_CONFIG
}
