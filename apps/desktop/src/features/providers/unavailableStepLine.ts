import type { ProviderId } from '@goodboy/types';
import { PROVIDER_DOCS } from './providers';

type Params = {
  readonly providerId: ProviderId;
};

export const unavailableStepLine = ({ providerId }: Params): string =>
  `This step can't run on this computer yet. Follow the steps in the docs: ${PROVIDER_DOCS[providerId]}`;
