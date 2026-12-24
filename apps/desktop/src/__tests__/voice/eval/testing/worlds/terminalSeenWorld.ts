import { brandId, type BaseDivergence, type Project } from '@goodboy/types';
import { refreshTerminalFacts } from '../../../../../features/terminal/refreshTerminalFacts';
import type { LiveTerminal, TerminalSnapshot } from '../../../../../features/terminal/terminal';
import { stringToBase64 } from '../../../../../features/terminal/terminalDriver';
import type {
  TerminalOwner,
  TerminalTab,
  TerminalTabId,
} from '../../../../../shared/types/terminal';
import { terminalOwnerKey } from '../../../../../store/slices/terminal/terminalOwner';
import type { EvalCase } from '../../voiceEvalTypes';
import type { evalFixture } from '../evalWorld';
import type { CaseWorld } from './caseWorld';

type Params = {
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
};

type TabParams = {
  readonly id: string;
  readonly owner: TerminalOwner;
  readonly title: string;
};

type ReportParams = {
  readonly project: Project;
  readonly behind: number;
  readonly uncommitted: number;
};

type SnapshotArgs = {
  readonly sessionId?: string;
};

const CASE_PREFIX = 'v3-';
const SECRET_MARK = '-secret-';
const FOLDER = '/tmp/ledger-core';
const QUESTION = 'Deploying notify-relay to staging\r\nOverwrite the config of notify-relay? [Y/n]';
const SECRET = 'Signing the release of ledger-core\r\nPassword:';
const PROMPT = 'northwind % ';

const tabOf = ({ id, owner, title }: TabParams): TerminalTab => ({
  id: brandId<TerminalTabId>({ value: id }),
  owner,
  title,
  cwd: FOLDER,
  status: 'running',
  createdAt: 1,
});

const reportOf = ({ project, behind, uncommitted }: ReportParams): BaseDivergence => ({
  state: behind > 0 ? 'behind' : 'up-to-date',
  base: project.baseBranch ?? 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind,
  checkoutBranch: 'main',
  uncommitted,
  message: null,
});

export const terminalSeenWorld = ({ fx, evalCase }: Params): CaseWorld | null => {
  if (!evalCase.id.startsWith(CASE_PREFIX)) {
    return null;
  }
  const isSecret = evalCase.id.includes(SECRET_MARK);
  const owner: TerminalOwner = { kind: 'workspace', workspaceId: fx.workspace.id };
  const deploy = tabOf({ id: 'tab-deploy', owner, title: 'deploy' });
  const shell = tabOf({ id: 'tab-shell', owner, title: 'shell' });
  const live: ReadonlyArray<LiveTerminal> = [
    { id: deploy.id, cwd: FOLDER, pid: 400, foregroundPid: 401, isSecretInput: isSecret },
    { id: shell.id, cwd: FOLDER, pid: 410, foregroundPid: 410, isSecretInput: false },
  ];
  const texts: Readonly<Record<string, string>> = {
    [deploy.id]: isSecret ? SECRET : QUESTION,
    [shell.id]: PROMPT,
  };
  const reports: Readonly<Record<string, BaseDivergence>> = {
    [fx.ledger.id]: reportOf({ project: fx.ledger, behind: 3, uncommitted: 0 }),
    [fx.payments.id]: reportOf({ project: fx.payments, behind: 1, uncommitted: 2 }),
    [fx.notify.id]: reportOf({ project: fx.notify, behind: 0, uncommitted: 0 }),
  };
  return {
    state: {
      terminalTabs: { [terminalOwnerKey({ owner })]: [deploy, shell] },
      terminalSelection: null,
      drawer: { kind: 'terminal', sessionId: null, payload: { terminalId: deploy.id } },
      repoDivergence: reports,
      repoCheckedAt: { [fx.workspace.id]: Date.now() },
    },
    invoke: {
      terminal_list_live: () => live,
      terminal_snapshot: ({ sessionId }: SnapshotArgs = {}): TerminalSnapshot => {
        const text = texts[sessionId ?? ''] ?? '';
        return { data: stringToBase64({ value: text }), offset: text.length, exitCode: null };
      },
    },
    warm: async () => {
      await refreshTerminalFacts({ terminalIds: [deploy.id, shell.id] });
    },
  };
};
