import { isRecord } from '@goodboy/types/helpers';
import { parseOutsideTexts } from '../../../store/runtime/outsideText/parseOutsideTexts';
import type { OutsideText } from '../../../store/runtime/outsideText/types';

type Params = {
  readonly event: Event;
};

export const startRunOutsideTextsOf = ({ event }: Params): ReadonlyArray<OutsideText> => {
  const detail: unknown = event instanceof CustomEvent ? event.detail : null;
  return isRecord(detail) ? parseOutsideTexts({ value: detail['outsideTexts'] }) : [];
};
