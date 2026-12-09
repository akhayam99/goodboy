import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { OverflowMenu, PaneShell, type MenuEntry } from '@goodboy/ui';
import { Copy, RotateCcw } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { PageGuideButton } from '../../../../shared/components/PageGuideButton';
import { pluralize } from '../../../../shared/utils/pluralize';
import { pageKeys } from '../../pageKeys';
import { usePageChangedCount } from '../../hooks/usePageChangedCount';
import { projectsCountLine } from './projectsCountLine';
import { WORKSPACE_PAGE_GUIDE_PLACES } from './settingsGuidePlaces';
import { SETTINGS_PANE_ENTRY } from './settingsPaneEntry';
import { WorkspacePageBody } from './WorkspacePageBody';
import { WorkspaceSettingsFlow, type FlowMode } from './WorkspaceSettingsFlow';
import { planPageOf, workspacePageEntry, type PlanPage } from './workspacePages';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly section?: string;
  readonly initialFlow?: FlowMode;
  readonly requestClose: () => void;
};

export const WorkspaceScopePanel = ({ workspaceId, section, initialFlow, requestClose }: Props) => {
  const hasOtherWorkspace = useAppStore((s) => s.workspaces.some((w) => w.id !== workspaceId));
  const page = planPageOf({ section });
  const entry = workspacePageEntry({ page });
  const ownsSettings = pageKeys({ page }).length > 0;
  const changedCount = usePageChangedCount({ workspaceId, page });
  const projectsMeta = useAppStore((s) => projectsCountLine({ projects: s.projects, workspaceId }));
  const metaByPage: Readonly<Partial<Record<PlanPage, string | undefined>>> = {
    projects: projectsMeta,
  };
  const [flow, setFlow] = useState<{
    readonly page: PlanPage;
    readonly scope: PlanPage | 'all';
    readonly mode: FlowMode;
  } | null>(initialFlow === undefined ? null : { page, scope: 'all', mode: initialFlow });
  const openFlow = flow !== null && flow.page === page ? flow : null;

  const pageEntries: ReadonlyArray<MenuEntry> = ownsSettings
    ? [
        {
          kind: 'item',
          key: 'restore',
          label: 'Restore defaults',
          icon: RotateCcw,
          hint: changedCount === 0 ? undefined : pluralize(changedCount, 'change'),
          isDisabled: changedCount === 0,
          onSelect: () => setFlow({ page, scope: page, mode: 'restore' }),
        },
        {
          kind: 'item',
          key: 'copy',
          label: 'Copy from…',
          icon: Copy,
          isDisabled: !hasOtherWorkspace,
          onSelect: () => setFlow({ page, scope: page, mode: 'copy' }),
        },
        { kind: 'separator', key: 'all-pages' },
      ]
    : [];

  const menu = (
    <OverflowMenu
      label={`${entry.label} actions`}
      entries={[
        ...pageEntries,
        {
          kind: 'item',
          key: 'restore-all',
          label: 'Restore all pages',
          icon: RotateCcw,
          onSelect: () => setFlow({ page, scope: 'all', mode: 'restore' }),
        },
        {
          kind: 'item',
          key: 'copy-all',
          label: 'Copy all pages…',
          icon: Copy,
          isDisabled: !hasOtherWorkspace,
          onSelect: () => setFlow({ page, scope: 'all', mode: 'copy' }),
        },
      ]}
    />
  );

  return (
    <PaneShell
      page="settings"
      key={page}
      animationClassName={SETTINGS_PANE_ENTRY}
      title={entry.label}
      meta={metaByPage[page]}
      actions={menu}
      guide={<PageGuideButton place={WORKSPACE_PAGE_GUIDE_PLACES[page]} />}
      subheader={
        openFlow === null ? undefined : (
          <WorkspaceSettingsFlow
            key={`${openFlow.scope}:${openFlow.mode}`}
            workspaceId={workspaceId}
            scope={openFlow.scope}
            mode={openFlow.mode}
            onClose={() => setFlow(null)}
          />
        )
      }
    >
      <WorkspacePageBody
        workspaceId={workspaceId}
        page={page}
        section={section}
        requestClose={requestClose}
      />
    </PaneShell>
  );
};
