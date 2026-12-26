import type { MailMessage } from '@goodboy/types';
import type { MailCheck, MailReader } from '../../work/mailWorkTypes';

export type MailDraft = {
  readonly text: string;
  readonly readBy: MailReader;
  readonly sources: string;
  readonly to: string;
  readonly message: MailMessage;
  readonly isPut: boolean;
};

export type MailSessionForm = {
  readonly goal: string;
  readonly isQuoted: boolean;
};

export type MailDockBusy = 'draft' | 'check' | 'question' | 'session' | 'job' | 'put';

export type DraftTextParams = { readonly text: string };

export type MailDockState = {
  readonly reader: MailReader | null;
  readonly busy: MailDockBusy | null;
  readonly error: string | null;
  readonly draft: MailDraft | null;
  readonly session: MailSessionForm | null;
  readonly question: string;
  readonly freeLabel: string | null;
  readonly checked: MailCheck | null;
  readonly setQuestion: (question: string) => void;
  readonly setDraftText: (params: DraftTextParams) => void;
  readonly setSession: (form: MailSessionForm | null) => void;
  readonly openSessionForm: () => void;
  readonly discard: () => void;
  readonly suggestQuestion: () => Promise<void>;
  readonly writeDraft: () => Promise<void>;
  readonly putDraft: () => Promise<void>;
  readonly check: () => Promise<void>;
  readonly openCheck: () => void;
  readonly startSession: () => Promise<void>;
  readonly runJob: () => Promise<void>;
};
