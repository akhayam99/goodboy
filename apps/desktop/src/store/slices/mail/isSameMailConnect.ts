import type { MailConnectDraft } from './state';

type Params = {
  readonly started: MailConnectDraft | undefined;
  readonly held: MailConnectDraft | undefined;
};

export const isSameMailConnect = ({ started, held }: Params): boolean =>
  started?.address === held?.address &&
  started?.mailbox === held?.mailbox &&
  started?.host === held?.host;
