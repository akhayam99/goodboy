export type MonitorListener = {
  readonly port: number;
  readonly address: string;
  readonly protocol: 'tcp';
  readonly pid: number;
};

export type MonitorProcess = {
  readonly pid: number;
  readonly ppid: number;
  readonly pgid: number;
  readonly name: string;
  readonly cwd: string | null;
  readonly startedAt: number;
  readonly birthId?: string | null;
  readonly cpuPercent: number;
  readonly cpuInstantPercent?: number | null;
  readonly rssBytes: number;
  readonly uid: number;
  readonly argsMasked: string;
};

export type DiskState = 'measured' | 'missing' | 'timed-out';

export type DiskUsage = {
  readonly path: string;
  readonly bytes: number | null;
  readonly state: DiskState;
};

export type MonitorSnapshot = {
  readonly listeners: ReadonlyArray<MonitorListener>;
  readonly processes: ReadonlyArray<MonitorProcess>;
  readonly takenAt: number;
  readonly isPlatformSupported: boolean;
};

export type LedgerKind = 'turn' | 'chat' | 'planner' | 'summary' | 'script' | 'terminal' | 'probe';

export type LedgerRow = {
  readonly spawnId: string;
  readonly kind: LedgerKind;
  readonly pid: number;
  readonly pgid: number | null;
  readonly sessionId: string | null;
  readonly mountPath: string | null;
  readonly cwd: string | null;
  readonly startedAt: number;
  readonly agentId?: string | null;
  readonly runId?: string | null;
  readonly mountId?: string | null;
  readonly branch?: string | null;
  readonly branchPath?: string | null;
};

export type WatchedSource = 'script' | 'env' | 'vite' | 'compose' | 'user' | 'learned';

export type WatchedPort = {
  readonly port: number;
  readonly label: string;
  readonly source: WatchedSource;
  readonly relDir: string;
};

export type AttributionWorktree = {
  readonly path: string;
  readonly projectId: string | null;
};

export type AttributionSession = {
  readonly id: string;
  readonly worktrees: ReadonlyArray<AttributionWorktree>;
};

export type AttributionProject = {
  readonly id: string;
  readonly rootPath: string;
};

export type PortOwner =
  | {
      readonly kind: 'script' | 'terminal' | 'agent';
      readonly spawnId: string;
      readonly ledgerKind: LedgerKind;
      readonly sessionId: string | null;
      readonly worktreePath: string | null;
      readonly projectId: string | null;
      readonly agentId?: string;
      readonly runId?: string;
    }
  | {
      readonly kind: 'worktree';
      readonly sessionId: string;
      readonly worktreePath: string;
      readonly projectId: string | null;
    }
  | { readonly kind: 'project'; readonly projectId: string }
  | { readonly kind: 'external'; readonly name: string };

export type PortState = 'listening' | 'free';

export type PortRow = {
  readonly key: string;
  readonly port: number;
  readonly address: string | null;
  readonly pid: number | null;
  readonly processName: string | null;
  readonly state: PortState;
  readonly owner: PortOwner | null;
  readonly projectId: string | null;
  readonly label: string | null;
  readonly source: WatchedSource | null;
  readonly isWatched: boolean;
  readonly collision?: { readonly others: number };
};

export type PinnedPort = {
  readonly port: number;
  readonly description: string;
};

export type HiddenPortSource = 'goodboy' | 'workspace' | 'listening';

export type HiddenPort = {
  readonly port: number;
  readonly source: HiddenPortSource;
};

export type LearnedPorts = Readonly<Record<string, ReadonlyArray<number>>>;

export type WatchedByProject = Readonly<Record<string, ReadonlyArray<WatchedPort>>>;

export type Leftover = {
  readonly spawnId: string;
  readonly kind: LedgerKind;
  readonly pgid: number;
  readonly sessionId: string | null;
  readonly mountPath: string | null;
  readonly processes: ReadonlyArray<MonitorProcess>;
};

export type Location = {
  readonly sessionId: string | null;
  readonly worktreePath: string | null;
  readonly projectId: string | null;
};
