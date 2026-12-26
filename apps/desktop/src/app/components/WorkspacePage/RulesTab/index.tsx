import { useCallback } from 'react';
import { useAppStore } from '../../../../store';
import {
  rulesSectionEntryOf,
  type RulesSection,
} from '../../../../features/workspace/rulesSection';
import type { WorkspaceTabProps } from '../tabProps';
import { RulesRail } from './RulesRail';
import { RulesSectionBody } from './RulesSectionBody';

export const RulesTab = ({ workspaceId, section }: WorkspaceTabProps) => {
  const amendStudio = useAppStore((state) => state.amendStudio);
  const entry = rulesSectionEntryOf({ section });
  const select = useCallback(
    (next: RulesSection) =>
      amendStudio({ studio: { kind: 'workspace', tab: 'rules', section: next } }),
    [amendStudio],
  );
  return (
    <div className="flex min-w-0 items-start gap-section">
      <div className="sticky top-0 w-56 shrink-0 self-start">
        <RulesRail current={entry.id} onSelect={select} />
      </div>
      <div className="flex min-w-0 max-w-[var(--form)] flex-1 flex-col gap-section">
        <p className="text-ui text-muted-foreground">{entry.question}</p>
        <RulesSectionBody key={entry.id} workspaceId={workspaceId} section={entry.id} />
      </div>
    </div>
  );
};
