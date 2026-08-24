// Central query-key factory. Every hook builds keys through here so
// invalidation never breaks on a typo'd or hand-rolled key.
export const queryKeys = {
  list: (collection: string, opts?: Record<string, unknown>) => [collection, 'list', opts ?? {}] as const,
  one: (collection: string, id: string) => [collection, 'one', id] as const,
  first: (collection: string, filter: string) => [collection, 'first', filter] as const,
};
