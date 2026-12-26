export type DemoStep = {
  readonly id: string;
  readonly groupId: string;
  readonly groupTitle: string;
  readonly tick: string;
  readonly instruction: string;
  readonly word: string | null;
  readonly limitMs: number;
  readonly number: number;
  readonly total: number;
  readonly isLastOfGroup: boolean;
};
