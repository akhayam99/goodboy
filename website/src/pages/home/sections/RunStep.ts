export type RunNode = 'you' | 'lead' | 'goodboy' | 'agents' | 'branch';

export type RunStep = {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly nodes: readonly RunNode[];
  readonly path: string;
  readonly mark: { readonly x: number; readonly y: number };
};
