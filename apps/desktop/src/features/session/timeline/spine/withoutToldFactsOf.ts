import type { SessionEventKind } from '@goodboy/types';
import type { SpineFact, SpineRequest } from '../sessionSpineTypes';

type Params = {
  readonly facts: ReadonlyArray<SpineFact>;
  readonly requests: ReadonlyArray<SpineRequest>;
};

type FactParams = {
  readonly fact: SpineFact;
};

const REQUEST_KINDS: ReadonlySet<SessionEventKind> = new Set([
  'pr_created',
  'pr_discovered',
  'pr_ready',
  'pr_approved',
  'pr_merged',
  'pr_closed',
]);

export const withoutToldFactsOf = ({ facts, requests }: Params): ReadonlyArray<SpineFact> => {
  const toldUrls = new Set(
    requests.flatMap(({ work }) => work.results.requests.flatMap(({ url }) => url ?? [])),
  );
  const isTold = ({ fact }: FactParams): boolean => {
    if (fact.entry?.kind !== 'event') {
      return false;
    }
    const { kind, payload } = fact.entry.event;
    return REQUEST_KINDS.has(kind) && payload?.url !== undefined && toldUrls.has(payload.url);
  };
  return facts.filter((fact) => !isTold({ fact }));
};
