import { useState } from 'react';
import type { PermissionRule, ProviderId } from '@goodboy/types';
import { IconButton, StatusDot } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import { describeRule } from '../../utils/describeRule';
import { RuleProviderChips } from './RuleProviderChips';

type Props = {
  readonly rule: PermissionRule;
  readonly activeProviders: ReadonlyArray<ProviderId>;
  readonly onRemove: (rule: PermissionRule) => Promise<void>;
};

const DECISION_COPY = {
  allow: { word: 'Allow', tone: 'success' },
  ask: { word: 'Ask', tone: 'warning' },
  deny: { word: 'Never', tone: 'danger' },
} as const;

export const RuleRow = ({ rule, activeProviders, onRemove }: Props) => {
  const [isRemoving, setIsRemoving] = useState(false);
  const decision = DECISION_COPY[rule.decision];
  const what = describeRule({ pattern: rule.pattern });
  const where = rule.scope === 'global' ? 'in every workspace' : 'in this workspace';

  return (
    <li className="flex min-h-9 min-w-0 items-center gap-default">
      <span className="flex w-16 shrink-0 items-center gap-tight text-ui text-foreground">
        <StatusDot tone={decision.tone} />
        {decision.word}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-tight">
        <span className="min-w-0 truncate text-ui text-foreground">{what}</span>
        <span className="shrink-0 text-meta text-muted-foreground">{where}</span>
        <RuleProviderChips rule={rule} activeProviders={activeProviders} />
      </span>
      <IconButton
        icon={X}
        size="sm"
        variant="ghost"
        label={`Remove rule: ${what}`}
        busy={isRemoving}
        onClick={() => {
          setIsRemoving(true);
          void onRemove(rule).finally(() => setIsRemoving(false));
        }}
      />
    </li>
  );
};
