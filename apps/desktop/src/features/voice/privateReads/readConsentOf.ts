import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { parseJsonOrNull } from '../../../shared/utils/parseJsonOrNull';

export type ReadConsent = {
  readonly allowed: ReadonlyArray<ProviderId>;
  readonly refused: ReadonlyArray<ProviderId>;
};

type Params = { readonly raw: string | null | undefined };

type ListParams = { readonly value: unknown };

const providersOf = ({ value }: ListParams): ReadonlyArray<ProviderId> => {
  const names: ReadonlyArray<unknown> = Array.isArray(value) ? value : [];
  return PROVIDER_IDS.filter((id) => names.includes(id));
};

export const readConsentOf = ({ raw }: Params): ReadConsent | null => {
  const parsed = raw == null ? null : parseJsonOrNull({ raw });
  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }
  const allowed = providersOf({ value: Reflect.get(parsed, 'allowed') });
  const refused = providersOf({ value: Reflect.get(parsed, 'refused') });
  return Reflect.get(parsed, 'isOn') === true
    ? { allowed, refused: refused.filter((id) => !allowed.includes(id)) }
    : null;
};
