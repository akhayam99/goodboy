type Params = {
  readonly reason: string;
};

type LeadReason = Readonly<{
  mark: RegExp;
  words: string;
}>;

const LEAD_REASONS: ReadonlyArray<LeadReason> = [
  {
    mark: /^A read outside the mounts/,
    words:
      "It is outside this session's projects, so it wasn't read. Mount that project, or tell the Lead to go on without it.",
  },
  {
    mark: /^gh api graphql is not run/,
    words:
      "Agents read pull requests through Goodboy, so it wasn't run. Tell the Lead to try it that way.",
  },
  {
    mark: /grants cover it, so it was not run/,
    words:
      "This agent may run it, but the work went on first, so it wasn't run. Tell the Lead to try it again.",
  },
];

export const denialReasonOf = ({ reason }: Params): string =>
  LEAD_REASONS.find(({ mark }) => mark.test(reason))?.words ?? reason;
