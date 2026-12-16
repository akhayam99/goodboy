import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';

type IdParams = {
  readonly choice: string;
};

const SPOKEN: ReadonlyArray<ProviderId> = [
  'anthropic',
  'cursor',
  'codex',
  'gemini',
  'copilot',
  'opencode',
  'openrouter',
  'moonshot',
];

export const PROVIDER_CHOICES: ReadonlyArray<string> = SPOKEN.map((id) =>
  PROVIDER_LABEL[id].toLowerCase(),
);

export const providerIdOf = ({ choice }: IdParams): ProviderId | null =>
  SPOKEN.find((id) => PROVIDER_LABEL[id].toLowerCase() === choice.toLowerCase()) ?? null;
