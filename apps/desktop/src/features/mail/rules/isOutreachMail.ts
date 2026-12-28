import { MAIL_LINK } from './MAIL_LINK';
import { MAIL_WORDS } from './mailWords';
import { phrasePatternOf } from './phrasePatternOf';

type Params = {
  readonly subject: string;
  readonly text: string;
};

type WordsParams = { readonly words: string };

const PITCHES = [
  'help (?:companies|teams)|aiutiamo aziende',
  '(?:teams|companies) like yours|(?:aziende|realt[aà]) come la (?:tua|vostra)',
  'qualified leads|roi|soluzione (?:innovativa|leader)',
  'case study',
  'book a (?:quick )?(?:demo|call)|(?:short|quick|brief|free) (?:demo|deck)|call conoscitiva',
  'bumping this',
  '(?:saw|came across) your profile|(?:visto|trovato) il tuo profilo',
  'ral (?:interessante|fino)|opportunit[aà] (?:di lavoro|professionale|senior)',
].map((phrase) => phrasePatternOf({ phrases: [phrase] }));
const MINUTES = phrasePatternOf({ phrases: ['15[- ]minutes?|(?:dieci|quindici) minuti'] });
const ASKS = new RegExp(`\\?|${MAIL_WORDS.ask.source}`, 'giu');

const pitchesOf = ({ words }: WordsParams): number =>
  PITCHES.filter((pattern) => pattern.test(words)).length;

export const isOutreachMail = ({ subject, text }: Params): boolean => {
  const body = text.replace(MAIL_LINK, ' ');
  const last = [...body.matchAll(ASKS)].at(-1);
  const end = last === undefined ? body.length : last.index + last[0].length;
  const lineEnd = body.indexOf('\n', end);
  const asked = `${subject}\n${body.slice(0, lineEnd === -1 ? body.length : lineEnd)}`;
  if (pitchesOf({ words: asked }) > 0) {
    return true;
  }
  return MINUTES.test(asked) && pitchesOf({ words: body }) > 0;
};
