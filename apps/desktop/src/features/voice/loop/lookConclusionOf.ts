type Params = {
  readonly tool: string;
  readonly data: unknown;
};

type FieldParams = {
  readonly value: unknown;
  readonly key: string;
};

const fieldOf = ({ value, key }: FieldParams): unknown => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  return Object.entries(value).find(([name]) => name === key)?.[1];
};

const textOf = ({ value, key }: FieldParams): string | null => {
  const field = fieldOf({ value, key });
  return typeof field === 'string' || typeof field === 'number' ? String(field) : null;
};

const countOf = ({ value, key }: FieldParams): number => {
  const field = fieldOf({ value, key });
  return Array.isArray(field) ? field.length : 0;
};

type PluralParams = {
  readonly count: number;
  readonly word: string;
};

const plural = ({ count, word }: PluralParams): string =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

export const lookConclusionOf = ({ tool, data }: Params): string => {
  if (tool === 'look.screen') {
    const session = fieldOf({ value: data, key: 'session' });
    const title = textOf({ value: session, key: 'title' });
    const place = textOf({ value: data, key: 'place' }) ?? 'the app';
    return title === null ? `On ${place}` : `On ${place}, in ${title}`;
  }
  if (tool === 'look.sessions') {
    const total = Number(textOf({ value: data, key: 'total' }) ?? 0);
    return plural({ count: total, word: 'session' });
  }
  if (tool === 'look.session') {
    const session = fieldOf({ value: data, key: 'session' });
    const title = textOf({ value: session, key: 'title' });
    const stage = textOf({ value: data, key: 'stage' });
    return title === null ? 'No such session' : `${title}: ${stage ?? 'open'}`;
  }
  if (tool === 'look.pullRequest') {
    const pr = fieldOf({ value: data, key: 'pullRequest' });
    const number = textOf({ value: pr, key: 'number' });
    if (number === null) {
      return 'No such pull request';
    }
    const checks = textOf({ value: pr, key: 'checksRollup' }) ?? 'unknown';
    const review = textOf({ value: pr, key: 'review' }) ?? 'none';
    return `#${number}: checks ${checks}, review ${review}`;
  }
  if (tool === 'look.board') {
    const columns = fieldOf({ value: data, key: 'columns' });
    return plural({ count: Array.isArray(columns) ? columns.length : 0, word: 'column' });
  }
  if (tool === 'look.tasks') {
    return plural({ count: Number(textOf({ value: data, key: 'count' }) ?? 0), word: 'task' });
  }
  if (tool === 'look.calendar') {
    return plural({ count: countOf({ value: data, key: 'events' }), word: 'event' });
  }
  if (tool === 'look.settings') {
    return plural({ count: countOf({ value: data, key: 'settings' }), word: 'setting' });
  }
  return textOf({ value: data, key: 'concluded' }) ?? 'Read done';
};
