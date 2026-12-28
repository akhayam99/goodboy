import type { MailboxKind } from './mailboxKind';

type Params = {
  readonly mailbox: MailboxKind;
  readonly typed: string;
};

export type MailPasswordShape = Readonly<{
  password: string;
  isWhole: boolean;
  hint: string | null;
}>;

const LENGTH = 16;

export const mailPasswordShapeOf = ({ mailbox, typed }: Params): MailPasswordShape => {
  if (mailbox === 'other') {
    return { password: typed, isWhole: false, hint: null };
  }
  const password = typed.replace(/\s/g, '');
  const counted = mailbox === 'icloud' ? password.replaceAll('-', '') : password;
  const isLetters = mailbox === 'gmail' || mailbox === 'icloud';
  const unit = isLetters ? 'letters' : 'characters';
  const isOfShape = isLetters ? /^[a-z]*$/i.test(counted) : /^[a-z0-9]*$/i.test(counted);
  if (counted === '') {
    return { password, isWhole: false, hint: null };
  }
  if (!isOfShape || counted.length > LENGTH) {
    return { password, isWhole: false, hint: `An app password has ${LENGTH} ${unit}.` };
  }
  return {
    password,
    isWhole: counted.length === LENGTH,
    hint: `${counted.length} of ${LENGTH} ${unit}`,
  };
};
