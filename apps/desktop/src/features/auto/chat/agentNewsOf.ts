import type { AutoClosedMark } from '../delegationClosedOf';
import { closedSentenceOf } from '../closedSentenceOf';
import type { DisplayPlace } from '../displayTextOf';
import { displayTextOf } from '../displayTextOf';
import type { AgentCardLines } from './agentCardOf';
import type { AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';
import { plainTextOf } from './plainTextOf';
import { shortPathsOf } from './shortPathsOf';
import { withFullStopOf } from './withFullStopOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly lines: AgentCardLines;
  readonly state: AgentRowState;
  readonly places: ReadonlyArray<DisplayPlace>;
  readonly revision: string | null;
  readonly handoff: string | null;
  readonly reason: string | null;
  readonly closed: AutoClosedMark | null;
  readonly isStoppedByUser: boolean;
  readonly isInBrowser?: boolean;
  readonly phrase: string | null;
  readonly moreWork: string | null;
  readonly helperCount: number;
  readonly isFolderHeld?: boolean;
};

type CardParams = {
  readonly card: DelegationCardModel;
};

type SaidParams = Pick<Params, 'card' | 'lines' | 'places' | 'reason'>;

type JoinParams = {
  readonly parts: ReadonlyArray<string | null>;
};

type LiveParams = Pick<
  Params,
  'card' | 'revision' | 'phrase' | 'moreWork' | 'helperCount' | 'places' | 'isFolderHeld'
>;

const FOLDER_HELD = 'Waits for its folder: another agent writes there now';
const ON_IT = 'The Lead is on it.';
const PLAIN_STOP = 'It was stopped.';
const WORK_KEPT = 'What it wrote is kept.';

const failedChecksOf = ({ card }: CardParams): string | null => {
  const names = (card.result?.checks ?? [])
    .filter((check) => check.status === 'fail')
    .map((check) => check.name);
  return names.length === 0 ? null : `${names.join(', ')} failed`;
};

const isCheckCountOf = ({ card }: CardParams): boolean =>
  card.result?.envelope === null && card.result.outcomeLine?.source === 'facts';

const redChecksOf = ({ card }: CardParams): string | null =>
  card.result?.checksVerdict === 'red' ? (failedChecksOf({ card }) ?? 'The checks failed') : null;

const saidOf = ({ card, lines, places, reason }: SaidParams): string | null => {
  const text =
    plainTextOf({ text: lines.said }) ??
    plainTextOf({ text: lines.needs }) ??
    failedChecksOf({ card }) ??
    reason;
  if (text === null) {
    return null;
  }
  const shown = shortPathsOf({ text: displayTextOf({ text, places }) });
  return shown === '' ? null : shown;
};

const newsLineOf = ({ parts }: JoinParams): string =>
  parts.flatMap((part) => (part === null ? [] : [withFullStopOf({ text: part })])).join(' ');

const liveTextOf = ({
  card,
  revision,
  phrase,
  moreWork,
  helperCount,
  places,
  isFolderHeld = false,
}: LiveParams): string => {
  if (isFolderHeld) {
    return FOLDER_HELD;
  }
  if (card.status.state !== 'running') {
    return card.status.word;
  }
  const sent = moreWork === null ? null : displayTextOf({ text: moreWork, places });
  const act = phrase ?? (sent === null ? null : `New work: ${sent}`) ?? revision ?? 'Working';
  const text = `${act.charAt(0).toUpperCase()}${act.slice(1)}`;
  if (helperCount === 0) {
    return text;
  }
  return `${text}, with ${helperCount} ${helperCount === 1 ? 'helper' : 'helpers'}`;
};

export const agentNewsOf = ({
  card,
  lines,
  state,
  places,
  revision,
  handoff,
  reason,
  closed,
  isStoppedByUser,
  isInBrowser = false,
  phrase,
  moreWork,
  helperCount,
  isFolderHeld = false,
}: Params): string => {
  if (state === 'running') {
    return liveTextOf({ card, revision, phrase, moreWork, helperCount, places, isFolderHeld });
  }
  if (closed !== null) {
    const text = displayTextOf({ text: closedSentenceOf({ mark: closed }), places });
    return withFullStopOf({ text });
  }
  const said = saidOf({ card, lines, places, reason });
  const red = redChecksOf({ card });
  const kept = isInBrowser ? null : WORK_KEPT;
  switch (state) {
    case 'queued':
      return card.status.word;
    case 'done':
      return red === null
        ? (said ?? 'Done')
        : newsLineOf({ parts: [red, isCheckCountOf({ card }) ? null : said] });
    case 'needsYou':
      return said ?? card.status.word;
    case 'failed':
      if (card.status.state === 'failed') {
        return said === null ? 'Failed' : `Failed: ${said}`;
      }
      return newsLineOf({ parts: [said === null ? 'Not ok' : `Not ok: ${said}`, red] });
    case 'leadHandling':
      return newsLineOf({ parts: [said ?? 'It failed', ON_IT] });
    case 'retried':
      return newsLineOf({ parts: [said ?? 'It failed', handoff] });
    case 'stopped':
      return newsLineOf({
        parts: [
          isStoppedByUser ? 'You stopped it' : 'It was stopped',
          said === null || said === PLAIN_STOP ? kept : said,
        ],
      });
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
};
