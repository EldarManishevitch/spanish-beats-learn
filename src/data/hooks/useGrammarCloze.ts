import { useQuery } from '@tanstack/react-query';
import { grammarClozeRepo } from '@/data/repositories';
import type { CefrLevel } from '@/data/types';

export function useGrammarClozeForLevel(cefrLevel: CefrLevel | undefined, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['grammar_cloze', 'byLevel', cefrLevel],
    queryFn: () => grammarClozeRepo.byLevel(cefrLevel as string),
    enabled: !!cefrLevel && (options.enabled ?? true),
  });
}
