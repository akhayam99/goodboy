import { brandId, type AgentId, type OpenQuestionId, type SessionId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { STORAGE_KEYS } from '../../../../shared/lib/storage-keys';
import { storedText } from '../../../../shared/lib/storedText';
import type { HeldAnswer } from './heldAnswer';

export type WrittenAnswer = Readonly<{
  windowLabel: string;
  questionId: OpenQuestionId;
  sessionId: SessionId;
  askerId: AgentId | null;
  questionText: string;
  answer: string;
  heldAtMs: number;
}>;

type WriteParams = {
  readonly entry: HeldAnswer;
  readonly windowLabel: string;
};

type DropParams = {
  readonly questionId: OpenQuestionId;
};

type ValueParams = {
  readonly value: unknown;
};

type SaveParams = {
  readonly answers: ReadonlyArray<WrittenAnswer>;
};

const KEY = STORAGE_KEYS.heldAnswers;

const writtenAnswerOf = ({ value }: ValueParams): ReadonlyArray<WrittenAnswer> => {
  if (
    !isRecord(value) ||
    typeof value['windowLabel'] !== 'string' ||
    typeof value['questionId'] !== 'string' ||
    typeof value['sessionId'] !== 'string' ||
    typeof value['questionText'] !== 'string' ||
    typeof value['answer'] !== 'string' ||
    typeof value['heldAtMs'] !== 'number'
  ) {
    return [];
  }
  const askerId = value['askerId'];
  return [
    {
      windowLabel: value['windowLabel'],
      questionId: brandId<OpenQuestionId>({ value: value['questionId'] }),
      sessionId: brandId<SessionId>({ value: value['sessionId'] }),
      askerId: typeof askerId === 'string' ? brandId<AgentId>({ value: askerId }) : null,
      questionText: value['questionText'],
      answer: value['answer'],
      heldAtMs: value['heldAtMs'],
    },
  ];
};

const readAll = (): ReadonlyArray<WrittenAnswer> => {
  const text = storedText.read({ key: KEY });
  if (text === '') {
    return [];
  }
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.flatMap((entry) => writtenAnswerOf({ value: entry })) : [];
  } catch (error) {
    console.warn('[answers] the kept answers could not be read', error);
    return [];
  }
};

const saveAll = ({ answers }: SaveParams): void =>
  storedText.write({ key: KEY, text: answers.length === 0 ? '' : JSON.stringify(answers) });

export const writtenAnswers = {
  read: readAll,
  write: ({ entry, windowLabel }: WriteParams): void => {
    const { questionId, sessionId, askerId, questionText, answer, heldAtMs } = entry;
    saveAll({
      answers: [
        ...readAll().filter((known) => known.questionId !== questionId),
        { windowLabel, questionId, sessionId, askerId, questionText, answer, heldAtMs },
      ],
    });
  },
  drop: ({ questionId }: DropParams): void =>
    saveAll({ answers: readAll().filter((known) => known.questionId !== questionId) }),
};
