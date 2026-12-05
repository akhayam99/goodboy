import type { CustomProviderId } from '@goodboy/types';

type Params = {
  readonly id: CustomProviderId;
};

export const customSecretKey = ({ id }: Params): string => `provider_credential.${id}`;
