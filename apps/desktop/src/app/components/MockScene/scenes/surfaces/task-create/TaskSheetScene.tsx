import { useEffect, useState } from 'react';
import type { IntegrationBinding } from '@goodboy/types';
import { TaskSheet } from '../../../../../../features/tracker-create/TaskSheet';
import { taskBindingOf } from '../../../../../../features/tracker-create/testing/taskBindingOf';
import { taskReaderProvider } from '../../../../../../features/tracker-create/testing/taskReaderProvider';
import { taskSourceFixture } from '../../../../../../features/tracker-create/testing/taskSourceFixture';
import { useAppStore } from '../../../../../../store';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { taskSceneAnswers, type TaskSceneVariant } from './taskSceneAnswers';
import { useSceneTitle } from './useSceneTitle';

type Props = {
  readonly variant: TaskSceneVariant;
};

type VariantParams = Props;

const CLICK_MS = 300;
const PASTED =
  'Round the refund on the invoice total and not on each line '.repeat(7).slice(0, 399) + 's';

const CLICKS: Readonly<Record<TaskSceneVariant, ReadonlyArray<string>>> = {
  one: ['Choose', 'Ledger'],
  hosts: ['Choose', 'Ledger'],
  many: ['Choose', 'Payments, ledger'],
  none: [],
  slow: [],
  lost: ['Choose', 'Ledger', 'Create in Linear'],
  known: ['Choose', 'Ledger'],
  long: ['Choose', 'Ledger'],
  'read-only': ['Choose', 'Ledger', 'Create in Linear'],
  needs: [],
  failed: [],
  made: ['Choose', 'Ledger', 'Create in Linear'],
  'made-nobody': ['Choose', 'Ledger', 'Nobody', 'Luca Prim', 'Create in Linear'],
  public: ['Choose', 'harborline/payments-ledger'],
};

const bindingsOf = ({ variant }: VariantParams): ReadonlyArray<IntegrationBinding> => {
  if (variant === 'none' || variant === 'public') {
    return [];
  }
  if (variant === 'needs') {
    return [taskBindingOf({ provider: 'jira', workspaceId: WORKSPACE_ID })];
  }
  const linear = taskBindingOf({ provider: 'linear', workspaceId: WORKSPACE_ID });
  return variant === 'hosts'
    ? [
        linear,
        taskBindingOf({ provider: 'jira', workspaceId: WORKSPACE_ID }),
        taskBindingOf({ provider: 'gitlab', workspaceId: WORKSPACE_ID }),
      ]
    : [linear];
};

export const TaskSheetScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    const answers = taskSceneAnswers({ variant });
    mockSceneIpc((command) => answers[command]?.());
    useAppStore.setState({
      currentWorkspaceId: WORKSPACE_ID,
      providers: [taskReaderProvider],
      githubStatus: null,
      githubWorkspaceStatus: {
        [WORKSPACE_ID]:
          variant === 'hosts' || variant === 'public' ? { mode: 'gh-cli', available: true } : null,
      },
      workspaceIntegrations: { [WORKSPACE_ID]: bindingsOf({ variant }) },
    });
    setIsReady(true);
  }, [variant]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant],
    selector: 'button:not(:disabled):not([aria-disabled]), [role="option"]',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });
  useSceneTitle({ isReady: isReady && variant === 'long', title: PASTED });

  if (!isReady) {
    return null;
  }
  return (
    <main className="flex min-h-screen items-start justify-center bg-background p-default text-foreground">
      <section
        aria-label="New task"
        className="flex w-full min-w-0 max-w-150 flex-col rounded-lg border border-border-soft bg-elevated p-default"
      >
        <TaskSheet
          source={taskSourceFixture({
            workspaceId: WORKSPACE_ID,
            source: { isPublic: variant !== 'public' },
          })}
          onClose={() => undefined}
          onShare={() => undefined}
        />
      </section>
    </main>
  );
};
