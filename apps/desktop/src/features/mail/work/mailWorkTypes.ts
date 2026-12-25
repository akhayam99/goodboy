import type {
  CalendarEvent,
  MailMessage,
  ProjectId,
  ProviderId,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import type { MailViewRow } from '../view/mailViewTypes';

export type MailWorkResult<T> =
  ({ readonly isOk: true } & T) | { readonly isOk: false; readonly message: string };

export type MailReader = {
  readonly providerId: ProviderId;
  readonly label: string;
};

export type MailReplyDraftParams = {
  readonly workspaceId: WorkspaceId;
  readonly message: MailMessage;
  readonly finding: string | null;
  readonly freeTime: string | null;
  readonly onReader?: (reader: MailReader) => void;
};

export type MailReplyDraft = MailWorkResult<{
  readonly text: string;
  readonly readBy: MailReader;
}>;

export type MailReaderParams = { readonly workspaceId: WorkspaceId };

export type MailQuestionParams = {
  readonly workspaceId: WorkspaceId;
  readonly message: MailMessage;
};

export type MailQuestion = MailWorkResult<{
  readonly question: string;
  readonly projectId: ProjectId | null;
}>;

export type StartMailCheckParams = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly projectId: ProjectId | null;
  readonly question: string;
};

export type MailSessionStarted = MailWorkResult<{ readonly sessionId: SessionId }>;

export type MailFreeTimeParams = {
  readonly message: MailMessage;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly now: number;
};

export type MailFreeTime = {
  readonly label: string;
  readonly from: number;
  readonly to: number;
  readonly isFree: boolean;
} | null;

export type StartMailSessionParams = {
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly goal: string;
  readonly message: MailMessage;
  readonly isQuoted: boolean;
};

export type MailRowWorkParams = {
  readonly workspaceId: WorkspaceId;
  readonly row: MailViewRow;
};

export type AddMailToListParams = MailRowWorkParams & { readonly dueAt: number | null };

export type MailListAdded = MailWorkResult<{ readonly undo: () => Promise<boolean> }>;

export type MaskMailSecretsParams = { readonly text: string };

export type MailReplyDraftOf = (params: MailReplyDraftParams) => Promise<MailReplyDraft>;

export type MailReaderOf = (params: MailReaderParams) => MailReader | null;

export type MailQuestionOf = (params: MailQuestionParams) => Promise<MailQuestion>;

export type StartMailCheck = (params: StartMailCheckParams) => Promise<MailSessionStarted>;

export type MailFreeTimeOf = (params: MailFreeTimeParams) => MailFreeTime;

export type StartMailSession = (params: StartMailSessionParams) => Promise<MailSessionStarted>;

export type OpenMailReview = (params: MailRowWorkParams) => Promise<MailWorkResult<object>>;

export type AddMailToList = (params: AddMailToListParams) => Promise<MailListAdded>;

export type MaskMailSecrets = (params: MaskMailSecretsParams) => string;
