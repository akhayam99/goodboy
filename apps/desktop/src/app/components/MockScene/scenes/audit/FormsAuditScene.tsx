import { useEffect, useState, type ReactNode } from 'react';
import { PageColumn } from '@goodboy/ui';
import { brandId, type ProjectId, type SessionBudget } from '@goodboy/types';
import { CreatePrPanel } from '../../../../../features/integrations/github/components/PullRequest/CreatePrPanel';
import { CreateMrForm } from '../../../../../features/integrations/gitlab/MergeRequest/MrDetailPanel/CreateMrForm';
import { NewWorkspaceForm } from '../../../../../shared/components/NewWorkspaceForm';
import { StartRun } from '../../../../../features/session/components/StartRun/StartRun';
import { SpendLimitEditor } from '../../../../../features/budget/components/SessionSpendPopover/SpendLimitEditor';
import { ScriptEditor } from '../../../../../features/scripts/components/ScriptEditor';
import { SavedStepEditor } from '../../../../../features/workflows/components/WorkflowStudio/SavedStepsList/SavedStepEditor';
import { ImportPopover } from '../../../../../features/workflows/components/WorkflowStudio/ImportPopover';
import { LocateMovedProjects } from '../../../../../features/workspace/components/LocateMovedProjects';
import { blankStepDraft } from '../../../../../features/workflows/engine';
import { useAppStore } from '../../../../../store';
import { ShellFrame, seedShellChrome } from '../shellChrome';
import { SESSION, SESSION_ID, WORKSPACE_ID, seedResolveScene } from '../resolveSeed';
import { sceneParam, sceneParamList } from './sceneParams';
import { useSceneClicks } from './useSceneClicks';
import { sceneClock } from '../../sceneClock';
import { shellSiblingsOf } from '../shellSiblings';

const clock = sceneClock({ anchor: '2026-09-27T10:00:00.000Z' });
const NOW = clock.iso({ at: '2026-09-27T10:00:00.000Z' });

const FORM_KEYS = [
  'pr',
  'mr',
  'link',
  'agent',
  'spend-session',
  'script',
  'saved-step',
  'import',
  'locate',
] as const;

type FormKey = (typeof FORM_KEYS)[number];

const isFormKey = (params: { value: string }): params is { value: FormKey } =>
  FORM_KEYS.some((key) => key === params.value);

const requestedForm = { value: sceneParam({ key: 'form' }) ?? 'pr' };
const FORM: FormKey = isFormKey(requestedForm) ? requestedForm.value : 'pr';
const OPEN_LABELS = sceneParamList({ key: 'open', separator: ',' });

const noop = () => undefined;

const LEDGER_ID = 'mock-forms-project-ledger-core' as ProjectId;
const RELAY_ID = 'mock-forms-project-notify-relay' as ProjectId;
const API_ID = brandId<ProjectId>({ value: 'mock-forms-project-payments-api' });

const LIMIT = { softCapUsd: 20, onExceed: 'pause', warnRatio: 0.8 } as unknown as SessionBudget;

const PROJECTS = [
  {
    id: LEDGER_ID,
    workspaceId: WORKSPACE_ID,
    name: 'ledger-core',
    kind: 'repo',
    rootPath: '~/code/harborline/ledger-core',
  },
  {
    id: RELAY_ID,
    workspaceId: WORKSPACE_ID,
    name: 'notify-relay',
    kind: 'repo',
    rootPath: '~/code/harborline/notify-relay',
  },
  {
    id: API_ID,
    workspaceId: WORKSPACE_ID,
    name: 'payments-api',
    kind: 'repo',
    rootPath: '~/code/harborline/payments-api',
  },
] as unknown as ReadonlyArray<ReturnType<typeof useAppStore.getState>['projects'][number]>;

const renderForm = ({ form }: { form: FormKey }): ReactNode => {
  switch (form) {
    case 'pr':
      return (
        <div className="flex h-full min-h-0 flex-col">
          <CreatePrPanel sessionId={SESSION_ID} defaultTitle={SESSION.goal} onCreated={noop} />
        </div>
      );
    case 'mr':
      return (
        <div className="flex h-full min-h-0 flex-col">
          <CreateMrForm sessionId={SESSION_ID} onCreated={noop} />
        </div>
      );
    case 'link':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <NewWorkspaceForm mode="new" onCreated={noop} />
        </PageColumn>
      );
    case 'agent':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <div className="flex justify-center">
            <StartRun workspaceId={WORKSPACE_ID} sessionId={SESSION_ID} />
          </div>
        </PageColumn>
      );
    case 'spend-session':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <div className="w-80 rounded-lg border border-border bg-floating p-3">
            <SpendLimitEditor sessionId={SESSION_ID} limit={LIMIT} onDone={noop} />
          </div>
        </PageColumn>
      );
    case 'script':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <ScriptEditor
            label="New script"
            name="Replay dead letters"
            body={
              '#!/usr/bin/env bash\nset -euo pipefail\npnpm --filter notify-relay exec node ./tools/replay.mjs'
            }
            projects={PROJECTS}
            projectId={RELAY_ID}
            error={null}
            isSaving={false}
            onNameChange={noop}
            onBodyChange={noop}
            onProjectChange={noop}
            onSave={noop}
            onCancel={noop}
          />
        </PageColumn>
      );
    case 'saved-step':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <div className="rounded-lg bg-subtle">
            <SavedStepEditor
              mode="new"
              draft={{ ...blankStepDraft(), name: 'Replay dead letters' }}
              connectedProviders={['anthropic', 'codex']}
              isBusy={false}
              error={null}
              onChange={noop}
              onSaveCopy={noop}
              onRemove={noop}
              onDone={noop}
            />
          </div>
        </PageColumn>
      );
    case 'import':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <div className="flex justify-end">
            <ImportPopover workspaceId={WORKSPACE_ID} takenNames={new Set<string>()} />
          </div>
        </PageColumn>
      );
    case 'locate':
      return (
        <PageColumn className="flex flex-col gap-6 py-8">
          <LocateMovedProjects workspaceId={WORKSPACE_ID} onChoose={noop} />
        </PageColumn>
      );
    default: {
      const exhaustive: never = form;
      return exhaustive;
    }
  }
};

export const FormsAuditScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedResolveScene({ expandedThreadId: null });
    seedShellChrome({
      session: SESSION,
      siblings:
        FORM === 'locate'
          ? shellSiblingsOf({
              workspaceId: WORKSPACE_ID,
              projectId: LEDGER_ID,
              idPrefix: 'mock-forms',
              now: NOW,
            })
          : [],
      branches: { [SESSION_ID]: 'hl/fix-duplicate-credit' },
      telemetryAt: NOW,
      lens: null,
    });
    useAppStore.setState({
      projects: PROJECTS,
      projectRelocationWorkspaceId: WORKSPACE_ID,
      projectRelocationPhase: 'preview',
      projectRelocationError: null,
      projectRelocationCompleted: [],
      projectRelocationCandidates: [
        {
          projectId: LEDGER_ID,
          name: 'ledger-core',
          fromRoot: '~/code/ledger-core',
          toRoot: '~/code/harborline/ledger-core',
          verdict: 'same_repository',
          identity: null,
          isSelected: true,
          status: 'ready',
        },
        {
          projectId: RELAY_ID,
          name: 'notify-relay',
          fromRoot: '~/code/notify-relay',
          toRoot: '~/code/harborline/notify-relay',
          verdict: 'same_repository',
          identity: null,
          isSelected: true,
          status: 'ready',
        },
        {
          projectId: API_ID,
          name: 'payments-api',
          fromRoot: '~/code/payments-api',
          toRoot: '~/code/harborline/payments-api',
          verdict: 'same_name_unconfirmed',
          identity: null,
          isSelected: false,
          status: 'ready',
        },
      ],
    });
    setIsReady(true);
  }, []);

  useSceneClicks({
    isReady,
    labels: OPEN_LABELS,
    selector: 'button, [role="radio"]',
    match: 'prefix',
    intervalMs: 300,
  });

  if (!isReady) {
    return null;
  }

  return <ShellFrame session={SESSION} main={renderForm({ form: FORM })} />;
};
