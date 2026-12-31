import { isHeldBack } from './isHeldBack';
import { wordSetOf } from './wordSetOf';
import { wordsOf } from './wordsOf';

type Params = {
  readonly text: string;
};

const WAITS = wordSetOf({
  lines: [
    'first once after check let only ok okay myself soon tomorrow tonight till provided assuming',
    'long hour hours minute minutes monday tuesday wednesday thursday friday saturday sunday',
    'dopo appena solo soltanto domani stasera stanotte purche lunedi martedi mercoledi giovedi',
    'venerdi sabato domenica despues manana lunes martes miercoles jueves viernes domingo apres',
    'seulement demain lundi mardi mercredi jeudi vendredi samedi dimanche nach nachdem nur morgen',
    'heute montag dienstag mittwoch donnerstag freitag samstag sonntag depois somente amanha',
  ],
});

const AT_AN_HOUR = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?[ap]m\b|\b(?:at|alle|um|las)\s\d/i;

export const isWaiting = ({ text }: Params): boolean => {
  const words = wordsOf({ text });
  return isHeldBack({ words }) || words.some((word) => WAITS.has(word)) || AT_AN_HOUR.test(text);
};
