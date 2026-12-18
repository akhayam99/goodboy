import { AUTO_JOBS, JOBS, type AutoJobName, type AutoPermissionSet } from './jobs';
import { autoJobOf, type AutoDelegationRole } from './roles';

export const AUTO_CAPABILITIES = [
  'readFiles',
  'search',
  'readCommands',
  'editFiles',
  'runChecks',
  'commit',
  'pushBranch',
  'writeToHost',
  'merge',
  'retargetPullRequest',
  'closePullRequest',
  'deleteRemoteBranch',
] as const;

export type AutoCapability = (typeof AUTO_CAPABILITIES)[number];

const READ: ReadonlyArray<AutoCapability> = ['readFiles', 'search', 'readCommands', 'runChecks'];

export const AUTO_SET_CAPABILITIES = {
  read: READ,
  text: [...READ, 'writeToHost'],
  write: [...READ, 'editFiles', 'commit', 'pushBranch'],
  history: [
    ...READ,
    'commit',
    'pushBranch',
    'retargetPullRequest',
    'closePullRequest',
    'deleteRemoteBranch',
  ],
} as const satisfies Readonly<Record<AutoPermissionSet, ReadonlyArray<AutoCapability>>>;

type JobParams = {
  readonly job: AutoJobName;
};

export const jobCapabilitiesOf = ({ job }: JobParams): ReadonlyArray<AutoCapability> =>
  AUTO_SET_CAPABILITIES[JOBS[job].set];

type RoleParams = {
  readonly role: AutoDelegationRole;
};

type CapabilityParams = {
  readonly capability: AutoCapability;
};

type RoleCapabilityParams = RoleParams & CapabilityParams;

export const roleHasCapability = ({ role, capability }: RoleCapabilityParams): boolean =>
  jobCapabilitiesOf({ job: autoJobOf({ role }) }).some((granted) => granted === capability);

export const rolesWithCapabilityOf = ({
  capability,
}: CapabilityParams): ReadonlyArray<AutoJobName> =>
  AUTO_JOBS.filter((job) => jobCapabilitiesOf({ job }).some((granted) => granted === capability));
