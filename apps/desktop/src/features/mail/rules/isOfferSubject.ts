import { MAIL_CODE_WORDS } from './MAIL_CODE_WORDS';
import { MAIL_DISCOUNT_WORDS } from './MAIL_DISCOUNT_WORDS';
import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';

type Params = {
  readonly subject: string;
  readonly text: string;
};

const PLAIN_CODE = /(?<!\p{L})(?:your (?:[\w-]{1,40} ){0,3}code|tuo codice)(?!\p{L})/giu;
const KEY_CODE =
  /(?<!\p{L})(?:pin|tan|passcode|activation|recovery|backup|unlock|account|invit\p{L}{0,6})(?!\p{L})/iu;
const REACH = 600;

export const isOfferSubject = ({ subject, text }: Params): boolean => {
  const near = `${subject}\n${text.slice(0, REACH)}`;
  return (
    MAIL_DISCOUNT_WORDS.test(near) &&
    !MAIL_CODE_WORDS.named.test(near) &&
    !MAIL_CODE_WORDS.weak.test(near) &&
    !KEY_CODE.test(subject) &&
    !MAIL_SECRET_WORDS.named.test(subject.replace(PLAIN_CODE, ' '))
  );
};
