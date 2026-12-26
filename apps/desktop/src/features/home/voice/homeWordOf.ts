import { wordsOf } from '../../commands/resolve/wordsOf';

type Params = {
  readonly text: string;
};

type HomeStepId = 'home.next' | 'home.previous' | 'home.read';

const WORDS: Readonly<Record<HomeStepId, ReadonlyArray<string>>> = {
  'home.next': [
    'avanti',
    'prossima',
    'la prossima',
    'prossimo',
    'next',
    'the next one',
    'next one',
    'siguiente',
    'la siguiente',
    'suivante',
    'la suivante',
    'nächste',
    'die nächste',
  ],
  'home.previous': [
    'indietro',
    'precedente',
    'la precedente',
    'quella di prima',
    'previous',
    'the previous one',
    'previous one',
    'anterior',
    'la anterior',
    'précédente',
    'la précédente',
    'vorherige',
    'die vorherige',
  ],
  'home.read': ['leggimela', 'leggila', 'read it', 'read it to me', 'read this one'],
};

const STEPS: ReadonlyArray<HomeStepId> = ['home.next', 'home.previous', 'home.read'];

const plainWordsOf = ({ text }: Params): string => wordsOf({ text }).join(' ');

export const homeWordOf = ({ text }: Params): HomeStepId | null => {
  const said = plainWordsOf({ text });
  return (
    STEPS.find((step) => WORDS[step].some((words) => plainWordsOf({ text: words }) === said)) ??
    null
  );
};
