export type DemoStep = {
  readonly id: string;
  readonly groupId: string;
  readonly groupTitle: string;
  readonly tick: string;
  readonly copy: string;
  readonly instruction: string;
  readonly result: string;
  readonly isLastOfGroup: boolean;
};
