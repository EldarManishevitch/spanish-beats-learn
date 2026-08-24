import { pb } from '@/integrations/pocketbase/client';
import type { RecordModel } from 'pocketbase';

export type ListOptions = { sort?: string; filter?: string; expand?: string };

/**
 * Generic CRUD wrapper over one PocketBase collection. This is the ONLY
 * place `pb.collection(name)` is called anywhere in the app — every
 * collection-specific repo in this directory is a thin typed layer on top
 * of `makeRepo`, adding only genuinely specialized queries. Nothing outside
 * src/data/ talks to PocketBase directly (see src/data/README.md).
 */
export function makeRepo<T extends RecordModel>(collection: string) {
  const c = () => pb.collection(collection);
  return {
    collection,
    list: (opts: ListOptions = {}) => c().getFullList<T>({ sort: opts.sort ?? '-created', filter: opts.filter, expand: opts.expand }),
    listPage: (page: number, perPage: number, opts: ListOptions = {}) =>
      c().getList<T>(page, perPage, { sort: opts.sort ?? '-created', filter: opts.filter, expand: opts.expand }),
    getOne: (id: string, opts: Pick<ListOptions, 'expand'> = {}) => c().getOne<T>(id, { expand: opts.expand }),
    getFirst: (filter: string, opts: ListOptions = {}) => c().getFirstListItem<T>(filter, { sort: opts.sort, expand: opts.expand }),
    create: (data: Partial<T>) => c().create<T>(data),
    update: (id: string, patch: Partial<T>) => c().update<T>(id, patch),
    remove: (id: string) => c().delete(id),
    subscribe: (topic: string, cb: (e: { action: string; record: T }) => void) => c().subscribe<T>(topic, cb),
    unsubscribe: (topic?: string) => c().unsubscribe(topic),
  };
}
