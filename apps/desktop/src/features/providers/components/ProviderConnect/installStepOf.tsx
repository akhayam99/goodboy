import type { ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import type { ConnectStep } from '../../../connect/connectStep';
import { ACTIVE_CONNECT_PHASES } from '../../../../store/slices/providers/types';
import type { AgentFacts } from './agentFacts';
import { InstallCommand } from './InstallCommand';
import { ElapsedSince } from '../../../../shared/components/ElapsedSince';
import { computerWord } from '../../../../shared/platform/computerWord';

type Params = {
  readonly facts: AgentFacts;
  readonly why?: string;
  readonly terminal: ReactNode;
  readonly onRun: () => void;
  readonly onCancel: () => void;
  readonly onUpdate: () => void;
  readonly onCheck: () => void;
};

const ID = 'install';
const NO_REASON = 'It stopped without printing a reason.';
const DOWNLOADING = 'Downloading. It can take a few minutes.';
const QUIET = 'It went quiet. If it asks you something, answer here.';
const OFFICIAL = 'The official command, run when you press Install.';

export const installStepOf = ({
  facts,
  why = OFFICIAL,
  terminal,
  onRun,
  onCancel,
  onUpdate,
  onCheck,
}: Params): ConnectStep => {
  const { label, product, install, installCommand, connect } = facts;
  const isInstallRun = connect.step === 'install';
  if (isInstallRun && ACTIVE_CONNECT_PHASES.has(connect.phase)) {
    const isQuiet = connect.phase === 'stall';
    return {
      id: ID,
      status: 'working',
      title: `Installing ${label}`,
      help: isQuiet ? QUIET : DOWNLOADING,
      body: isQuiet ? terminal : null,
      end: (
        <>
          {connect.startedAt === null ? null : <ElapsedSince startedAt={connect.startedAt} />}
          <Button size="xs" variant="quiet" aria-label={`Cancel ${label}`} onClick={onCancel}>
            Cancel
          </Button>
        </>
      ),
    };
  }
  if (isInstallRun && connect.phase === 'failed' && connect.brokenPath !== null) {
    return {
      id: ID,
      status: 'broken',
      title: `${label} still doesn't start`,
      help: `The copy that runs is ${connect.brokenPath}, so remove it if it is old.`,
      body: (
        <div className="flex min-w-0 flex-wrap gap-tight">
          <Button size="sm" onClick={onCheck}>
            Check again
          </Button>
        </div>
      ),
    };
  }
  if (isInstallRun && connect.phase === 'failed') {
    return {
      id: ID,
      status: 'broken',
      title: `${label} didn't install`,
      help: connect.errorTail ?? NO_REASON,
      body:
        installCommand === null ? null : (
          <InstallCommand
            command={installCommand}
            label={label}
            actionLabel="Retry"
            onRun={onRun}
          />
        ),
    };
  }
  switch (install.kind) {
    case 'ready':
      return { id: ID, status: 'done', title: `${product} is on this ${computerWord()}` };
    case 'broken':
      return {
        id: ID,
        status: 'broken',
        title: `${product} is here, but it doesn't start`,
        help: install.detail ?? NO_REASON,
        body: (
          <div className="flex min-w-0 flex-col gap-tight">
            {installCommand === null ? null : (
              <InstallCommand
                command={installCommand}
                label={label}
                actionLabel="Install again"
                variant="secondary"
                onRun={onRun}
              />
            )}
            <Button size="sm" className="self-start" onClick={onCheck}>
              Check again
            </Button>
          </div>
        ),
      };
    case 'too-old':
      return {
        id: ID,
        status: install.isUpdating ? 'working' : 'broken',
        title: install.isUpdating ? `Updating ${label}` : `${product} is too old`,
        help: install.failure ?? `Version ${install.minimum} or later is needed.`,
        body: install.isUpdating ? null : (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <Button size="sm" aria-label={`Update ${label}`} onClick={onUpdate}>
              {install.failure === null ? 'Update' : 'Retry'}
            </Button>
          </div>
        ),
      };
    case 'missing':
      return {
        id: ID,
        status: 'current',
        title: `Install ${label}`,
        help: why,
        body:
          installCommand === null ? null : (
            <InstallCommand
              command={installCommand}
              label={label}
              actionLabel="Install"
              onRun={onRun}
            />
          ),
      };
    default: {
      const unreachable: never = install;
      return unreachable;
    }
  }
};
