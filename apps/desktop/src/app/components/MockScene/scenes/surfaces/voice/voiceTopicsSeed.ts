import type { VoiceThreadRecord } from '@goodboy/types';
import { myTasksAnswerOf } from '../../../../../../features/commands/answers/myTasksAnswerOf';
import { needsMeAnswerOf } from '../../../../../../features/commands/answers/needsMeAnswerOf';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { useAppStore } from '../../../../../../store';
import type { VoiceTurnEntry } from '../../../../../../store/slices/voice/state';

type TopicsSeed = {
  readonly voiceThread: VoiceThreadRecord;
  readonly voiceTopics: ReadonlyArray<VoiceThreadRecord>;
  readonly voiceTurns: Readonly<Record<string, VoiceTurnEntry>>;
  readonly voiceTurnIds: ReadonlyArray<string>;
};

type EntryParams = {
  readonly id: string;
  readonly said: string;
  readonly commandId: string;
  readonly outcome: string;
  readonly minutes: number;
};

const MINUTE = 60_000;

const entryOf = ({ id, said, commandId, outcome, minutes }: EntryParams): VoiceTurnEntry =>
  turnEntryOf({
    id,
    said,
    languages: ['it'],
    source: 'voice',
    outcome,
    status: 'done',
    steps: [
      {
        index: 0,
        commandId,
        text: outcome,
        status: 'done',
        reason: null,
        touched: [],
        inverse: null,
        undoId: null,
      },
    ],
    createdAt: new Date(Date.now() - minutes * MINUTE).toISOString(),
  });

export const topicsSeedOf = (): TopicsSeed => {
  const state = useAppStore.getState();
  const now = Date.now();
  const workspaceId = state.currentWorkspaceId ?? '';
  const [first, second] = state.sessions;
  const needsMe = entryOf({
    id: 'topic-needs-me',
    said: 'cosa mi aspetta',
    commandId: 'ask.needsMe',
    outcome: needsMeAnswerOf({ state, now }).headline,
    minutes: 2,
  });
  const myTasks = entryOf({
    id: 'topic-my-tasks',
    said: 'quali sono i miei task aperti',
    commandId: 'ask.myTasks',
    outcome: myTasksAnswerOf({ state, now }).headline,
    minutes: 95,
  });
  const live: VoiceThreadRecord = {
    id: 'topic-live',
    workspaceId,
    startedAt: new Date(now - 3 * MINUTE).toISOString(),
    lastAt: new Date(now - 2 * MINUTE).toISOString(),
    summary: '',
    focus: first === undefined ? [] : [{ kind: 'session', id: first.id, label: first.goal }],
    turns: [],
  };
  const old: VoiceThreadRecord = {
    id: 'topic-old',
    workspaceId,
    startedAt: new Date(now - 100 * MINUTE).toISOString(),
    lastAt: new Date(now - 90 * MINUTE).toISOString(),
    summary: '',
    focus: second === undefined ? [] : [{ kind: 'session', id: second.id, label: second.goal }],
    turns: [],
  };
  return {
    voiceThread: live,
    voiceTopics: [live, old],
    ...turnsStateOf({ entries: [needsMe, myTasks] }),
  };
};
