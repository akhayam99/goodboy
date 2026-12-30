import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';
import { readConsentOf } from './readConsentOf';

type LoadParams = { readonly settingKey: string };

type Params = {
  readonly reads: ReadonlyArray<PrivateReadId>;
  readonly loadSetting: (params: LoadParams) => Promise<string | null>;
};

type ProviderParams = { readonly providerId: ProviderId };

export type MayRead = (params: ProviderParams) => boolean;

export const mayReadOf = async ({ reads, loadSetting }: Params): Promise<MayRead> => {
  if (reads.length === 0) {
    return () => true;
  }
  const consents = reads.flatMap((id) => PRIVATE_READS[id].consent ?? []);
  const allowed = await Promise.all(
    consents.map(
      async ({ settingKey }) =>
        readConsentOf({ raw: await loadSetting({ settingKey }) })?.allowed ?? [],
    ),
  );
  return ({ providerId }) =>
    providerFlags({ id: providerId }).canRunWithoutTools &&
    allowed.every((providers) => providers.includes(providerId));
};
