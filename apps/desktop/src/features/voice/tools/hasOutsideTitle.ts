type Params = {
  readonly tool: string;
  readonly data: unknown;
};

type FieldParams = {
  readonly data: unknown;
  readonly name: string;
};

const TITLE_FIELDS: ReadonlyMap<string, ReadonlyArray<string>> = new Map([
  ['look.pullRequest', ['pullRequest']],
  ['look.session', ['task', 'pullRequest']],
  ['look.tasks', ['tasks']],
  ['look.calendar', ['events']],
]);

const isFilled = ({ data, name }: FieldParams): boolean => {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const value: unknown = Reflect.get(data, name);
  return Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
};

export const hasOutsideTitle = ({ tool, data }: Params): boolean =>
  (TITLE_FIELDS.get(tool) ?? []).some((name) => isFilled({ data, name }));
