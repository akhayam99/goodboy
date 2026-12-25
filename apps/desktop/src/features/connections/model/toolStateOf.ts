import type { Tone } from '@goodboy/ui';
import type {
  IntegrationKeyCheck,
  IntegrationKeyStatus,
} from '../../../store/slices/integrations/state';

export type ToolStateKind =
  'notSetUp' | 'checking' | 'connected' | 'keyMissing' | 'keyRefused' | 'unanswered';

export type ToolState = {
  readonly kind: ToolStateKind;
  readonly word: string;
  readonly tone: Tone;
};

type Params = {
  readonly isConnected: boolean;
  readonly hasKey: boolean;
  readonly keyCheck: IntegrationKeyCheck | null;
};

const STATES: Readonly<Record<ToolStateKind, ToolState>> = {
  notSetUp: { kind: 'notSetUp', word: 'Not set up', tone: 'neutral' },
  checking: { kind: 'checking', word: 'Checking', tone: 'neutral' },
  connected: { kind: 'connected', word: 'Connected', tone: 'neutral' },
  keyMissing: { kind: 'keyMissing', word: 'Key missing', tone: 'danger' },
  keyRefused: { kind: 'keyRefused', word: 'Key refused', tone: 'danger' },
  unanswered: { kind: 'unanswered', word: 'Not checked', tone: 'neutral' },
};

const STATE_OF_STATUS = {
  works: 'connected',
  missing: 'keyMissing',
  refused: 'keyRefused',
  unanswered: 'unanswered',
} as const satisfies Readonly<Record<IntegrationKeyStatus, ToolStateKind>>;

export const toolStateOf = ({ isConnected, hasKey, keyCheck }: Params): ToolState => {
  if (!isConnected) {
    return STATES.notSetUp;
  }
  if (!hasKey) {
    return STATES.connected;
  }
  if (keyCheck === null) {
    return STATES.checking;
  }
  return STATES[STATE_OF_STATUS[keyCheck.status]];
};
