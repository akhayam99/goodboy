import type { AppStore } from '../../../store/store';
import type { ArgResult } from './argResult';
import { contextResultOf } from './contextResultOf';
import { deixisOf } from './deixisOf';
import { leadEntries } from './entries/leadEntries';
import { shownLeadIdOf } from './shownLeadIdOf';
import { STOP_WORDS } from './stopWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly argName: string;
  readonly kind: 'agent' | 'lead';
  readonly spoken: string;
  readonly state: AppStore;
  readonly sessionId: string | null;
  readonly now: number;
};

const LEAD_WORD = 'lead';
const NOUN = 'Lead';

const OTHER_WORDS: ReadonlySet<string> = new Set([
  'other',
  'altro',
  'altra',
  'otro',
  'otra',
  'autre',
  'andere',
  'anderen',
]);

export const pointedLeadOf = ({
  argName,
  kind,
  spoken,
  state,
  sessionId,
  now,
}: Params): ArgResult | null => {
  const words = wordsOf({ text: spoken });
  if (sessionId === null || (kind === 'agent' && !words.includes(LEAD_WORD))) {
    return null;
  }
  const entries = leadEntries({ state, now }).filter((entry) => entry.sessionId === sessionId);
  if (entries.length === 0) {
    return null;
  }
  const rest = words.filter(
    (word) => word.length > 1 && word !== LEAD_WORD && !STOP_WORDS.has(word),
  );
  const shown = shownLeadIdOf({ state, sessionId });
  if (rest.length === 0) {
    return contextResultOf({ argName, noun: NOUN, entries });
  }
  if (deixisOf({ spoken: rest.join(' ') }) === 'screen') {
    return shown === null
      ? contextResultOf({ argName, noun: NOUN, entries })
      : { kind: 'value', value: shown };
  }
  if (!rest.every((word) => OTHER_WORDS.has(word))) {
    return null;
  }
  const others = entries.filter((entry) => entry.value !== shown);
  return contextResultOf({
    argName,
    noun: NOUN,
    entries: others.map((entry) => ({ ...entry, isLive: true })),
  });
};
