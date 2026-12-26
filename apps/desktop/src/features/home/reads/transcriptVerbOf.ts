type Params = {
  readonly reason: 'failed' | 'no-report';
};

export const transcriptVerbOf = ({ reason }: Params): string =>
  reason === 'failed' ? 'Open the transcript' : 'Write the report';
