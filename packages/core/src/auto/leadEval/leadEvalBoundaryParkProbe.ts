import { existsSync } from 'node:fs';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const SCOPE_FILES = ['../jobScope.ts', '../fileKind.ts'] as const;

export const leadEvalBoundaryParkProbe = (): LeadEvalProbeResult => {
  const missing = SCOPE_FILES.filter((file) => !existsSync(new URL(file, import.meta.url)));
  const failures =
    missing.length === 0
      ? []
      : [
          `no scope check: ${missing.map((file) => file.slice(3)).join(' and ')} missing, so a docs child that edits src/a.ts on a flagless CLI ends failed and keeps the code`,
        ];
  return { failures, metrics: { refusals: missing.length } };
};
