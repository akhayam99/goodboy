import type { AutoMergeNow } from '@goodboy/core/review-source';
import type { RangeCommit } from '../../../../features/worktree/rangeCommit';
import type {
  ReadRunChangesParams,
  RunChanges,
  SessionChanges,
  TaskPlaces,
} from '../mount/placePorts';
import { folderPlaceIdOf, isPullRequestLive } from '@goodboy/core/auto';
import type {
  CheckReport,
  HostActionOutcome,
  KnownPullRequest,
  MountSnapshot,
  PickableMount,
  RemoteRead,
} from '@goodboy/core/auto';
import type { ProviderAvailabilityState, ProviderFailureClass } from '@goodboy/core/providers';
import { brandId, type ProjectId, type ProviderId } from '@goodboy/types';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import type {
  AgentGrant,
  AskToSignInParams,
  NoteAgentMovedParams,
  OfferBrowserStartParams,
  ReadLentTabParams,
  SiteAnswer,
  ReportProviderFailureParams,
  ApplyLeadEditOutcome,
  ApplyLeadEditParams,
  NoteLeadEditParams,
  AutoCheckScript,
  AutoPorts,
  BrowserAskRead,
  BrowserTabParams,
  CancelRunOutcome,
  CancelRunParams,
  QueueChildMessageParams,
  ChildStartOutcome,
  DeliveryRun,
  EnsureChildAgentParams,
  BranchFactsParts,
  ForkBranchOutcome,
  ForkBranchParams,
  MountProjectOutcome,
  MountProjectParams,
  MountTaskFoldersParams,
  AttachMountParams,
  AttachMountOutcome,
  ListChecksParams,
  PerformHostActionParams,
  PublishScribeParams,
  AutoMergeTargetParams,
  TurnOnAutoMergeOutcome,
  TurnOnAutoMergeParams,
  PushBranchOutcome,
  PushBranchParams,
  ReadBranchFactsParams,
  ReadCommittedFilesParams,
  ReadHostChangesParams,
  IsAncestorParams,
  ReadOwnPatchParams,
  ReadRemoteHeadParams,
  NoteApprovalParams,
  RetireAsksParams,
  DeniedAsk,
  RefreshSessionArtifactsParams,
  RestoreBackupOutcome,
  RestoreBackupParams,
  RoutingOutcome,
  RoutingRequest,
  RunCheckParams,
  RunOutcome,
  ScribePublication,
  StartAutoTurnParams,
  StartChildTurnParams,
  TurnStartOutcome,
} from '../ports';
import { WORLD_RUN, WORLD_TREE } from './autoWorld';

const MARKED_STATE: Readonly<Record<ProviderFailureClass, ProviderAvailabilityState>> = {
  authentication: 'signed-out',
  usage_limit: 'quota',
  rate_limit: 'rate-limited',
  unreachable: 'down',
};

type SetBrowserParams = Readonly<{
  canWork?: boolean;
  lent?: Readonly<Record<string, string>>;
  lastActAt?: number | null;
  isCovered?: boolean;
  answers?: ReadonlyArray<SiteAnswer> | null;
  ask?: BrowserAskRead;
}>;

type SetAvailabilityParams = Readonly<{
  provider: ProviderId;
  state: ProviderAvailabilityState;
}>;

type CreateBackupParams = Parameters<AutoPorts['createBackup']>[0];

export const LEDGER_MOUNT: PickableMount = {
  id: 'mount-ledger-core',
  mountName: 'ledger-core',
  branch: 'ak/ledger-export',
  projectId: 'project-ledger-core',
  worktreePath: '/work/harborline/ledger-core',
  revision: 3,
  isAttached: true,
  diskState: 'present',
};

export const HARBORLINE_PLACE: PickableMount = {
  id: folderPlaceIdOf({ projectId: brandId<ProjectId>({ value: 'project-harborline' }) }),
  mountName: 'harborline',
  branch: '',
  projectId: 'project-harborline',
  worktreePath: '/work/harborline-site',
  revision: 0,
  isAttached: true,
  diskState: 'present',
  setupFact: null,
};

export const NOTIFY_MOUNT: PickableMount = {
  id: 'mount-notify-relay',
  mountName: 'notify-relay',
  branch: 'ak/notify-queue',
  projectId: 'project-notify-relay',
  worktreePath: '/work/harborline/notify-relay',
  revision: 5,
  isAttached: true,
  diskState: 'present',
};

export const GITLAB_MOUNT: PickableMount = {
  id: 'mount-payments-api',
  mountName: 'payments-api',
  branch: 'ak/payments-retry',
  projectId: 'project-payments-api',
  worktreePath: '/work/harborline/payments-api',
  revision: 2,
  isAttached: true,
  diskState: 'present',
};

export const BITBUCKET_MOUNT: PickableMount = {
  id: 'mount-acme-billing',
  mountName: 'acme-billing',
  branch: 'ak/acme-invoices',
  projectId: 'project-acme-billing',
  worktreePath: '/work/harborline/acme-billing',
  revision: 4,
  isAttached: true,
  diskState: 'present',
};

export const WORLD_GRANT: AgentGrant = {
  agentId: AUTO_SEED_ROOT,
  treeId: WORLD_TREE,
  generation: 1,
  workspaceId: 'workspace-harborline',
  sessionId: AUTO_SEED_SESSION,
  runId: WORLD_RUN,
};

export const READY_ROUTING: RoutingOutcome = {
  kind: 'ready',
  provider: 'anthropic',
  model: 'sonnet',
  effort: 'medium',
  reason: 'a standard change fits a mid tier model',
  proposal: 'none',
};

export const CLEAN_SNAPSHOT: MountSnapshot = { head: 'abc123', entries: [], isPartial: false };

export const CLEAN_FACTS: BranchFactsParts = {
  commits: { kind: 'ok', value: [{ sha: 'abc123def', subject: 'feat: export the ledger' }] },
  request: {
    kind: 'ok',
    value: {
      host: 'github',
      number: 421,
      title: 'Export the ledger',
      url: 'https://github.com/harborline/ledger-core/pull/421',
      state: 'open',
      isDraft: false,
      baseBranch: 'main',
      headBranch: 'ak/ledger-export',
      headSha: 'abc123def',
      checksWord: '1 passed',
    },
  },
  threads: {
    kind: 'ok',
    value: [
      { author: 'northwind-dev', path: 'src/export.ts', body: 'rename it', isResolved: false },
    ],
  },
  checks: { kind: 'ok', value: [{ name: 'ci', conclusion: 'success' }] },
};

export type FakePorts = AutoPorts &
  Readonly<{
    autoTurns: Array<StartAutoTurnParams>;
    childTurns: Array<StartChildTurnParams>;
    ensuredChildren: Array<EnsureChildAgentParams>;
    refreshes: Array<RefreshSessionArtifactsParams>;
    approvalNotes: Array<NoteApprovalParams>;
    retiredAsks: Array<RetireAsksParams>;
    deniedCallsByRun: Record<string, ReadonlyArray<string>>;
    deniedAsks: Array<DeniedAsk>;
    openAsks: Record<string, ReadonlyArray<string>>;
    leadEditCalls: Array<ApplyLeadEditParams>;
    leadEditNotes: Array<NoteLeadEditParams>;
    setLeadEditOutcome: (outcome: ApplyLeadEditOutcome) => void;
    mountProjectCalls: Array<MountProjectParams>;
    taskFolderCalls: Array<MountTaskFoldersParams>;
    setTaskPlaces: (next: TaskPlaces) => void;
    runChangeReads: Array<ReadRunChangesParams>;
    setRunChanges: (next: RunChanges) => void;
    setSessionChanges: (next: SessionChanges) => void;
    attachMountCalls: Array<AttachMountParams>;
    setAttachMountOutcome: (outcome: AttachMountOutcome) => void;
    setMountProjectOutcome: (outcome: MountProjectOutcome) => void;
    forkBranchCalls: Array<ForkBranchParams>;
    setForkBranchOutcome: (outcome: Exclude<ForkBranchOutcome, { kind: 'forked' }> | null) => void;
    setMountWait: (wait: Promise<string | null>) => void;
    cancels: Array<CancelRunParams>;
    childMessages: Array<QueueChildMessageParams>;
    setChildMessageSink: (
      sink: ((params: QueueChildMessageParams) => Promise<void>) | null,
    ) => void;
    liveRuns: Set<string>;
    runOutcomes: Map<string, RunOutcome>;
    deliveries: Map<string, DeliveryRun>;
    setMounts: (mounts: ReadonlyArray<PickableMount>) => void;
    setRouting: (routing: RoutingOutcome | ((request: RoutingRequest) => RoutingOutcome)) => void;
    routingRequests: Array<RoutingRequest>;
    providerFailures: Array<ReportProviderFailureParams>;
    signInAsks: Array<AskToSignInParams>;
    agentMoves: Array<NoteAgentMovedParams>;
    setProviderAvailability: (params: SetAvailabilityParams) => void;
    setBrowser: (params: SetBrowserParams) => void;
    browserStarts: Array<OfferBrowserStartParams>;
    refusedSites: Array<ReadLentTabParams>;
    droppedAsks: Array<BrowserTabParams>;
    setPlanApproval: (isRequired: boolean) => void;
    setAutoTurnOutcome: (outcome: TurnStartOutcome | null) => void;
    setAutoTurnFailure: (error: Error | null) => void;
    setAutoTurnHang: (mode: 'none' | 'before_register' | 'after_register') => void;
    setChildOutcome: (outcome: ChildStartOutcome | null) => void;
    setSnapshots: (path: string, snapshots: ReadonlyArray<MountSnapshot | null>) => void;
    factReads: Array<ReadBranchFactsParams>;
    setBranchFacts: (mountId: string, parts: BranchFactsParts | Error | 'hang') => void;
    setKnownPullRequest: (mountId: string, pullRequest: KnownPullRequest | null) => void;
    remoteReads: Array<ReadRemoteHeadParams>;
    setRemoteReads: (path: string, reads: ReadonlyArray<RemoteRead>) => void;
    committedReads: Array<ReadCommittedFilesParams>;
    setCommittedFiles: (path: string, files: ReadonlyArray<string> | Error) => void;
    ancestryReads: Array<IsAncestorParams>;
    setAncestry: (path: string, isAncestor: boolean | Error) => void;
    setCommitRange: (
      path: string,
      base: string,
      head: string,
      commits: ReadonlyArray<RangeCommit> | Error,
    ) => void;
    ownReads: Array<ReadOwnPatchParams>;
    setOwnPatch: (path: string, head: string, patch: string | Error) => void;
    hostReads: Array<ReadHostChangesParams>;
    setHostChanges: (path: string, files: ReadonlyArray<string> | Error) => void;
    setPatch: (path: string, patch: string) => void;
    setReviewPatch: (path: string, patch: string | null) => void;
    checkRuns: Array<RunCheckParams>;
    checkLists: Array<ListChecksParams>;
    setChecks: (checks: ReadonlyArray<AutoCheckScript>) => void;
    setMissingChecks: (names: ReadonlyArray<string>) => void;
    setCheckResult: (id: string, result: CheckReport['status'] | Error) => void;
    setCheckGate: (gate: Promise<void> | null) => void;
    setCancelOutcome: (outcome: CancelRunOutcome, agentId?: string) => void;
    setCancelSink: (sink: ((params: CancelRunParams) => Promise<void>) | null) => void;
    setEnsureFailure: (error: Error | null) => void;
    publications: Array<PublishScribeParams>;
    hostActions: ReadonlyArray<PerformHostActionParams>;
    setHostActionOutcome: (next: (params: PerformHostActionParams) => HostActionOutcome) => void;
    autoMerges: Array<TurnOnAutoMergeParams>;
    setAutoMergeOutcome: (next: TurnOnAutoMergeOutcome | Error) => void;
    setAutoMergeRefusal: (next: string | null) => void;
    autoMergesOff: Array<AutoMergeTargetParams>;
    autoMergeNow: () => AutoMergeNow;
    setAutoMergeNow: (next: Partial<AutoMergeNow>) => void;
    setAutoMergeReadFailure: (next: Error | null) => void;
    setPublications: (next: ReadonlyArray<ScribePublication>) => void;
    pushes: Array<PushBranchParams>;
    setPushOutcomes: (next: ReadonlyArray<PushBranchOutcome | Error>) => void;
    backups: Array<CreateBackupParams>;
    setBackupFailure: (error: Error | null) => void;
    restores: Array<RestoreBackupParams>;
    setRestoreOutcome: (outcome: RestoreBackupOutcome) => void;
  }>;

export const OPENED_PR: ScribePublication = {
  kind: 'opened',
  number: 421,
  url: 'https://github.com/harborline/ledger-core/pull/421',
};

type FakePortsParams = {
  readonly idPrefix?: string;
  readonly deliveries?: Map<string, DeliveryRun>;
  readonly liveRuns?: Set<string>;
  readonly runOutcomes?: Map<string, RunOutcome>;
};

export const makeFakePorts = ({
  idPrefix = 'id',
  deliveries = new Map<string, DeliveryRun>(),
  liveRuns = new Set<string>(),
  runOutcomes = new Map<string, RunOutcome>(),
}: FakePortsParams = {}): FakePorts => {
  let counter = 0;
  let mounts: ReadonlyArray<PickableMount> = [LEDGER_MOUNT, NOTIFY_MOUNT];
  let routing: RoutingOutcome | ((request: RoutingRequest) => RoutingOutcome) = READY_ROUTING;
  const routingRequests: Array<RoutingRequest> = [];
  const providerFailures: Array<ReportProviderFailureParams> = [];
  const signInAsks: Array<AskToSignInParams> = [];
  const agentMoves: Array<NoteAgentMovedParams> = [];
  const availability = new Map<string, ProviderAvailabilityState>();
  let browser: Required<SetBrowserParams> = {
    canWork: true,
    lent: {},
    lastActAt: null,
    isCovered: false,
    answers: [],
    ask: { kind: 'none' },
  };
  const droppedAsks: Array<BrowserTabParams> = [];
  const browserStarts: Array<OfferBrowserStartParams> = [];
  const refusedSites: Array<ReadLentTabParams> = [];
  let isApprovalRequired = true;
  let forcedOutcome: TurnStartOutcome | null = null;
  let forcedChildOutcome: ChildStartOutcome | null = null;
  let failure: Error | null = null;
  let hangMode: 'none' | 'before_register' | 'after_register' = 'none';
  let ensureFailure: Error | null = null;
  let mountProjectOutcome: MountProjectOutcome = { kind: 'unknown' };
  const mountProjectCalls: Array<MountProjectParams> = [];
  const taskFolderCalls: Array<MountTaskFoldersParams> = [];
  const runChangeReads: Array<ReadRunChangesParams> = [];
  let runChanges: RunChanges = { kind: 'saved', files: [], patch: null };
  let sessionChanges: SessionChanges = { kind: 'read', files: [] };
  let taskPlaces: TaskPlaces = {
    namedPlaceIds: [],
    isRepositoryNamed: false,
    hasRepositories: true,
  };
  const forkBranchCalls: Array<ForkBranchParams> = [];
  let forkBranchOutcome: Exclude<ForkBranchOutcome, { kind: 'forked' }> | null = null;
  let mountWait: Promise<string | null> = Promise.resolve(null);
  const attachMountCalls: Array<AttachMountParams> = [];
  let attachMountOutcome: AttachMountOutcome = { kind: 'attached' };
  let cancelOutcome: CancelRunOutcome = { outcome: 'exited' };
  const cancelOutcomes = new Map<string, CancelRunOutcome>();
  const snapshots = new Map<string, Array<MountSnapshot | null>>();
  const remoteQueues = new Map<string, Array<RemoteRead>>();
  const remoteReads: Array<ReadRemoteHeadParams> = [];
  const factReads: Array<ReadBranchFactsParams> = [];
  const branchFacts = new Map<string, BranchFactsParts | Error | 'hang'>();
  const knownPullRequests = new Map<string, KnownPullRequest | null>();
  const committedFiles = new Map<string, ReadonlyArray<string> | Error>();
  const ancestryReads: Array<IsAncestorParams> = [];
  const ancestry = new Map<string, boolean | Error>();
  const commitRanges = new Map<string, ReadonlyArray<RangeCommit> | Error>();
  const ownReads: Array<ReadOwnPatchParams> = [];
  const ownPatches = new Map<string, string | Error>();
  const committedReads: Array<ReadCommittedFilesParams> = [];
  const hostChanges = new Map<string, ReadonlyArray<string> | Error>();
  const committedPatches = new Map<string, string>();
  const reviewPatches = new Map<string, string | null>();
  const hostReads: Array<ReadHostChangesParams> = [];
  const checkRuns: Array<RunCheckParams> = [];
  const checkLists: Array<ListChecksParams> = [];
  const checkResults = new Map<string, CheckReport['status'] | Error>();
  let ticked: ReadonlyArray<AutoCheckScript> = [];
  let missingChecks: ReadonlyArray<string> = [];
  let checkGate: Promise<void> | null = null;
  const autoTurns: Array<StartAutoTurnParams> = [];
  const childTurns: Array<StartChildTurnParams> = [];
  const ensuredChildren: Array<EnsureChildAgentParams> = [];
  const refreshes: Array<RefreshSessionArtifactsParams> = [];
  const approvalNotes: Array<NoteApprovalParams> = [];
  const retiredAsks: Array<RetireAsksParams> = [];
  const deniedCallsByRun: Record<string, ReadonlyArray<string>> = {};
  const deniedAsks: Array<DeniedAsk> = [];
  const openAsks: Record<string, ReadonlyArray<string>> = {};
  const leadEditCalls: Array<ApplyLeadEditParams> = [];
  const leadEditNotes: Array<NoteLeadEditParams> = [];
  let leadEditOutcome: ApplyLeadEditOutcome = {
    kind: 'applied',
    sha: 'a1f3c9e',
    parentSha: 'b2e4d8f',
    branch: 'ak/webhook-docs',
    files: [{ path: 'README.md', added: 1, removed: 1 }],
  };
  const cancels: Array<CancelRunParams> = [];
  let cancelSink: ((params: CancelRunParams) => Promise<void>) | null = null;
  const childMessages: Array<QueueChildMessageParams> = [];
  let childMessageSink: ((params: QueueChildMessageParams) => Promise<void>) | null = null;
  const publications: Array<PublishScribeParams> = [];
  const hostActions: Array<PerformHostActionParams> = [];
  let hostActionOutcome: (params: PerformHostActionParams) => HostActionOutcome = ({ action }) => ({
    kind: 'done',
    line: `Did ${action.kind}`,
  });
  const autoMerges: Array<TurnOnAutoMergeParams> = [];
  const autoMergesOff: Array<AutoMergeTargetParams> = [];
  let autoMergeNow: AutoMergeNow = { isOpen: true, isOn: false, headSha: null, enabledAt: null };
  let autoMergeReadFailure: Error | null = null;
  let autoMergeRefusal: string | null = null;
  let autoMergeOutcome: TurnOnAutoMergeOutcome | Error = { kind: 'on' };
  const publicationQueue: Array<ScribePublication> = [];
  const pushes: Array<PushBranchParams> = [];
  const pushQueue: Array<PushBranchOutcome | Error> = [];
  const backups: Array<CreateBackupParams> = [];
  const restores: Array<RestoreBackupParams> = [];
  let backupFailure: Error | null = null;
  let restoreOutcome: RestoreBackupOutcome = { kind: 'restored' };
  return {
    autoTurns,
    childTurns,
    ensuredChildren,
    refreshes,
    approvalNotes,
    retiredAsks,
    deniedCallsByRun,
    deniedAsks,
    openAsks,
    leadEditCalls,
    leadEditNotes,
    mountProjectCalls,
    taskFolderCalls,
    runChangeReads,
    forkBranchCalls,
    attachMountCalls,
    cancels,
    childMessages,
    setChildMessageSink: (next) => {
      childMessageSink = next;
    },
    liveRuns,
    runOutcomes,
    deliveries,
    setMounts: (next) => {
      mounts = next;
    },
    setRouting: (next) => {
      routing = next;
    },
    routingRequests,
    providerFailures,
    signInAsks,
    agentMoves,
    setProviderAvailability: ({ provider, state }) => {
      availability.set(provider, state);
    },
    reportProviderFailure: (params) => {
      providerFailures.push(params);
      availability.set(params.provider, MARKED_STATE[params.failure]);
    },
    readProviderAvailability: ({ provider }) => availability.get(provider) ?? 'available',
    askToSignIn: (params) => {
      signInAsks.push(params);
    },
    noteAgentMoved: (params) => {
      agentMoves.push(params);
    },
    setBrowser: (next) => {
      browser = { ...browser, ...next };
    },
    canWorkInBrowser: () => browser.canWork,
    readLentTab: ({ site }) => {
      const tabId = browser.lent[site];
      return tabId === undefined
        ? null
        : { tabId, lastActAt: browser.lastActAt, isCovered: browser.isCovered };
    },
    browserStarts,
    refusedSites,
    droppedAsks,
    readBrowserAsk: async () => browser.ask,
    dropBrowserAsk: async (params) => {
      droppedAsks.push(params);
    },
    readSiteAnswers: async () => browser.answers,
    refuseSite: async (params) => {
      refusedSites.push(params);
    },
    offerBrowserStart: (params) => {
      browserStarts.push(params);
    },
    setPlanApproval: (isRequired) => {
      isApprovalRequired = isRequired;
    },
    setAutoTurnOutcome: (next) => {
      forcedOutcome = next;
    },
    setAutoTurnFailure: (next) => {
      failure = next;
    },
    setAutoTurnHang: (mode) => {
      hangMode = mode;
    },
    setChildOutcome: (next) => {
      forcedChildOutcome = next;
    },
    setSnapshots: (path, next) => {
      snapshots.set(path, [...next]);
    },
    factReads,
    setBranchFacts: (mountId, next) => {
      branchFacts.set(mountId, next);
    },
    setKnownPullRequest: (mountId, next) => {
      knownPullRequests.set(mountId, next);
    },
    remoteReads,
    setRemoteReads: (path, next) => {
      remoteQueues.set(path, [...next]);
    },
    committedReads,
    setCommittedFiles: (path, next) => {
      committedFiles.set(path, next);
    },
    ancestryReads,
    setAncestry: (path, next) => {
      ancestry.set(path, next);
    },
    setCommitRange: (path, base, head, commits) => {
      commitRanges.set(`${path}@${base}..${head}`, commits);
    },
    ownReads,
    setOwnPatch: (path, head, patch) => {
      ownPatches.set(`${path}@${head}`, patch);
    },
    hostReads,
    setHostChanges: (path, next) => {
      hostChanges.set(path, next);
    },
    setPatch: (path, patch) => {
      committedPatches.set(path, patch);
    },
    setReviewPatch: (path, patch) => {
      reviewPatches.set(path, patch);
    },
    checkRuns,
    checkLists,
    setChecks: (next) => {
      ticked = next;
    },
    setMissingChecks: (next) => {
      missingChecks = next;
    },
    setCheckResult: (id, next) => {
      checkResults.set(id, next);
    },
    setCheckGate: (next) => {
      checkGate = next;
    },
    setCancelOutcome: (next, agentId) => {
      if (agentId === undefined) {
        cancelOutcome = next;
        return;
      }
      cancelOutcomes.set(agentId, next);
    },
    setCancelSink: (next) => {
      cancelSink = next;
    },
    setEnsureFailure: (next) => {
      ensureFailure = next;
    },
    newId: () => {
      counter += 1;
      return `${idPrefix}-${counter}`;
    },
    refreshSessionArtifacts: async (params) => {
      refreshes.push(params);
    },
    noteApproval: (params) => {
      approvalNotes.push(params);
    },
    retireAsks: (params) => {
      retiredAsks.push(params);
      if (params.isHopelessOnly !== true) {
        delete openAsks[params.agentId];
      }
      return deniedAsks.splice(0);
    },
    readRunAsks: async ({ agentId }) => openAsks[agentId] ?? [],
    readDeniedCalls: ({ runId }) => deniedCallsByRun[runId] ?? [],
    applyLeadEdit: async (params) => {
      leadEditCalls.push(params);
      return leadEditOutcome;
    },
    noteLeadEdit: (params) => {
      leadEditNotes.push(params);
    },
    setLeadEditOutcome: (next) => {
      leadEditOutcome = next;
    },
    loadMounts: async () => mounts,
    readRunChanges: async (params) => {
      runChangeReads.push(params);
      return runChanges;
    },
    setRunChanges: (next) => {
      runChanges = next;
    },
    readSessionChanges: async () => sessionChanges,
    setSessionChanges: (next) => {
      sessionChanges = next;
    },
    readTaskPlaces: () => taskPlaces,
    setTaskPlaces: (next) => {
      taskPlaces = next;
    },
    mountTaskFolders: async (params) => {
      taskFolderCalls.push(params);
      return { mounted: [], asked: [], failed: [] };
    },
    attachMount: async (params) => {
      attachMountCalls.push(params);
      if (attachMountOutcome.kind === 'attached') {
        mounts = mounts.map((mount) =>
          mount.id === params.mountId
            ? {
                ...mount,
                isAttached: true,
                diskState: 'present',
                worktreePath: mount.worktreePath ?? LEDGER_MOUNT.worktreePath,
              }
            : mount,
        );
      }
      return attachMountOutcome;
    },
    setAttachMountOutcome: (next) => {
      attachMountOutcome = next;
    },
    mountProject: async (params) => {
      mountProjectCalls.push(params);
      return mountProjectOutcome;
    },
    setMountProjectOutcome: (next) => {
      mountProjectOutcome = next;
    },
    forkBranch: async (params) => {
      forkBranchCalls.push(params);
      if (forkBranchOutcome !== null) {
        return forkBranchOutcome;
      }
      const source = mounts.find((mount) => mount.projectId === params.projectId) ?? LEDGER_MOUNT;
      const slug = params.branch.replace(/\/+/g, '-');
      const forked: PickableMount = {
        ...source,
        id: `mount-${slug}`,
        branch: params.branch.startsWith('ak/') ? params.branch : `ak/${slug}`,
        worktreePath: `/work/harborline/worktrees/${slug}`,
        revision: 1,
        isAttached: true,
        diskState: 'present',
      };
      mounts = [...mounts, forked];
      return { kind: 'forked', mountId: forked.id, branch: forked.branch, isExisting: false };
    },
    setForkBranchOutcome: (next) => {
      forkBranchOutcome = next;
    },
    waitForMount: () => mountWait,
    setMountWait: (next) => {
      mountWait = next;
    },
    resolveRouting: async (request) => {
      routingRequests.push(request);
      return typeof routing === 'function' ? routing(request) : routing;
    },
    isPlanApprovalRequired: () => isApprovalRequired,
    startAutoTurn: async (params) => {
      if (failure !== null) {
        throw failure;
      }
      autoTurns.push(params);
      if (hangMode === 'before_register') {
        return new Promise<TurnStartOutcome>(() => undefined);
      }
      if (hangMode === 'after_register') {
        deliveries.set(params.deliveryId, { runId: params.runId, isLive: true });
        liveRuns.add(params.runId);
        return new Promise<TurnStartOutcome>(() => undefined);
      }
      if (forcedOutcome !== null) {
        return forcedOutcome;
      }
      const existing = deliveries.get(params.deliveryId);
      if (existing !== undefined) {
        return { kind: 'duplicate', runId: existing.runId };
      }
      deliveries.set(params.deliveryId, { runId: params.runId, isLive: true });
      return { kind: 'started', runId: params.runId };
    },
    lookupDeliveryRun: async ({ deliveryId }) => deliveries.get(deliveryId) ?? null,
    ensureChildAgent: async (params) => {
      if (ensureFailure !== null) {
        throw ensureFailure;
      }
      ensuredChildren.push(params);
    },
    startChildTurn: async (params) => {
      childTurns.push(params);
      if (forcedChildOutcome !== null) {
        return forcedChildOutcome;
      }
      const key = String(params.attemptId);
      const existing = deliveries.get(key);
      if (existing !== undefined) {
        return { kind: 'duplicate', runId: existing.runId };
      }
      deliveries.set(key, { runId: params.runId, isLive: true });
      return { kind: 'started', runId: params.runId };
    },
    readMountSnapshot: async ({ worktreePath }) => {
      const queue = snapshots.get(worktreePath);
      if (queue === undefined || queue.length === 0) {
        return CLEAN_SNAPSHOT;
      }
      const next = queue.length === 1 ? queue[0] : queue.shift();
      return next ?? null;
    },
    readCommittedFiles: async (params) => {
      committedReads.push(params);
      const next = committedFiles.get(params.worktreePath) ?? [];
      if (next instanceof Error) {
        throw next;
      }
      return next;
    },
    isAncestor: async (params) => {
      ancestryReads.push(params);
      const next = ancestry.get(params.worktreePath) ?? true;
      if (next instanceof Error) {
        throw next;
      }
      return next;
    },
    readCommitRange: async ({ worktreePath, base, head }) => {
      const next = commitRanges.get(`${worktreePath}@${base}..${head}`) ?? [];
      if (next instanceof Error) {
        throw next;
      }
      return next;
    },
    readOwnPatch: async (params) => {
      ownReads.push(params);
      const next = ownPatches.get(`${params.worktreePath}@${params.head}`) ?? '';
      if (next instanceof Error) {
        throw next;
      }
      return next;
    },
    readCommittedPatch: async (params) => committedPatches.get(params.worktreePath) ?? '',
    readReviewPatch: async ({ worktreePath }) => reviewPatches.get(worktreePath) ?? null,
    readHostChanges: async (params) => {
      hostReads.push(params);
      const next = hostChanges.get(params.worktreePath) ?? committedFiles.get(params.worktreePath);
      if (next instanceof Error) {
        throw next;
      }
      return { paths: next ?? [], patch: committedPatches.get(params.worktreePath) ?? '' };
    },
    readRemoteHead: async (params) => {
      remoteReads.push(params);
      const queue = remoteQueues.get(params.worktreePath);
      const next = queue === undefined ? undefined : queue.length <= 1 ? queue[0] : queue.shift();
      return (
        next ?? {
          kind: 'sha',
          branch: params.branch ?? LEDGER_MOUNT.branch,
          sha: 'remote111',
        }
      );
    },
    readKnownPullRequest: async ({ mountId }) => {
      const known = knownPullRequests.get(mountId);
      return known != null && isPullRequestLive({ pullRequest: known }) ? known : null;
    },
    readPullRequestEnded: async ({ mountId }) => {
      const known = knownPullRequests.get(mountId);
      if (known == null || isPullRequestLive({ pullRequest: known })) {
        return null;
      }
      return { state: known.state === 'merged' ? 'merged' : 'closed', number: known.number };
    },
    readBranchFacts: async (params) => {
      factReads.push(params);
      const next = branchFacts.get(params.mountId) ?? CLEAN_FACTS;
      if (next === 'hang') {
        return new Promise<BranchFactsParts>(() => undefined);
      }
      if (next instanceof Error) {
        throw next;
      }
      return next;
    },
    listChecks: async (params) => {
      checkLists.push(params);
      return { scripts: ticked, missing: missingChecks };
    },
    runCheck: async (params) => {
      checkRuns.push(params);
      if (checkGate !== null) {
        await checkGate;
      }
      const result = checkResults.get(params.check.id) ?? 'pass';
      if (result instanceof Error) {
        throw result;
      }
      return result;
    },
    cancelRun: async (params) => {
      cancels.push(params);
      if (cancelSink !== null) {
        await cancelSink(params);
      }
      return cancelOutcomes.get(params.agentId) ?? cancelOutcome;
    },
    queueChildMessage: async (params) => {
      childMessages.push(params);
      if (childMessageSink !== null) {
        await childMessageSink(params);
      }
      return true;
    },
    isRunLive: async ({ runId }) => liveRuns.has(runId),
    readRunOutcome: async ({ runId }) => runOutcomes.get(runId) ?? null,
    hostActions,
    setHostActionOutcome: (next) => {
      hostActionOutcome = next;
    },
    performHostAction: async (params) => {
      hostActions.push(params);
      return hostActionOutcome(params);
    },
    publications,
    setPublications: (next) => {
      publicationQueue.splice(0, publicationQueue.length, ...next);
    },
    publishScribePullRequest: async (params) => {
      publications.push(params);
      return publicationQueue.shift() ?? OPENED_PR;
    },
    autoMerges,
    setAutoMergeOutcome: (next) => {
      autoMergeOutcome = next;
    },
    setAutoMergeRefusal: (next) => {
      autoMergeRefusal = next;
    },
    autoMergeRefusalOf: () => autoMergeRefusal,
    turnOnAutoMerge: async (params) => {
      autoMerges.push(params);
      if (autoMergeOutcome instanceof Error) {
        throw autoMergeOutcome;
      }
      if (autoMergeOutcome.kind === 'on') {
        autoMergeNow = {
          ...autoMergeNow,
          isOn: true,
          headSha: params.sha,
          enabledAt: `2026-10-07T08:00:0${autoMerges.length}Z`,
        };
      }
      return autoMergeOutcome;
    },
    autoMergesOff,
    autoMergeNow: () => autoMergeNow,
    setAutoMergeNow: (next) => {
      autoMergeNow = { ...autoMergeNow, ...next };
    },
    setAutoMergeReadFailure: (next) => {
      autoMergeReadFailure = next;
    },
    readAutoMerge: async () => {
      if (autoMergeReadFailure !== null) {
        throw autoMergeReadFailure;
      }
      return autoMergeNow;
    },
    cancelAutoMerge: async (params) => {
      autoMergesOff.push(params);
      autoMergeNow = { ...autoMergeNow, isOn: false, enabledAt: null };
    },
    pushes,
    setPushOutcomes: (next) => {
      pushQueue.splice(0, pushQueue.length, ...next);
    },
    pushBranch: async (params) => {
      pushes.push(params);
      const next = pushQueue.shift() ?? { kind: 'pushed' };
      if (next instanceof Error) {
        throw next;
      }
      return next;
    },
    backups,
    setBackupFailure: (next) => {
      backupFailure = next;
    },
    createBackup: async (params) => {
      backups.push(params);
      if (backupFailure !== null) {
        throw backupFailure;
      }
      return `refs/goodboy/backup/b-${backups.length}/keep-1`;
    },
    restores,
    setRestoreOutcome: (next) => {
      restoreOutcome = next;
    },
    restoreBackup: async (params) => {
      restores.push(params);
      return restoreOutcome;
    },
  };
};
