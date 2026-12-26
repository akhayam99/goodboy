import type { ProviderId } from '@goodboy/types';
import { AGENT_PRODUCT } from './agentNeeds';

const VERSION_NUMBER = /\d+(?:\.\d+)+/;

type Params = {
  readonly providerId: ProviderId;
  readonly version: string | null;
};

export const agentVersionOf = ({ providerId, version }: Params): string => {
  const number = version === null ? null : (VERSION_NUMBER.exec(version)?.[0] ?? null);
  const product = AGENT_PRODUCT[providerId];
  return number === null ? product : `${product} ${number}`;
};
