import type { ProviderRunId } from './ids';

export type BrowserStepWhat =
  | 'open'
  | 'follow'
  | 'click'
  | 'type'
  | 'empty'
  | 'choose'
  | 'enter'
  | 'scroll'
  | 'read'
  | 'attach';

export type BrowserStepOutcome = 'done' | 'failed' | 'refused' | 'ended';

export type BrowserStepReason =
  | 'gone'
  | 'changed'
  | 'moved'
  | 'covered'
  | 'notTypable'
  | 'focusMoved'
  | 'noOption'
  | 'slow'
  | 'signIn'
  | 'away'
  | 'never'
  | 'fileRefused'
  | 'noFileField'
  | 'notFileField'
  | 'oneFileOnly'
  | 'noAnswer'
  | 'disabled'
  | 'uploadFailed'
  | 'uploadUnfinished'
  | 'fileTurnedDown'
  | 'stillUploading'
  | 'nothingNew';

export type BrowserStepFacts = {
  readonly stepId: string;
  readonly site: string;
  readonly what: BrowserStepWhat;
  readonly label: string | null;
  readonly option: string | null;
  readonly characters: number | null;
  readonly lines: number | null;
  readonly files: ReadonlyArray<string>;
  readonly isSave: boolean;
  readonly outcome: BrowserStepOutcome;
  readonly reason: BrowserStepReason | null;
  readonly startedAt: number;
};

export type BrowserStep = BrowserStepFacts & {
  readonly runId: ProviderRunId | null;
  readonly at: number;
};
