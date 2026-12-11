export const queryKeys = {
  rules: ['rules'] as const,
  siteConfig: ['site-config'] as const,
  ruleSearch: (params: object) => ['rule-search', params] as const,
  admin: {
    session: ['admin', 'session'] as const,
    overview: ['admin', 'overview'] as const,
    rules: ['admin', 'rules'] as const,
    calculators: ['admin', 'calculators'] as const,
    sources: ['admin', 'sources'] as const,
    domains: ['admin', 'domains'] as const,
    runs: ['admin', 'runs'] as const,
    checks: ['admin', 'checks'] as const,
    users: ['admin', 'users'] as const,
    audit: (params: object) => ['admin', 'audit', params] as const,
    settings: ['admin', 'settings'] as const,
    alerts: ['admin', 'alerts'] as const,
  },
}
