import type { StatusMarkSpec } from '@goodboy/ui';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { attentionMarkOf } from '../../session/attentionMarkOf';
import type { AwayBanner } from '../../notifications/away/awayBannersOf';
import { linkHostOf } from '../linkHostOf';
import type { TranscribeView } from './callChipTranscribeTypes';
import type { ChipRow, ChipState, ChipView } from './callChipTypes';

type Params = {
  readonly state: ChipState;
  readonly waiting: ReadonlyArray<ChipRow>;
  readonly heldCount: number;
  readonly canTranscribe: boolean;
  readonly transcribe: TranscribeView | null;
};

type HeldParams = {
  readonly held: ReadonlyArray<AwayBanner>;
};

const WAITING: StatusMarkSpec = { kind: 'dot', tone: 'warning' };

const heldRowsOf = ({ held }: HeldParams): ReadonlyArray<ChipRow> =>
  held.map((banner) => ({
    key: banner.keys[0] ?? banner.title,
    text: joinFacts({ facts: [banner.title, banner.body] }),
    mark: banner.reason === null ? WAITING : attentionMarkOf({ reason: banner.reason }),
    canOpen: banner.sessionId !== null,
  }));

export const callChipViewOf = ({
  state,
  waiting,
  heldCount,
  canTranscribe,
  transcribe,
}: Params): ChipView | null => {
  if (transcribe !== null) {
    return transcribe;
  }
  if (state.kind === 'hidden') {
    return null;
  }
  const { call } = state;
  const host = call.link === null ? '' : (linkHostOf({ link: call.link }) ?? call.link);
  const shownHost = call.isLinkTrusted ? '' : host;
  if (state.kind === 'offered') {
    return {
      kind: 'offered',
      app: state.app,
      startedAt: call.start,
      matchedTitle: call.link === null ? null : call.title,
    };
  }
  if (state.kind === 'soon') {
    return {
      kind: 'soon',
      title: call.title,
      start: call.start,
      host: shownHost,
      canJoin: call.link !== null,
      rows: waiting,
    };
  }
  if (state.kind === 'countdown') {
    return {
      kind: 'countdown',
      title: call.title,
      start: call.start,
      end: call.end,
      host: shownHost,
      canJoin: call.link !== null,
      people: call.people,
    };
  }
  if (state.kind === 'check-link') {
    return { kind: 'check-link', title: call.title, host };
  }
  if (state.kind === 'snoozed') {
    return { kind: 'snoozed', start: call.start, until: state.until };
  }
  if (state.kind === 'in-call') {
    return {
      kind: 'in-call',
      title: call.title,
      end: call.link === null ? null : call.end,
      joinedAt: state.joinedAt,
      heldCount,
      canTranscribe,
      canReturn: call.link !== null,
    };
  }
  if (state.kind !== 'after') {
    return null;
  }
  return {
    kind: 'after',
    start: call.start,
    end: call.end,
    rows: heldRowsOf({ held: state.held }),
  };
};
