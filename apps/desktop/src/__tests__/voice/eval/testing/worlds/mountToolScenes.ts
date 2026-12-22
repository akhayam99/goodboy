import { brandId, type ProjectScript, type ProjectScriptId, type SessionId } from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import type { TerminalTab, TerminalTabId } from '../../../../../shared/types/terminal';
import type { TerminalRun } from '../../../../../store/slices/terminal/state';
import { terminalOwnerKey } from '../../../../../store/slices/terminal/terminalOwner';
import { sessionOfOn } from '../evalWorld';
import type { CaseWorld } from './caseWorld';
import type { MountSceneParams } from './mountSceneParams';
import type { MountSpec } from './mountSpec';
import { mountSpecsOf } from './mountSpecsOf';
import { mountWorldOf } from './mountWorldOf';

type Scene = (params: MountSceneParams) => CaseWorld;

type TabParams = {
  readonly id: string;
  readonly spec: MountSpec;
  readonly title: string;
};

const tabOf = ({ id, spec, title }: TabParams): TerminalTab => ({
  id: brandId<TerminalTabId>({ value: id }),
  owner: { kind: 'session', sessionId: spec.session.id },
  title,
  cwd: spec.path,
  status: 'running',
  createdAt: 1,
});

type RunParams = {
  readonly sessionId: SessionId;
  readonly scriptName: string;
  readonly projectName: string;
};

const runOf = ({ sessionId, scriptName, projectName }: RunParams): TerminalRun => ({
  scriptName,
  projectName,
  sessionId,
  startedAt: 1,
  phase: 'opened',
  url: null,
  exitCode: null,
  tail: [],
});

type ScriptParams = {
  readonly id: string;
  readonly spec: MountSpec;
  readonly name: string;
};

const scriptOf = ({ id, spec, name }: ScriptParams): ProjectScript => ({
  id: brandId<ProjectScriptId>({ value: id }),
  projectId: spec.project.id,
  name,
  body: `pnpm ${name}`,
  sortOrder: 1,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
});

const usualSpecs = ({ fx }: Pick<MountSceneParams, 'fx'>): ReadonlyArray<MountSpec> => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return [s1, s2, s3];
};

const usual: Scene = ({ fx }) => mountWorldOf({ fx, specs: usualSpecs({ fx }) });

const withTabs: Scene = ({ fx, evalCase }) => {
  const sessionId = sessionOfOn({ fx, on: evalCase.on }) ?? fx.s2.id;
  const specs = usualSpecs({ fx });
  const spec = specs.find((candidate) => candidate.session.id === sessionId);
  if (spec === undefined) {
    return mountWorldOf({ fx, specs });
  }
  const lint = tabOf({ id: 'tab-lint', spec, title: 'lint' });
  const dev = tabOf({ id: 'tab-dev', spec, title: 'dev' });
  const key = terminalOwnerKey({ owner: lint.owner });
  return mountWorldOf({
    fx,
    specs,
    extra: {
      terminalTabs: { [key]: [lint, dev] },
      activeTerminalTab: { [key]: lint.id },
      drawer: { kind: 'terminal', sessionId, payload: { terminalId: lint.id } },
      terminalSelection: { sessionId, worktree: spec.path, terminalId: lint.id },
    },
  });
};

const running: Scene = ({ fx }) => {
  const specs = usualSpecs({ fx });
  const { s2 } = mountSpecsOf({ fx });
  const scripts = fx.state.projectScripts?.[fx.workspace.id] ?? [];
  return mountWorldOf({
    fx,
    specs,
    extra: {
      projectScripts: {
        [fx.workspace.id]: [
          ...scripts,
          scriptOf({ id: 'script-lint-payments', spec: s2, name: 'lint' }),
        ],
      },
      terminalRuns: {
        'tab-test': runOf({
          sessionId: fx.s1.id,
          scriptName: 'test',
          projectName: fx.ledger.name,
        }),
        'tab-lint': runOf({
          sessionId: fx.s2.id,
          scriptName: 'lint',
          projectName: fx.payments.name,
        }),
      },
    },
  });
};

const saved: Scene = ({ fx }) => {
  const { s1 } = mountSpecsOf({ fx });
  const scripts = fx.state.projectScripts?.[fx.workspace.id] ?? [];
  return mountWorldOf({
    fx,
    specs: usualSpecs({ fx }),
    extra: {
      projectScripts: {
        [fx.workspace.id]: [
          ...scripts,
          scriptOf({ id: 'script-seed-ledger', spec: s1, name: 'seed-ledger' }),
        ],
      },
    },
  });
};

const openFile: Scene = ({ fx }) => {
  const { s2 } = mountSpecsOf({ fx });
  return mountWorldOf({
    fx,
    specs: usualSpecs({ fx }),
    extra: {
      drawer: {
        kind: 'explore-file',
        sessionId: fx.s2.id,
        payload: {
          sessionDir: s2.path,
          entry: {
            name: 'webhook.ts',
            relPath: 'src/webhook.ts',
            isDir: false,
            sizeBytes: 2048,
            modifiedAt: null,
          },
        },
      },
    },
  });
};

export const MOUNT_TOOL_SCENES: Readonly<Record<string, Scene>> = {
  'terminal.open': usual,
  'script.run': usual,
  'script.stop': running,
  'savedCommand.delete': saved,
  'terminal.showTab': withTabs,
  'terminal.closeTab': withTabs,
  'terminal.renameTab': withTabs,
  'terminalTab.sendLastOutput': withTabs,
  'dock.maximize': withTabs,
  'exploreFile.openInEditor': openFile,
  'exploreFile.reveal': openFile,
  'exploreFile.openInTerminalApp': openFile,
};
