import type { LaunchSpec } from '../../inbox/launchSpecFor';

type Params = {
  readonly spec: LaunchSpec;
  readonly analysis: string;
  readonly permalink: string | null;
};

export const bugSessionSpecOf = ({ spec, analysis, permalink }: Params): LaunchSpec => ({
  ...spec,
  goalSeed: [
    spec.goalSeed,
    analysis,
    ...(permalink === null ? [] : [`The thread: ${permalink}`]),
  ].join('\n\n'),
  briefSource: null,
});
