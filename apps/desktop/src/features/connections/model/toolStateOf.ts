import type { Tone } from '@goodboy/ui';
import type {
  IntegrationKeyCheck,
  IntegrationKeyStatus,
} from '../../../store/slices/integrations/state';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { daysUntilEndOf } from '../../connect/daysUntilEndOf';

export type ToolStateKind =
  'notSetUp' | 'checking' | 'connected' | 'ending' | 'keyMissing' | 'keyRefused' | 'unanswered';

export type ToolState = {
  readonly kind: ToolStateKind;
  readonly word: string;
  readonly tone: Tone;
  readonly note: string | null;
};

type Params = {
  readonly isConnected: boolean;
  readonly hasKey: boolean;
  readonly keyCheck: IntegrationKeyCheck | null;
  readonly endsAt: string | null;
  readonly nowMs: number;
};

type DaysParams = {
  readonly days: number;
};

const WARN_DAYS = 7;

const quiet = { tone: 'neutral', note: null } as const;
const broken = { tone: 'danger', note: null } as const;

const STATES: Readonly<Record<Exclude<ToolStateKind, 'ending'>, ToolState>> = {
  notSetUp: { ...quiet, kind: 'notSetUp', word: 'Not set up' },
  checking: { ...quiet, tone: 'info', kind: 'checking', word: 'Checking' },
  connected: { ...quiet, tone: 'success', kind: 'connected', word: 'Works' },
  keyMissing: { ...broken, kind: 'keyMissing', word: 'Key missing' },
  keyRefused: { ...broken, kind: 'keyRefused', word: 'Key refused' },
  unanswered: { ...quiet, kind: 'unanswered', word: 'Not checked' },
};

const STATE_OF_STATUS = {
  works: 'connected',
  missing: 'keyMissing',
  refused: 'keyRefused',
  unanswered: 'unanswered',
} as const satisfies Readonly<Record<IntegrationKeyStatus, Exclude<ToolStateKind, 'ending'>>>;

const endWordOf = ({ days }: DaysParams): string => {
  if (days === 0) {
    return 'Ends today';
  }
  return days === 1 ? 'Ends tomorrow' : `Ends in ${days} days`;
};

const refusedStateOf = ({ endsAt, nowMs }: Pick<Params, 'endsAt' | 'nowMs'>): ToolState => {
  if (endsAt === null) {
    return STATES.keyRefused;
  }
  const days = daysUntilEndOf({ endsAt, nowMs });
  if (days > 0) {
    return STATES.keyRefused;
  }
  return { ...STATES.keyRefused, word: days === -1 ? 'Token ended yesterday' : 'Token ended' };
};

export const toolStateOf = ({
  isConnected,
  hasKey,
  keyCheck,
  endsAt,
  nowMs,
}: Params): ToolState => {
  if (!isConnected) {
    return STATES.notSetUp;
  }
  if (!hasKey) {
    return STATES.connected;
  }
  if (keyCheck?.status === 'refused') {
    return refusedStateOf({ endsAt, nowMs });
  }
  if (keyCheck !== null && keyCheck.status !== 'works') {
    return STATES[STATE_OF_STATUS[keyCheck.status]];
  }
  const days = endsAt === null ? null : daysUntilEndOf({ endsAt, nowMs });
  if (days !== null && days >= 0 && days <= WARN_DAYS) {
    return { kind: 'ending', word: endWordOf({ days }), tone: 'warning', note: null };
  }
  if (keyCheck === null) {
    return STATES.checking;
  }
  if (keyCheck.failedAt !== undefined) {
    return {
      ...STATES.connected,
      word: "Couldn't check",
      tone: 'neutral',
      note: `It worked at ${formatClock({ at: keyCheck.checkedAt })}`,
    };
  }
  return STATES.connected;
};
