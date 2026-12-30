export type DockReader = { readonly label: string };

export type DockTurnStatus = 'running' | 'done' | 'failed';

export type DockCheckState = {
  readonly account: string;
  readonly status: 'offered' | DockTurnStatus;
  readonly found: string | null;
  readonly readBy: DockReader | null;
  readonly error: string | null;
};

export type DockTurnState = {
  readonly id: string;
  readonly question: string;
  readonly status: DockTurnStatus;
  readonly answer: string | null;
  readonly readBy: DockReader | null;
  readonly error: string | null;
  readonly check: DockCheckState | null;
};

export type DockAskedParams = { readonly asked: string };

export type DockTurnParams = { readonly turnId: string };

export type DockAskState = {
  readonly reader: DockReader | null;
  readonly question: string;
  readonly isAnswering: boolean;
  readonly setQuestion: (params: DockAskedParams) => void;
  readonly ask: (params: DockAskedParams) => Promise<void>;
  readonly stopAnswer: () => Promise<void>;
};

export type DockChatState = {
  readonly turns: ReadonlyArray<DockTurnState>;
  readonly isChatOpen: boolean;
  readonly toggleChat: () => void;
  readonly clearChat: () => void;
  readonly ask: (params: DockAskedParams) => Promise<void>;
  readonly checkCode: (params: DockTurnParams) => void;
  readonly stopCheck: (params: DockTurnParams) => void;
};
