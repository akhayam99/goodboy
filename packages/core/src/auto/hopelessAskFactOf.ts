import { askedCommandOf } from '../permissions/askedCommandOf';
import { commandToolOf } from '../permissions/commandToolOf';
import { toolClassOf } from '../permissions/permissionActionPatterns';
import { bashGrantMatches } from './bashGrantMatches';
import { childAskVerdictOf } from './childAskVerdictOf';
import type { AutoJobName } from './jobs';
import { roleToolFlagsOf, type RoleToolFlags } from './roleToolFlags';
import { shellPartsOf } from './shellPartsOf';

type Params = {
  readonly job: AutoJobName | null;
  readonly toolName: string;
  readonly input: unknown;
  readonly mountRoots: ReadonlyArray<string>;
  readonly isWindows: boolean;
};

type PartParams = {
  readonly part: string;
  readonly flags: RoleToolFlags;
};

const BRANCH_VERBS: ReadonlyArray<string> = ['fork', 'switch', 'attach'];

const isDenied = ({ part, flags }: PartParams): boolean =>
  flags.denied.some((grant) => bashGrantMatches({ grant, command: part }));

const isStopped = ({ part, flags }: PartParams): boolean =>
  isDenied({ part, flags }) ||
  (flags.isGrantOnly && !flags.allowed.some((grant) => bashGrantMatches({ grant, command: part })));

export const hopelessAskFactOf = ({
  job,
  toolName,
  input,
  mountRoots,
  isWindows,
}: Params): string | null => {
  if (job === null || toolClassOf({ toolName, isWindows }) === 'read') {
    return null;
  }
  const flags = roleToolFlagsOf({ role: job, mountRoots, isWindows });
  const shell = commandToolOf({ toolName, isWindows })?.shell ?? null;
  if (flags.isGrantOnly && shell !== 'bash') {
    return `The ${job} job does not have ${toolName}. Give that part to the job that has it.`;
  }
  if (shell === null) {
    return null;
  }
  const verdict = childAskVerdictOf({ job, toolName, input, mountRoots, isWindows });
  if (verdict.kind === 'bridge' || verdict.kind === 'row') {
    return verdict.fact;
  }
  const command = askedCommandOf({ toolName, input, isWindows });
  if (command === null) {
    return null;
  }
  const parts = shellPartsOf({ command });
  const part = parts.find((candidate) => isStopped({ part: candidate, flags }));
  if (part === undefined) {
    return flags.isGrantOnly
      ? `The ${job} job may run every part of it, but not in one line. Continue the agent and tell it to run one command at a time.`
      : null;
  }
  if (BRANCH_VERBS.some((verb) => part.includes(` query mount ${verb}`))) {
    return 'An agent never opens or moves a folder. Send a mount block with the project and the branch: the app opens the folder.';
  }
  return `The ${job} job may not run this part: \`${part}\`. Continue the agent without it, or give that part to the job that has it.`;
};
