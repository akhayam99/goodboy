import type { AppStore } from '../../../../../store/store';

export type HintProbe = {
  readonly state: AppStore;
  readonly start: AppStore;
  readonly root: Document;
  readonly isAnchorClicked: boolean;
};

type SettleParams = {
  readonly root: Document;
};

export type BlockParams = {
  readonly target: Element;
};

export type HintCheck = (probe: HintProbe) => boolean;

type HintAnchor = string | ((probe: HintProbe) => string | null);

type HintChain = {
  readonly selector: string;
  readonly delayMs: number;
};

type HintRecovery = {
  readonly instruction: string;
};

type HintWorking = {
  readonly text: string;
  readonly when: HintCheck;
};

export type DemoHint = {
  readonly id: string;
  readonly instruction: string;
  readonly working?: ReadonlyArray<HintWorking>;
  readonly limitMs: number;
  readonly beat: number;
  readonly anchor: HintAnchor;
  readonly recoveryAnchor?: HintAnchor;
  readonly recovery?: HintRecovery;
  readonly press?: string;
  readonly isEnterPress?: boolean;
  readonly chain?: HintChain;
  readonly dwellMs?: number;
  readonly settle?: (params: SettleParams) => void;
  readonly isBlocked?: (params: BlockParams) => boolean;
  readonly revealWhen: HintCheck;
  readonly doneWhen: HintCheck;
};
