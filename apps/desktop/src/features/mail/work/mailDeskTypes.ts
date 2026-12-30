import type { MailAccountId, MailMessage } from '@goodboy/types';
import type { MailReader } from './mailWorkTypes';

export type MailDraft = {
  readonly text: string;
  readonly readBy: MailReader;
  readonly sources: string;
  readonly to: string;
  readonly message: MailMessage;
  readonly isPut: boolean;
  readonly isEdited: boolean;
};

export type MailSessionForm = {
  readonly goal: string;
  readonly isQuoted: boolean;
};

export type MailDeskBusy = 'draft' | 'session' | 'job' | 'put';

export type MailDesk = {
  readonly accountIds: ReadonlyArray<MailAccountId>;
  readonly question: string;
  readonly draft: MailDraft | null;
  readonly session: MailSessionForm | null;
  readonly busy: MailDeskBusy | null;
  readonly runId: string | null;
  readonly error: string | null;
};

type ChangeParams = { readonly desk: MailDesk };

export type MailDeskChange = (params: ChangeParams) => Partial<MailDesk> | null;
