import { isRecord } from '@goodboy/types/helpers';

type Params = {
  readonly error: unknown;
};

export const mountErrorCodeOf = ({ error }: Params): string | null => {
  const code = isRecord(error) ? error['code'] : undefined;
  return typeof code === 'string' ? code : null;
};
