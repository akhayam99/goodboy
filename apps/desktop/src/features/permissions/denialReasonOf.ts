type Params = {
  readonly reason: string;
};

type LeadReason = Readonly<{
  isWrittenIn: (params: Params) => boolean;
  words: string;
}>;

const LEAD_REASONS: ReadonlyArray<LeadReason> = [
  {
    isWrittenIn: ({ reason }) => reason.startsWith('A read outside the mounts'),
    words:
      "It is outside this session's projects, so it was not read. Mount that project, or tell the Lead to go on without it.",
  },
  {
    isWrittenIn: ({ reason }) => reason.startsWith('gh api graphql is not run.'),
    words:
      'Agents read pull requests through Goodboy, so it was not run. Tell the Lead to try it that way.',
  },
  {
    isWrittenIn: ({ reason }) => reason.includes('grants cover it, so it was not run'),
    words:
      'This agent may run it, but the work went on first, so it was not run. Tell the Lead to try it again.',
  },
];

export const denialReasonOf = ({ reason }: Params): string =>
  LEAD_REASONS.find(({ isWrittenIn }) => isWrittenIn({ reason }))?.words ?? reason;
