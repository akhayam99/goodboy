import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import { railPlaceOf } from '../../../shared/navigation/railPlaceOf';
import type { Answer, AnswerFact } from '../answer';
import type { AnyVoiceCommand } from '../voiceCommand';
import { answerOf, MAX_ANSWER_FACTS } from './answerOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly place: ColumnPlace;
  readonly hasSession: boolean;
  readonly now: number;
};

type GroupParams = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type AreaParams = {
  readonly area: string;
};

const PHRASES_PER_AREA = 5;

const SESSION_AREAS: ReadonlyArray<string> = [
  'sessions',
  'lead',
  'changes',
  'pullRequests',
  'reviews',
  'terminal',
];

const GENERAL_AREAS: ReadonlyArray<string> = ['navigation', 'questions', 'look'];

const AREA_LABELS: Readonly<Record<string, string>> = {
  sessions: 'Sessions',
  lead: 'Lead',
  changes: 'Changes',
  pullRequests: 'Pull requests',
  reviews: 'Reviews',
  terminal: 'Terminal',
  navigation: 'Navigation',
  questions: 'Questions',
  look: 'Look',
};

const areaLabelOf = ({ area }: AreaParams): string => {
  const known = AREA_LABELS[area];
  if (known !== undefined) {
    return known;
  }
  const words = area.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

const groupFactsOf = ({ commands }: GroupParams): ReadonlyArray<AnswerFact> => {
  const byArea = new Map<string, string[]>();
  for (const command of commands) {
    const phrase = command.phrases.en[0];
    if (phrase === undefined) {
      continue;
    }
    const kept = byArea.get(command.area) ?? [];
    if (kept.length < PHRASES_PER_AREA && !kept.includes(phrase)) {
      kept.push(phrase);
    }
    byArea.set(command.area, kept);
  }
  return [...byArea.entries()].map(([area, phrases]) => ({
    label: areaLabelOf({ area }),
    value: phrases.join(' · '),
  }));
};

export const helpAnswerOf = ({ commands, place, hasSession, now }: Params): Answer => {
  const front = railPlaceOf({ place });
  const speakable = commands.filter(
    (command) => command.control === undefined && command.id !== 'help.ask',
  );
  const here = speakable.filter(
    (command) =>
      typeof command.page === 'object' && 'place' in command.page && command.page.place === front,
  );
  const areas = hasSession ? SESSION_AREAS : GENERAL_AREAS;
  const nearby = speakable.filter(
    (command) => command.page === 'anywhere' && areas.includes(command.area),
  );
  const facts = groupFactsOf({ commands: [...here, ...nearby] });
  const hereLabels = new Set(here.map((command) => areaLabelOf({ area: command.area })));
  const ordered = [...facts].sort(
    (left, right) => Number(hereLabels.has(right.label)) - Number(hereLabels.has(left.label)),
  );
  return answerOf({
    headline: hasSession ? 'You can say these here' : 'You can say these on this page',
    now,
    facts: ordered.slice(0, MAX_ANSWER_FACTS),
  });
};
