import { useQuery, useMutation, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import type { RecordModel } from 'pocketbase';
import type { ListOptions } from '@/data/repositories/base';
import { makeRepo } from '@/data/repositories/base';
import { queryKeys } from '@/data/queryKeys';

/**
 * Generic React Query hooks over one `makeRepo` collection. Every
 * collection-specific hook file in this directory calls this once and
 * re-exports (or wraps) the result — this is what keeps 20+ collections
 * from needing 20+ copies of the same useQuery/useMutation boilerplate.
 */
export function makeHooks<T extends RecordModel>(repo: ReturnType<typeof makeRepo<T>>) {
  const useList = (opts: ListOptions = {}, queryOpts: Partial<UseQueryOptions<T[]>> = {}) =>
    useQuery({
      queryKey: queryKeys.list(repo.collection, opts as Record<string, unknown>),
      queryFn: () => repo.list(opts),
      ...queryOpts,
    });

  const useOne = (id: string | undefined | null, opts: Pick<ListOptions, 'expand'> = {}) =>
    useQuery({
      queryKey: queryKeys.one(repo.collection, id ?? ''),
      queryFn: () => repo.getOne(id as string, opts),
      enabled: !!id,
    });

  const useFirst = (filter: string | null, opts: ListOptions = {}) =>
    useQuery({
      queryKey: queryKeys.first(repo.collection, filter ?? ''),
      queryFn: () => repo.getFirst(filter as string, opts),
      enabled: !!filter,
    });

  const useCreate = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (data: Partial<T>) => repo.create(data),
      onSuccess: () => qc.invalidateQueries({ queryKey: [repo.collection] }),
    });
  };

  const useUpdate = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<T> }) => repo.update(id, patch),
      onSuccess: () => qc.invalidateQueries({ queryKey: [repo.collection] }),
    });
  };

  const useRemove = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => repo.remove(id),
      onSuccess: () => qc.invalidateQueries({ queryKey: [repo.collection] }),
    });
  };

  return { useList, useOne, useFirst, useCreate, useUpdate, useRemove };
}
