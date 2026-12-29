import type { MailMessage, MailWhole } from '@goodboy/types';

type Params = {
  readonly message: MailMessage;
  readonly whole: MailWhole | null;
};

export const shownMailOf = ({ message, whole }: Params): MailMessage => {
  if (whole === null) {
    return message;
  }
  const read = [whole.formatted, whole.text].find(
    (part) => part != null && part.text.trim() !== '',
  );
  if (read == null) {
    return message;
  }
  return { ...message, ...read, linkHosts: whole.linkHosts };
};
