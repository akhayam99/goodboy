import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';

type IdParams = {
  readonly choice: string;
};

export const PROVIDER_CHOICES: ReadonlyArray<string> = PROVIDER_IDS.map((id) =>
  PROVIDER_LABEL[id].toLowerCase(),
);

export const providerIdOf = ({ choice }: IdParams): ProviderId | null =>
  PROVIDER_IDS.find((id) => PROVIDER_LABEL[id].toLowerCase() === choice.toLowerCase()) ?? null;
