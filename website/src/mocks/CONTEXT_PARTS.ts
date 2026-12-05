export type ContextPart = {
  readonly key: 'goal' | 'decisions' | 'summary' | 'explanations';
  readonly label: string;
  readonly before: string;
  readonly after: string;
  readonly isWritten: boolean;
  readonly isSent: boolean;
};

export const CONTEXT_PARTS: ReadonlyArray<ContextPart> = [
  { key: 'goal', label: 'Goal', before: '', after: '', isWritten: false, isSent: true },
  { key: 'decisions', label: 'Decisions', before: '6', after: '7', isWritten: true, isSent: true },
  {
    key: 'summary',
    label: 'Summary',
    before: '3 next',
    after: '2 next',
    isWritten: true,
    isSent: true,
  },
  {
    key: 'explanations',
    label: 'Explanations',
    before: '2',
    after: '2',
    isWritten: false,
    isSent: false,
  },
];
