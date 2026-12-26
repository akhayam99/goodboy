import type { ActionConfirm } from '../types';

type Params = {
  readonly noun: string;
  readonly isRun: boolean;
  readonly liveCount: number;
};

type LiveParams = Pick<Params, 'liveCount'>;

const NOUNS_THAT_NEED_AGENT: ReadonlySet<string> = new Set(['Docs', 'Git', 'Report', 'Wireframe']);

const CHAT_GOES = "Its chat goes and can't be brought back.";

const runStopNoteOf = ({ liveCount }: LiveParams): string =>
  liveCount === 1 ? '1 agent stops first.' : `${liveCount} agents stop first.`;

export const agentDeleteAskOf = ({ noun, isRun, liveCount }: Params): ActionConfirm => {
  const base = { description: CHAT_GOES, confirmLabel: 'Delete', role: 'danger' } as const;
  if (isRun) {
    return {
      ...base,
      title: 'Delete this run?',
      stays: 'Branches and commits',
      ...(liveCount > 0 && { notes: [runStopNoteOf({ liveCount })] }),
    };
  }
  const name = NOUNS_THAT_NEED_AGENT.has(noun) ? `${noun} agent` : noun;
  return {
    ...base,
    title: `Delete the ${name}?`,
    stays: 'Its commits',
    ...(liveCount > 0 && { notes: ['It stops first.'] }),
  };
};
