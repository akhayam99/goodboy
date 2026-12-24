import type { VoiceTurnItem } from '@goodboy/types';
import { lookLabelOf } from './lookLabelOf';

type Params = {
  readonly tool: string;
  readonly concluded: string;
  readonly isUntrusted: boolean;
};

export const readItemOf = ({ tool, concluded, isUntrusted }: Params): VoiceTurnItem => ({
  kind: 'read',
  tool,
  label: lookLabelOf({ tool }),
  concluded,
  isUntrusted,
});
