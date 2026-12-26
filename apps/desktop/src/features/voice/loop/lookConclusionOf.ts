import { countNoun } from '../../../shared/utils/countNoun';
import { plainTextOf } from './plainTextOf';

type Params = {
  readonly tool: string;
  readonly data: unknown;
};

type FieldParams = {
  readonly value: unknown;
  readonly key: string;
};

const conclusionFieldOf = ({ value, key }: FieldParams): unknown => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  return Object.entries(value).find(([name]) => name === key)?.[1];
};

const conclusionTextOf = ({ value, key }: FieldParams): string | null => {
  const field = conclusionFieldOf({ value, key });
  return typeof field === 'string' || typeof field === 'number' ? String(field) : null;
};

const conclusionCountOf = ({ value, key }: FieldParams): number => {
  const field = conclusionFieldOf({ value, key });
  return Array.isArray(field) ? field.length : 0;
};

export const lookConclusionOf = ({ tool, data }: Params): string => {
  if (tool === 'look.screen') {
    const session = conclusionFieldOf({ value: data, key: 'session' });
    const title = plainTextOf({ text: conclusionTextOf({ value: session, key: 'title' }) });
    const place = conclusionTextOf({ value: data, key: 'place' }) ?? 'the app';
    return title === null ? `On ${place}` : `On ${place}, in ${title}`;
  }
  if (tool === 'look.sessions') {
    const total = Number(conclusionTextOf({ value: data, key: 'total' }) ?? 0);
    return countNoun({ count: total, one: 'session' });
  }
  if (tool === 'look.session') {
    const session = conclusionFieldOf({ value: data, key: 'session' });
    const title = plainTextOf({ text: conclusionTextOf({ value: session, key: 'title' }) });
    const stage = conclusionTextOf({ value: data, key: 'stage' });
    return title === null ? 'No such session' : `${title}: ${stage ?? 'open'}`;
  }
  if (tool === 'look.pullRequest') {
    const pr = conclusionFieldOf({ value: data, key: 'pullRequest' });
    const number = conclusionTextOf({ value: pr, key: 'number' });
    if (number === null) {
      return 'No such pull request';
    }
    const checks = conclusionTextOf({ value: pr, key: 'checksRollup' }) ?? 'unknown';
    const review = conclusionTextOf({ value: pr, key: 'review' }) ?? 'none';
    return `#${number}: checks ${checks}, review ${review}`;
  }
  if (tool === 'look.board') {
    const columns = conclusionFieldOf({ value: data, key: 'columns' });
    return countNoun({ count: Array.isArray(columns) ? columns.length : 0, one: 'column' });
  }
  if (tool === 'look.tasks') {
    return countNoun({
      count: Number(conclusionTextOf({ value: data, key: 'count' }) ?? 0),
      one: 'task',
    });
  }
  if (tool === 'look.watches') {
    return countNoun({ count: conclusionCountOf({ value: data, key: 'watches' }), one: 'watch' });
  }
  if (tool === 'look.calendar') {
    return countNoun({
      count: Number(conclusionTextOf({ value: data, key: 'count' }) ?? 0),
      one: 'event',
    });
  }
  if (tool === 'look.settings') {
    return countNoun({
      count: conclusionCountOf({ value: data, key: 'settings' }),
      one: 'setting',
    });
  }
  return conclusionTextOf({ value: data, key: 'concluded' }) ?? 'Read done';
};
