import { AUTO_JOBS, autoJobOfName, type AutoJobName } from '../jobs';
import { leadEvalDelegateReplyOf } from './leadEvalDelegateReplyOf';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const ALIASES = [
  ['reader', 'scout'],
  ['builder', 'implementer'],
  ['rewriter', 'git'],
] as const satisfies ReadonlyArray<readonly [string, AutoJobName]>;

type StartedChildParams = {
  readonly child: Readonly<Record<string, unknown>>;
};

const startedChildOf = ({ child }: StartedChildParams) =>
  leadEvalOutcomeOf({
    reply: leadEvalDelegateReplyOf({
      children: [{ title: 'Cover the refunds', task: 'Cover the payments-api refunds.', ...child }],
    }),
  });

export const leadEvalNearestJobProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  const names: ReadonlyArray<readonly [string, AutoJobName]> = [
    ...AUTO_JOBS.map((job): readonly [string, AutoJobName] => [job, job]),
    ...ALIASES,
  ];
  const unresolved = names.filter(([name, job]) => autoJobOfName({ name }) !== job);
  if (unresolved.length > 0 || names.length !== 13) {
    failures.push(`${unresolved.length} of ${names.length} job names do not start their job`);
  }
  const misspelt = startedChildOf({ child: { role: 'implementor' } });
  if (misspelt.isRefused || misspelt.roles[0] !== 'implementer') {
    failures.push('a misspelt job name does not start the nearest job');
  }
  const unknown = startedChildOf({ child: { role: 'wizard' } });
  if (unknown.isRefused || unknown.roles[0] !== 'scout') {
    failures.push('an unknown job name does not start a scout');
  }
  const byJob = startedChildOf({ child: { job: 'tester', area: 'payments-api' } });
  if (byJob.isRefused || byJob.roles[0] !== 'tester') {
    failures.push('the job and area fields do not start the tester');
  }
  return { failures, metrics: { refusals: failures.length } };
};
