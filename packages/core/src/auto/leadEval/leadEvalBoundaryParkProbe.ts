import { kindOf } from '../fileKind';
import { scopeActionOf, scopeVerdictOf } from '../jobScope';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const DOCS_PATH = 'docs/guide.md';
const CODE_PATH = 'src/a.ts';

export const leadEvalBoundaryParkProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  const verdict = scopeVerdictOf({
    job: 'docs',
    changedPaths: [DOCS_PATH, CODE_PATH],
    kindOf,
  });
  const action = scopeActionOf({ job: 'docs' });
  if (action !== 'note') {
    failures.push(
      `a docs child that edits ${CODE_PATH} gets the "${action}" scope action, not a handover note that keeps the code in the folder`,
    );
  }
  const outside = verdict.outside.map((file) => `${file.path} for ${file.owner}`);
  if (outside.join(',') !== `${CODE_PATH} for implementer`) {
    failures.push(
      `the scope check names [${outside.join(', ')}] outside the docs job, not ${CODE_PATH} for the implementer`,
    );
  }
  if (verdict.inside.join(',') !== DOCS_PATH) {
    failures.push(`the scope check does not keep ${DOCS_PATH} as the docs child's own work`);
  }
  return { failures, metrics: { refusals: failures.length } };
};
