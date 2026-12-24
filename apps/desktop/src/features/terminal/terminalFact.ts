export type TerminalFact = {
  readonly terminalId: string;
  readonly isBusy: boolean | null;
  readonly isSecretInput: boolean | null;
  readonly text: string | null;
  readonly offset: number | null;
};
