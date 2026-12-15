import type { PlanInputStep } from '../commands/plan';

export type SeedPhrase = {
  readonly phrase: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
};

type ThemeParams = {
  readonly to: string;
};

type PlaceParams = {
  readonly place: string;
};

const theme = ({ to }: ThemeParams): ReadonlyArray<PlanInputStep> => [
  { commandId: 'theme.set', args: { theme: to } },
];

const open = ({ place }: PlaceParams): ReadonlyArray<PlanInputStep> => [
  { commandId: 'place.open', args: { place } },
];

export const SEED_PHRASES: ReadonlyArray<SeedPhrase> = [
  { phrase: 'switch to light theme', steps: theme({ to: 'light' }) },
  { phrase: 'switch to the light theme', steps: theme({ to: 'light' }) },
  { phrase: 'passa al tema chiaro', steps: theme({ to: 'light' }) },
  { phrase: 'switch to dark theme', steps: theme({ to: 'dark' }) },
  { phrase: 'switch to the dark theme', steps: theme({ to: 'dark' }) },
  { phrase: 'passa al tema scuro', steps: theme({ to: 'dark' }) },
  { phrase: 'open the board', steps: open({ place: 'board' }) },
  { phrase: 'apri la board', steps: open({ place: 'board' }) },
  { phrase: 'open chat', steps: open({ place: 'chat' }) },
  { phrase: 'apri la chat', steps: open({ place: 'chat' }) },
  { phrase: 'open the calendar', steps: open({ place: 'calendar' }) },
  { phrase: 'apri il calendario', steps: open({ place: 'calendar' }) },
  { phrase: 'open tasks', steps: open({ place: 'inbox' }) },
  { phrase: 'apri i task', steps: open({ place: 'inbox' }) },
];
