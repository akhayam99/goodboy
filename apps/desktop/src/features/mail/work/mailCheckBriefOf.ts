type Params = { readonly question: string };

export const mailCheckBriefOf = ({ question }: Params): string =>
  [
    'Check this question in the code of this session and answer it.',
    'Read only: change no file and run nothing that writes.',
    'End with one line that starts with "Answer:" and says what the code shows, in at most three sentences.',
    '',
    `Question: ${question}`,
  ].join('\n');
