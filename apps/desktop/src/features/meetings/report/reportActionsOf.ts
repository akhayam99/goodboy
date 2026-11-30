import type { ReportAction } from './reportTypes';

type Params = {
  readonly json: string;
};

export const reportActionsOf = ({ json }: Params): ReadonlyArray<ReportAction> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const items: ReadonlyArray<unknown> = parsed;
  return items.flatMap((item) => {
    if (typeof item !== 'object' || item === null) {
      return [];
    }
    const text: unknown = Reflect.get(item, 'text');
    const owner: unknown = Reflect.get(item, 'owner');
    if (typeof text !== 'string' || text.trim() === '') {
      return [];
    }
    return [{ text: text.trim(), owner: typeof owner === 'string' ? owner : null }];
  });
};
