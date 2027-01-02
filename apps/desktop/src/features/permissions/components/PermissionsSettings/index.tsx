import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { Band, Button, EmptyLine, ErrorStrip, SkeletonRows } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useToast } from '../../../../shared/components/Toast';
import { undoable } from '../../../../shared/utils/undoable';
import { usePermissionRules } from '../../hooks/usePermissionRules';
import { SettingsFold } from '../../../../shared/components/SettingsFold';
import { hasIgnoredDeny } from '../../utils/providerSupport';
import { SettingAnchor } from '../../../settings/settingRowAnchor';
import { IgnoredDenyNotice } from './IgnoredDenyNotice';
import { ProviderSupportTable } from './ProviderSupportTable';
import { PERMISSION_RULES_LABEL } from '../../permissionRulesLabel';
import { RuleRow } from './RuleRow';
import { AddRuleForm } from './AddRuleForm';
import { RecentDecisionsFold } from './RecentDecisionsFold';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly trust: ReactNode;
  readonly secrets: ReactNode;
};

export const PermissionsSettings = ({ workspaceId, trust, secrets }: Props) => {
  const workspaceName = useAppStore(
    (s) => s.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? null,
  );
  const activeProviders = useAppStore(
    useShallow((s): ReadonlyArray<ProviderId> => {
      const providers = s.sessions
        .filter((session) => session.workspaceId === workspaceId)
        .flatMap((session) => [
          session.providerPreference.defaultProvider,
          ...(session.providerPreference.enabledProviders ?? []),
        ]);
      return [...new Set(providers)].sort();
    }),
  );
  const reportError = useAppStore((s) => s.reportError);
  const { showToast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const rules = usePermissionRules({ workspaceId });

  const addRule = async (rule: Parameters<typeof rules.add>[0]): Promise<boolean> => {
    try {
      await rules.add(rule);
      return true;
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't add the rule",
        error,
        workspaceId,
      });
      return false;
    }
  };

  const removeRule = async (rule: Parameters<typeof rules.remove>[0]) => {
    try {
      await rules.remove(rule);
      undoable({
        showToast,
        message: 'Rule removed',
        undo: () => rules.restore(rule),
      });
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't remove the rule",
        error,
        workspaceId,
      });
    }
  };

  return (
    <>
      <SettingAnchor rowKey="permission-rules">
        <Band
          inset="content"
          label={PERMISSION_RULES_LABEL}
          ariaLabel={PERMISSION_RULES_LABEL}
          headingLevel={2}
          action={
            isAdding ? undefined : (
              <Button size="sm" variant="ghost" onClick={() => setIsAdding(true)}>
                Add rule
              </Button>
            )
          }
        >
          <p className="text-ui text-muted-foreground">
            Of the agents, only Claude agents keep to them. A push, a pull request or a merge that
            Of the agents, only Claude agents keep to them. A push, a pull request or a merge that
            goes against one waits for you. Each one is for this workspace or for all of them. Read
            only wins over an Allow.
          </p>
          {isAdding ? <AddRuleForm onAdd={addRule} onClose={() => setIsAdding(false)} /> : null}
          <ErrorStrip labels={['permission rules']} error={rules.error} onRetry={rules.retry} />
          {rules.isLoading && rules.rules.length === 0 ? (
            <SkeletonRows label="Loading rules" />
          ) : null}
          {!rules.isLoading && rules.error === null && rules.rules.length === 0 ? (
            <EmptyLine>
              No rules yet. When an agent asks, you can keep your answer as a rule.
            </EmptyLine>
          ) : null}
          {rules.rules.length > 0 ? (
            <ul aria-label="Permission rules" className="flex flex-col">
              {rules.rules.map((rule) => (
                <RuleRow
                  key={rule.id}
                  rule={rule}
                  activeProviders={activeProviders}
                  onRemove={removeRule}
                />
              ))}
            </ul>
          ) : null}
          {workspaceName !== null && hasIgnoredDeny({ rules: rules.rules, activeProviders }) ? (
            <IgnoredDenyNotice activeProviders={activeProviders} />
          ) : null}
        </Band>
      </SettingAnchor>
      {trust}
      <div className="flex flex-col gap-tight">
        <RecentDecisionsFold workspaceId={workspaceId} />
        <SettingsFold label="What each agent account can hold to">
          <ProviderSupportTable />
        </SettingsFold>
        {secrets}
      </div>
    </>
  );
};
