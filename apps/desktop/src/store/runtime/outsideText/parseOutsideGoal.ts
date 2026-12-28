import { isRecord } from '@goodboy/types/helpers';
import { parseJsonOrNull } from '../../../shared/utils/parseJsonOrNull';
import { parseOutsideTexts } from './parseOutsideTexts';
import type { OutsideGoal } from './types';

type Params = {
  readonly raw: string | null | undefined;
};

const UNREADABLE: OutsideGoal = { own: '', texts: [] };

export const parseOutsideGoal = ({ raw }: Params): OutsideGoal | null => {
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  const value = parseJsonOrNull({ raw });
  if (!isRecord(value) || typeof value['own'] !== 'string') {
    return UNREADABLE;
  }
  return { own: value['own'], texts: parseOutsideTexts({ value: value['texts'] }) };
};
