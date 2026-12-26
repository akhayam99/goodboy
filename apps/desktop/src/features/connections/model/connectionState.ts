import type { IntegrationBinding } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';

export type ConnectionToolId = IntegrationBinding['provider'];

export type ConnectionRepair = 'update' | 'signIn' | 'renew';

export type ConnectionState = {
  readonly word: string;
  readonly tone: Extract<Tone, 'warning' | 'danger'> | null;
  readonly wordTone: Extract<Tone, 'success' | 'info' | 'neutral'>;
  readonly reason: string | null;
  readonly setupVerb: string | null;
  readonly note: string | null;
  readonly repair: ConnectionRepair | null;
  readonly isChecking: boolean;
};
