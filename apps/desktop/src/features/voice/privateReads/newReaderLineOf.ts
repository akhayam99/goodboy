import type { ProviderId } from '@goodboy/types';
import { providerNamesOf } from './providerNamesOf';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = {
  readonly read: PrivateReadId;
  readonly providers: ReadonlyArray<ProviderId>;
};

export const newReaderLineOf = ({ read, providers }: Params): string => {
  const names = providerNamesOf({ providers });
  const { about } = PRIVATE_READS[read];
  return providers.length === 1
    ? `Can ${names} read ${about} too? It is in your order.`
    : `Can ${names} read ${about} too? They are in your order.`;
};
