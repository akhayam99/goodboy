import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../../../store/store';
import { noMailReasonOf } from '../../../../mail/look/noMailReasonOf';
import { ownTextOf } from '../../../../mail/rules/ownTextOf';
import { mailOpenedOf } from '../../../../mail/view/mailOpenedOf';
import { cleanAnswerText } from '../../../../mail/work/cleanAnswerText';
import { cutText } from '../../../../../shared/utils/maskSecrets/cutText';
import { mailFactLineOf } from '../../../../mail/work/mailFactLineOf';
import { maskMailSecrets } from '../../../../../shared/utils/maskSecrets/maskMailSecrets';
import { notAvailableOf } from './notAvailableOf';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly rowHash: string;
};

export type MailRead = UntrustedRead & {
  readonly from?: string;
  readonly subject?: string;
  readonly before?: ReadonlyArray<string>;
  readonly olderLeftOut?: number;
};

const SOURCE = 'mail';
const MAX_TEXT = 1700;
const MAX_LINE = 90;
const MAX_BEFORE = 220;
const BEFORE = 2;
const NOT_READ = "That mail isn't read yet. Ask again in a moment.";

export const lookMail = ({ state, workspaceId, rowHash }: Params): MailRead => {
  const reason = noMailReasonOf({ state, workspaceId });
  const read = workspaceId === null ? undefined : state.mailLooks[workspaceId]?.reads[rowHash];
  if (reason !== null || read === undefined) {
    return notAvailableOf({ source: SOURCE, reason: reason ?? NOT_READ });
  }
  const opened = read.isOk ? mailOpenedOf({ row: { mails: read.mails } }) : null;
  if (!read.isOk || opened === null) {
    return notAvailableOf({ source: SOURCE, reason: read.isOk ? NOT_READ : read.reason });
  }
  const whole = cleanAnswerText({ text: maskMailSecrets({ text: opened.text }) });
  const text = cutText({ text: whole, max: MAX_TEXT });
  const others = read.mails.filter((mail) => mail !== opened);
  const before = others.slice(-BEFORE).map((mail) => {
    const who =
      mail.box === 'sent' ? 'The person' : mailFactLineOf({ text: mail.from.name, max: MAX_LINE });
    return `${who}: ${mailFactLineOf({ text: ownTextOf({ text: mail.text }), max: MAX_BEFORE })}`;
  });
  return {
    text,
    source: SOURCE,
    isTruncated: opened.isTextCut || text.length < whole.length,
    concluded: 'One mail',
    from: mailFactLineOf({ text: `${opened.from.name} <${opened.from.address}>`, max: MAX_LINE }),
    subject: mailFactLineOf({ text: opened.subject, max: MAX_LINE }),
    ...(before.length > 0 && { before }),
    ...(others.length > before.length && { olderLeftOut: others.length - before.length }),
  };
};
