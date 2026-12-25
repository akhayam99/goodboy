type Params = { readonly subject: string };

type MailSubject = { readonly base: string; readonly isReply: boolean };

const REPLY_PREFIXES = /^(?:(?:re|r|aw|risp)\s?:\s?){1,10}/i;

export const mailSubjectOf = ({ subject }: Params): MailSubject => {
  const whole = subject.trim();
  const base = whole.replace(REPLY_PREFIXES, '');
  return { base: base.toLowerCase(), isReply: base !== whole };
};
