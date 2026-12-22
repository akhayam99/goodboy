import { MAX_LIVE_MODELS } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { isProviderId } from '@goodboy/types/helpers';
import { parseJsonOrNull } from '../../../shared/utils/parseJsonOrNull';

export const SETTING_LISTED_MODELS = 'provider.listedModels';

export type ListedModels = Readonly<{
  providerId: ProviderId;
  accountId: string;
  ids: ReadonlyArray<string>;
  checkedAt: number;
}>;

type GuardParams = {
  readonly value: unknown;
};

const listedEntryOf = ({ value }: GuardParams): ListedModels | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const providerId: unknown = Reflect.get(value, 'providerId');
  const accountId: unknown = Reflect.get(value, 'accountId');
  const ids: unknown = Reflect.get(value, 'ids');
  const checkedAt: unknown = Reflect.get(value, 'checkedAt');
  if (!isProviderId(providerId) || typeof accountId !== 'string' || accountId === '') {
    return null;
  }
  if (typeof checkedAt !== 'number' || !Number.isFinite(checkedAt) || !Array.isArray(ids)) {
    return null;
  }
  const kept = ids.filter((id: unknown): id is string => typeof id === 'string' && id !== '');
  if (kept.length === 0 || kept.length > MAX_LIVE_MODELS) {
    return null;
  }
  return { providerId, accountId, ids: kept, checkedAt };
};

type ParseParams = {
  readonly raw: string | null;
};

export const parseListedModels = ({ raw }: ParseParams): ReadonlyArray<ListedModels> => {
  if (raw === null || raw === '') {
    return [];
  }
  const parsed = parseJsonOrNull({ raw });
  return Array.isArray(parsed)
    ? parsed.flatMap((value: unknown) => {
        const entry = listedEntryOf({ value });
        return entry === null ? [] : [entry];
      })
    : [];
};
