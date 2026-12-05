type TitleParams = {
  readonly title: string;
};

export const PICK_LEAD_COPY = {
  groupLabel: 'Send what you picked to the Lead',
  label: 'Note for the Lead',
  placeholder: 'What should change?',
  defaultAsk: 'Look at what I picked on the page.',
  attachNote: 'Files go with the message',
  newLead: 'To a new Lead',
  chooseLabel: 'Send to the Lead of',
  to: ({ title }: TitleParams) => (title === '' ? 'To the Lead' : `To the Lead of ${title}`),
} as const;
