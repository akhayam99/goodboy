import type { MessageAttachment } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { ownWordsOf } from '../ownWordsOf';
import type { AutoRefusalCode } from './refusals';
import type { AutoDelegationRole } from './roles';
import type { AutoSubstepRole } from './substep';

export type UserFacts = Readonly<{
  focusArtifactId: string | null;
  attachedArtifacts: ReadonlyArray<Readonly<{ id: string; revision: number }>>;
  explicitChange: Readonly<{
    artifactId: string;
    baseRevision: number;
    commentIds: ReadonlyArray<string>;
  }> | null;
  waitingPlan?: Readonly<{ artifactId: string; revision: number }> | null;
  lastResultArtifactIds: ReadonlyArray<string>;
  isAmbiguous: boolean;
}>;

export type ResultsPayload = Readonly<{
  kind: 'results';
  batchId: string;
  results: ReadonlyArray<unknown>;
  returnOf?: string;
  isRepeat?: boolean;
  isOverWindow?: boolean;
}>;

export type QuestionPayload = Readonly<{
  kind: 'question';
  delegationId: string;
  attemptId: string;
  questionId: string;
  role: AutoDelegationRole;
  childAgentId: string;
  text: string;
  suggestedAnswers: ReadonlyArray<string>;
  recommendedAnswer: string | null;
  needs?: AutoSubstepRole;
}>;

export const USER_ORIGINS = ['operator', 'permission', 'continue', 'answers', 'system'] as const;

export type UserOrigin = (typeof USER_ORIGINS)[number];

export type UserPayload = Readonly<{
  kind: 'user';
  text: string;
  facts: UserFacts;
  images?: ReadonlyArray<MessageAttachment>;
  permissionOnceAllows?: ReadonlyArray<string>;
  origin?: UserOrigin;
  userText?: string;
  ownText?: string;
  isMergedWaived?: boolean;
  endedAs?: 'merged' | 'closed';
  endedNumbers?: ReadonlyArray<number>;
}>;

export type MountNote = Readonly<{
  project: string;
  branch: string | null;
  reason: string;
  state: 'ask' | 'done';
}>;

export type RefusalChildRecord = Readonly<{
  slot: number;
  code: AutoRefusalCode;
  message?: string;
}>;

export type RefusalPayload = Readonly<{
  kind: 'refusal';
  runId: string;
  action: string;
  code: string;
  text: string;
  roles?: ReadonlyArray<string>;
  mount?: MountNote;
  isAcknowledged?: boolean;
  isPartial?: boolean;
  children?: ReadonlyArray<RefusalChildRecord>;
}>;

type MountNoteParams = {
  readonly value: unknown;
};

export const mountNoteOf = ({ value }: MountNoteParams): MountNote | null => {
  if (!isRecord(value)) {
    return null;
  }
  const { project, branch, reason, state } = value;
  if (
    typeof project !== 'string' ||
    typeof reason !== 'string' ||
    (state !== 'ask' && state !== 'done') ||
    (branch !== null && typeof branch !== 'string')
  ) {
    return null;
  }
  return { project, branch, reason, state };
};

export type StoredDelivery = Readonly<{
  text: string;
  rowIds: ReadonlyArray<string>;
  turn?: number;
  at?: number;
}>;

export const EMPTY_USER_FACTS: UserFacts = {
  focusArtifactId: null,
  attachedArtifacts: [],
  explicitChange: null,
  waitingPlan: null,
  lastResultArtifactIds: [],
  isAmbiguous: false,
};

type ValueParams = {
  readonly value: unknown;
};

export const isResultsPayload = (value: unknown): value is ResultsPayload =>
  isRecord(value) &&
  value['kind'] === 'results' &&
  typeof value['batchId'] === 'string' &&
  Array.isArray(value['results']);

export const isQuestionPayload = (value: unknown): value is QuestionPayload =>
  isRecord(value) &&
  value['kind'] === 'question' &&
  typeof value['delegationId'] === 'string' &&
  typeof value['attemptId'] === 'string' &&
  typeof value['questionId'] === 'string' &&
  typeof value['text'] === 'string';

export const isUserPayload = (value: unknown): value is UserPayload =>
  isRecord(value) &&
  value['kind'] === 'user' &&
  typeof value['text'] === 'string' &&
  isRecord(value['facts']);

export const isUserOrigin = ({ value }: ValueParams): boolean =>
  USER_ORIGINS.some((origin) => origin === value);

export type StoredUserOrigin = UserOrigin | 'unknown' | null;

export const storedUserOriginOf = ({ value }: ValueParams): StoredUserOrigin => {
  if (!isRecord(value) || value['origin'] === undefined) {
    return null;
  }
  const origin = value['origin'];
  return USER_ORIGINS.find((candidate) => candidate === origin) ?? 'unknown';
};

export const storedUserTextOf = ({ value }: ValueParams): string | null => {
  if (!isRecord(value)) {
    return null;
  }
  const userText = value['userText'];
  return typeof userText === 'string' ? userText : null;
};

export const markedOwnTextOf = ({ value }: ValueParams): string | null => {
  if (!isRecord(value)) {
    return null;
  }
  const ownText = value['ownText'];
  return typeof ownText === 'string' ? ownText : null;
};

export const storedOwnTextOf = ({ value }: ValueParams): string => {
  const marked = markedOwnTextOf({ value });
  if (marked !== null) {
    return marked;
  }
  const said = storedUserTextOf({ value }) ?? (isUserPayload(value) ? value.text : '');
  return ownWordsOf({ text: said });
};

export const isRefusalPayload = (value: unknown): value is RefusalPayload =>
  isRecord(value) &&
  value['kind'] === 'refusal' &&
  typeof value['runId'] === 'string' &&
  typeof value['text'] === 'string';

export const storedDeliveryOf = ({ value }: ValueParams): StoredDelivery | null => {
  if (!isRecord(value)) {
    return null;
  }
  const delivery = value['delivery'];
  if (!isRecord(delivery)) {
    return null;
  }
  const text = delivery['text'];
  const rowIds = delivery['rowIds'];
  const turn = delivery['turn'];
  const at = delivery['at'];
  if (typeof text !== 'string' || !Array.isArray(rowIds)) {
    return null;
  }
  return {
    text,
    rowIds: rowIds.filter((id: unknown): id is string => typeof id === 'string'),
    ...(typeof turn === 'number' && Number.isInteger(turn) && turn > 0 && { turn }),
    ...(typeof at === 'number' && Number.isFinite(at) && { at }),
  };
};
