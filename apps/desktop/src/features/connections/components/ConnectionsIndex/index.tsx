import { useRef } from 'react';
import type { Workspace } from '@goodboy/types';
import { PageTabs, PaneShell, RefreshIconButton, ScrollFade, useScrollMemory } from '@goodboy/ui';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';
import { useNow } from '../../../../shared/hooks/useNow';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { AccountsTab } from '../../accountsTabs';
import { ACCOUNTS_TABS } from '../../accountsTabs';
import { CalendarAccounts } from './CalendarAccounts';
import { MailAccounts } from '../../../mail/components/MailConnect/MailAccounts';
import { useConnectionGroups } from '../../hooks/useConnectionGroups';
import { useConnectionsRefresh } from '../../hooks/useConnectionsRefresh';
import { useToolChecks } from '../../hooks/useToolChecks';
import { connectionsSubtitle } from '../../model/connectionsSubtitle';
import { openConnection } from '../../openConnection';
import { ConnectionsSection } from './ConnectionsSection';
import { IntegrationTile } from './IntegrationTile';
import { ProviderTile } from './ProviderTile';
import { AcpAgents } from '../AcpAgents';
import { AddProviderGrid } from '../AddProviderGrid';
import { CustomProviders } from '../CustomProviders';
import { SetupTile } from './SetupTile';
import { ToolGlyph } from './ToolGlyph';

type Props = {
  readonly workspace: Workspace | null;
  readonly tab: AccountsTab;
  readonly onTabChange: (tab: AccountsTab) => void;
};

const CLOCK_MS = 60_000;

const NO_WORKSPACE = 'Open a workspace to connect tools.';

export const ConnectionsIndex = ({ workspace, tab, onTabChange }: Props) => {
  const workspaceId = workspace?.id ?? null;
  const nowMs = useNow(CLOCK_MS);
  const providers = useAppStore((state) => state.providers);
  const groups = useConnectionGroups({ workspaceId });
  const { refresh, isRefreshing, error } = useConnectionsRefresh({ workspaceId });
  const checkError = useToolChecks({ workspaceId });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const onScroll = useScrollMemory({
    memoryKey: `connections:${workspaceId ?? 'none'}:${tab}`,
    isLoaded: providers.length > 0,
    viewportRef,
  });

  const providerTiles = groups.providers.tiles.map((id) => (
    <ProviderTile
      key={id}
      providerId={id}
      nowMs={nowMs}
      onOpen={() => openConnection({ focus: { kind: 'provider', provider: id } })}
    />
  ));
  const tools = groups.tools;
  const toolTiles =
    workspaceId === null || tools === null
      ? []
      : tools.tiles.map((tool) => (
          <IntegrationTile
            key={tool}
            tool={tool}
            workspaceId={workspaceId}
            onOpen={() => openConnection({ focus: { kind: 'tool', tool } })}
          />
        ));
  const toolSetup =
    tools === null
      ? []
      : tools.setup.map((tool) => (
          <SetupTile
            key={tool}
            id={tool}
            glyph={<ToolGlyph tool={tool} />}
            name={integrationLabel({ provider: tool })}
            verb="Connect"
            onOpen={() => openConnection({ focus: { kind: 'tool', tool } })}
          />
        ));

  return (
    <PaneShell
      page="connections"
      scroll="body"
      contentKey={tab}
      title={NAMES.accounts}
      meta={connectionsSubtitle({ groups })}
      actions={
        <RefreshIconButton
          label={`Refresh ${NAMES.accounts.toLowerCase()}`}
          onClick={refresh}
          isLoading={isRefreshing}
          error={error ?? checkError}
        />
      }
      guide={<PageGuideButton />}
      tabs={
        <PageTabs
          ariaLabel={`${NAMES.accounts} sections`}
          options={ACCOUNTS_TABS}
          value={tab}
          onChange={onTabChange}
        />
      }
    >
      <ScrollFade
        viewportClassName="flex flex-col gap-section pb-section"
        viewportRef={viewportRef}
        onViewportScroll={onScroll}
      >
        {tab === 'providers' ? (
          <>
            <ConnectionsSection
              id="providers"
              label={NAMES.providers}
              tiles={providerTiles}
              setup={[]}
              empty={null}
            />
            <CustomProviders />
            <AcpAgents />
            <AddProviderGrid setup={groups.providers.setup} />
          </>
        ) : null}
        {tab === 'calendar' ? <CalendarAccounts /> : null}
        {tab === 'mail' ? <MailAccounts workspaceId={workspaceId} /> : null}
        {tab === 'integrations' ? (
          <ConnectionsSection
            id="tools"
            label={NAMES.integrations}
            place={workspace === null ? undefined : `For ${workspace.name}`}
            tiles={toolTiles}
            setup={toolSetup}
            empty={workspace === null ? NO_WORKSPACE : null}
          />
        ) : null}
      </ScrollFade>
    </PaneShell>
  );
};
