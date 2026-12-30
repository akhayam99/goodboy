import type { MailChatTurn } from '../../work/mailChatTypes';
import type { MailDeskBusy, MailDraft, MailSessionForm } from '../../work/mailDeskTypes';
import type { MailReader } from '../../work/mailWorkTypes';

export type DraftTextParams = { readonly text: string };

export type SessionFormParams = { readonly form: MailSessionForm | null };

export type AskParams = { readonly asked: string };

export type TurnParams = { readonly turnId: string };

export type MailDockState = {
  readonly reader: MailReader | null;
  readonly busy: MailDeskBusy | null;
  readonly error: string | null;
  readonly draft: MailDraft | null;
  readonly session: MailSessionForm | null;
  readonly turns: ReadonlyArray<MailChatTurn>;
  readonly isAnswering: boolean;
  readonly isChatOpen: boolean;
  readonly question: string;
  readonly freeLabel: string | null;
  readonly setQuestion: (params: AskParams) => void;
  readonly setDraftText: (params: DraftTextParams) => void;
  readonly setSession: (params: SessionFormParams) => void;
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
