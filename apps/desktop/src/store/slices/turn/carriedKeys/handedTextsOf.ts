import type { AutoDelegation } from '@goodboy/db';
import { delegationContinueOf } from '../../../../features/auto/delegationContinueOf';
import { queuedMessagesOf } from '../../../runtime/auto/talk/queuedMessagesOf';
import type { CompanyText } from './companyTextsOf';

export type HandedBy = Pick<
  AutoDelegation,
  'request' | 'retryOf' | 'spawnedByRunId' | 'firstAttemptId'
>;

type Params = {
  readonly delegations: ReadonlyArray<HandedBy>;
  readonly texts: ReadonlyArray<CompanyText>;
  readonly company: string;
};

const WRITTEN_FIELDS = ['title', 'task', 'doneWhen', 'expected', 'facts', 'decisions'] as const;

export const handedTextsOf = ({ delegations, texts, company }: Params): ReadonlyArray<string> => {
  const own = texts.filter((text) => text.company === company);
  const runs = new Set(own.map((text) => text.runId));
  const deliveries = new Set(own.map((text) => text.deliveryId));
  return delegations.flatMap((delegation) => {
    const { request, retryOf, spawnedByRunId, firstAttemptId } = delegation;
    const isWrittenHere = spawnedByRunId !== null && runs.has(spawnedByRunId);
    const given = delegationContinueOf({ delegation });
    const isGivenHere = given?.from === 'user' ? deliveries.has(firstAttemptId) : isWrittenHere;
    return [
      ...(isWrittenHere && retryOf === null
        ? WRITTEN_FIELDS.flatMap((field) => request[field] ?? [])
        : []),
      ...(given !== null && isGivenHere ? [given.text] : []),
      ...queuedMessagesOf({ delegation }).flatMap(({ runId, text }) =>
        runs.has(runId) ? [text] : [],
      ),
    ].filter((text) => typeof text === 'string');
  });
};
