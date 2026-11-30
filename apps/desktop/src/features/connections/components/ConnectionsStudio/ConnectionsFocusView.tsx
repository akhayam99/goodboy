import { useState } from 'react';
import type { Workspace } from '@goodboy/types';
import type { AccountsTab } from '../../accountsTabs';
import type { ConnectionsFocus } from '../../connectionsFocus';
import { openConnection } from '../../openConnection';
import { ConnectionsIndex } from '../ConnectionsIndex';
import { IntegrationDetail } from '../IntegrationDetail';
import { ProviderDetail } from '../ProviderDetail';

type Props = {
  readonly currentWorkspace: Workspace | null;
  readonly focus: ConnectionsFocus | null;
};

type TabParams = {
  readonly focus: ConnectionsFocus | null;
};

const tabOfFocus = ({ focus }: TabParams): AccountsTab | null => {
  if (focus === null) {
    return null;
  }
  return focus.kind === 'tool' ? 'integrations' : 'providers';
};

export const ConnectionsFocusView = ({ currentWorkspace, focus }: Props) => {
  const [tab, setTab] = useState<AccountsTab>(tabOfFocus({ focus }) ?? 'providers');
  const [seenFocus, setSeenFocus] = useState(focus);
  if (seenFocus !== focus) {
    setSeenFocus(focus);
    const focusTab = tabOfFocus({ focus });
    if (focusTab !== null) {
      setTab(focusTab);
    }
  }
  const index = <ConnectionsIndex workspace={currentWorkspace} tab={tab} onTabChange={setTab} />;
  if (focus === null) {
    return index;
  }
  if (focus.kind === 'provider') {
    return (
      <ProviderDetail
        key={focus.provider}
        focus={focus}
        workspaceId={currentWorkspace?.id ?? null}
      />
    );
  }
  if (currentWorkspace === null) {
    return index;
  }
  return (
    <IntegrationDetail
      key={focus.tool}
      workspaceId={currentWorkspace.id}
      workspaceName={currentWorkspace.name}
      tool={focus.tool}
      onUp={() => openConnection({ focus: null, isUp: true })}
    />
  );
};
