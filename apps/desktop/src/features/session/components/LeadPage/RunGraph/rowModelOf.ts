import type { ProviderId } from '@goodboy/types';
import { modelLabel } from '../../../../chat/utils/chat-constants';
import { providerIdOf } from '../../../../../shared/utils/providerIdOf';

type Params = {
  readonly provider: string | null;
  readonly model: string | null;
};

export type RowModel = Readonly<{
  providerId: ProviderId | null;
  label: string | null;
}>;

export const rowModelOf = ({ provider, model }: Params): RowModel => {
  const providerId = providerIdOf({ value: provider });
  return { providerId, label: model === null ? null : modelLabel(model, providerId) };
};
