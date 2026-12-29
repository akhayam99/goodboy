import type { MailMessage } from '@goodboy/types';
import type { MailChatTurn } from '../../work/mailChatTypes';
import type { MailReader } from '../../work/mailWorkTypes';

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

export type MailDockBusy = 'draft' | 'session' | 'job' | 'put';

export type DraftTextParams = { readonly text: string };

export type AskParams = { readonly asked: string };

export type TurnParams = { readonly turnId: string };

export type MailDockState = {
  readonly reader: MailReader | null;
  readonly busy: MailDockBusy | null;
  readonly error: string | null;
  readonly draft: MailDraft | null;
  readonly session: MailSessionForm | null;
  readonly turns: ReadonlyArray<MailChatTurn>;
  readonly isAnswering: boolean;
  readonly isChatOpen: boolean;
  readonly question: string;
  readonly freeLabel: string | null;
  readonly setQuestion: (question: string) => void;
  readonly setDraftText: (params: DraftTextParams) => void;
  readonly setSession: (form: MailSessionForm | null) => void;
  readonly openSessionForm: () => void;
  readonly discard: () => void;
  readonly ask: (params: AskParams) => Promise<void>;
  readonly stopAnswer: () => Promise<void>;
  readonly toggleChat: () => void;
  readonly clearChat: () => void;
  readonly checkCode: (params: TurnParams) => void;
  readonly stopCheck: (params: TurnParams) => void;
  readonly writeDraft: () => Promise<void>;
  readonly putDraft: () => Promise<void>;
  readonly startSession: () => Promise<void>;
  readonly runJob: () => Promise<void>;
};
