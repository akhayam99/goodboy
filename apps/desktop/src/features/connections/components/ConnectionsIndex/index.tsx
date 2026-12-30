import { useRef, useState } from 'react';
import type { Workspace } from '@goodboy/types';
import {
  Button,
  EmptyLine,
  ICON_SIZE,
  PaneShell,
  RefreshIconButton,
  ScrollFade,
  useScrollMemory,
} from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';
import { useNow } from '../../../../shared/hooks/useNow';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { useConnectionGroups } from '../../hooks/useConnectionGroups';
import { useConnectionsRefresh } from '../../hooks/useConnectionsRefresh';
import { useToolChecks } from '../../hooks/useToolChecks';
import { connectionsSubtitle } from '../../model/connectionsSubtitle';
import { AcpAgentRow } from '../AcpAgents/AcpAgentRow';
import { AddProviderGrid } from '../AddProviderGrid';
import { CustomProviderRow } from '../CustomProviders/CustomProviderRow';
import { AccountsSection } from './AccountsSection';
import { AlsoConnects } from './AlsoConnects';
import { AssistantReadRows } from './AssistantReadRows';
import { CalendarAccounts } from './CalendarAccounts';
import { MailRows } from './MailRows';
import { ProviderRow } from './ProviderRow';
import { ToolRow } from './ToolRow';

type Props = {
  readonly workspace: Workspace | null;
};

const CLOCK_MS = 60_000;

const NO_WORKSPACE = 'Open a workspace to connect tools.';

export const ConnectionsIndex = ({ workspace }: Props) => {
  const workspaceId = workspace?.id ?? null;
  const nowMs = useNow(CLOCK_MS);
  const providers = useAppStore((state) => state.providers);
  const customProviders = useAppStore((state) => state.customProviders);
  const acpAgents = useAppStore((state) => state.acpAgents);
  const groups = useConnectionGroups({ workspaceId });
  const { refresh, isRefreshing, error } = useConnectionsRefresh({ workspaceId });
  const checkError = useToolChecks({ workspaceId });
  const [isAdding, setIsAdding] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const onScroll = useScrollMemory({
    memoryKey: `connections:${workspaceId ?? 'none'}`,
    isLoaded: providers.length > 0,
    viewportRef,
  });
  const hasNoAgent =
    providers.length > 0 &&
    groups.providers.readyCount === 0 &&
    customProviders.length === 0 &&
    acpAgents.length === 0;
  const isAddOpen = isAdding || hasNoAgent;
  const { tools } = groups;

  return (
    <PaneShell
      page="connections"
      scroll="body"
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
    >
      <ScrollFade
        viewportClassName="flex flex-col gap-section pb-section"
        viewportRef={viewportRef}
        onViewportScroll={onScroll}
      >
        <AccountsSection
          id="agents"
          label="Agents"
          action={
            hasNoAgent ? undefined : (
              <Button
                size="sm"
                variant={isAddOpen ? 'ghost' : 'quiet'}
                aria-expanded={isAddOpen}
                onClick={() => setIsAdding(!isAdding)}
              >
                {isAddOpen ? null : <Plus size={ICON_SIZE.row} aria-hidden />}
                {isAddOpen ? 'Close' : 'Add an agent'}
              </Button>
            )
          }
          rows={
            groups.providers.tiles.length + customProviders.length + acpAgents.length ===
            0 ? null : (
              <>
                {groups.providers.tiles.map((id) => (
                  <ProviderRow key={id} providerId={id} nowMs={nowMs} />
                ))}
                {customProviders.map((provider) => (
                  <CustomProviderRow key={provider.id} provider={provider} />
                ))}
                {acpAgents.map((agent) => (
                  <AcpAgentRow key={agent.id} agent={agent} />
                ))}
              </>
            )
          }
        >
          {isAddOpen ? <AddProviderGrid setup={groups.providers.setup} /> : null}
        </AccountsSection>
        <AccountsSection
          id="tools"
          label="Code and tasks"
          {...(workspace === null ? {} : { place: `for ${workspace.name}` })}
          rows={
            workspaceId === null || tools === null || tools.tiles.length === 0
              ? null
              : tools.tiles.map((tool) => (
                  <ToolRow key={tool} tool={tool} workspaceId={workspaceId} nowMs={nowMs} />
                ))
          }
        >
          {workspaceId === null || tools === null ? (
            <EmptyLine>{NO_WORKSPACE}</EmptyLine>
          ) : (
            <AlsoConnects
              key={workspaceId}
              workspaceId={workspaceId}
              tools={tools.setup}
              hasSome={tools.tiles.length > 0}
            />
          )}
        </AccountsSection>
        <CalendarAccounts />
        <MailRows workspaceId={workspaceId} />
        <AssistantReadRows workspaceId={workspaceId} />
      </ScrollFade>
    </PaneShell>
  );
};
