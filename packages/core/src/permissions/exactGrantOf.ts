import { EXACT_GRANT_PREFIX, type ExactGrant } from './exactGrantText';

type Params = {
  readonly grant: string;
};

type ParsedParams = {
  readonly parsed: unknown;
};

const grantIn = ({ parsed }: ParsedParams): ExactGrant | null => {
  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }
  const tool: unknown = Reflect.get(parsed, 'tool');
  const field: unknown = Reflect.get(parsed, 'field');
  const value: unknown = Reflect.get(parsed, 'value');
  return typeof tool === 'string' && typeof field === 'string' && typeof value === 'string'
    ? { tool, field, value }
    : null;
};

export const exactGrantOf = ({ grant }: Params): ExactGrant | null => {
  if (!grant.startsWith(EXACT_GRANT_PREFIX)) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(grant.slice(EXACT_GRANT_PREFIX.length));
    return grantIn({ parsed });
  } catch {
    return null;
  }
};
