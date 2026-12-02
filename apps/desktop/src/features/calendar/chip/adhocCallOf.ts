import type { CallPresenceFamily } from '@goodboy/types';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { AD_HOC_UID_PREFIX } from './adHocUidPrefix';
import { offerKeyOf } from './offerKeyOf';
import type { ChipCall } from './callChipTypes';

export const AD_HOC_SPAN_MS = 4 * 60 * 60_000;

type Params = {
  readonly family: CallPresenceFamily;
};

const NOUN_OF: Readonly<Record<string, string>> = { slack: 'huddle' };

export const adhocCallOf = ({ family }: Params): ChipCall => {
  const id = `${AD_HOC_UID_PREFIX}${offerKeyOf({ family })}`;
  const noun = NOUN_OF[family.family] ?? 'call';
  return {
    id,
    title: `${family.label} ${noun}, ${formatClock({ at: family.startedAtMs })}`,
    start: family.startedAtMs,
    end: family.startedAtMs + AD_HOC_SPAN_MS,
    key: { sourceId: null, eventUid: id, occurrenceDate: family.startedAtMs },
    link: null,
    isLinkTrusted: false,
    people: [],
  };
};
