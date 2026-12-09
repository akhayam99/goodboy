import { useMemo, useState } from 'react';
import {
  PROVIDER_CAPABILITIES,
  isModelHidden,
  resolveStoredModelSelection,
  roleModelSetPreference,
} from '@goodboy/core/providers';
import { AUTO_OWN_PROVIDERS } from '@goodboy/core/auto';
import type {
  AgentRole,
  ProviderId,
  RoleModelChoice,
  RoleModelPreference,
  WorkspaceId,
} from '@goodboy/types';
import { Collapsible, cn, TruncatedText } from '@goodboy/ui';
import { useHiddenModels } from '../../../../hooks/useHiddenModels';
import { useResolution } from '../../../../hooks/useResolution';
import { hiddenModelNote } from '../hiddenModelNote';
import { RoleCandidates } from './RoleCandidates';
import { RoleHowItRuns } from './RoleHowItRuns';
import { RoleModelSet } from './RoleModelSet';
import { RoleModelCells } from './RoleModelCells';
import { roleRunFacts } from './roleRunFacts';
import { resolutionNote } from '../resolutionNote';
import { roleSetEntries } from '../../../../roleSetEntries';
import { roleSetNoun } from '../../../../roleSetNoun';
import { ROLE_GRID } from '../roleGrid';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly role: AgentRole;
  readonly label: string;
  readonly help: string;
  readonly preference: RoleModelPreference | null;
  readonly isParallelOn: boolean;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
  readonly disabled: boolean;
  readonly onChange: (preference: RoleModelPreference | null) => void;
};

export const RoleRow = ({
  workspaceId,
  role,
  label,
  help,
  preference,
  isParallelOn,
  connectedProviderIds,
  disabled,
  onChange,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const scope = role === 'auto' ? { providers: AUTO_OWN_PROVIDERS } : {};
  const resolution = useResolution({ role, workspaceId, ...scope });
  const auto = useResolution({ role, workspaceId, isAutoOnly: true, ...scope });
  const small = useResolution({ role, workspaceId, isAutoOnly: true, size: 'small', ...scope });
  const large = useResolution({ role, workspaceId, isAutoOnly: true, size: 'large', ...scope });
  const facts = useMemo(
    () => roleRunFacts({ role, auto, sized: { small, large }, isParallelOn }),
    [role, auto, small, large, isParallelOn],
  );
  const skippedLine = resolutionNote({ resolution });
  const entries = useMemo(() => roleSetEntries({ preference }), [preference]);
  const hidden = useHiddenModels();
  const firstLive = entries.find((entry) => !entry.isGone) ?? null;
  const isFirstHidden =
    firstLive !== null &&
    isModelHidden({
      provider: firstLive.choice.providerId,
      hidden,
      key: resolveStoredModelSelection({
        provider: firstLive.choice.providerId,
        id: firstLive.choice.model,
      }).selection.key,
    });
  const hiddenNote =
    isFirstHidden && firstLive !== null
      ? hiddenModelNote({
          provider: firstLive.choice.providerId,
          model: firstLive.choice.model,
        })
      : help;
  const summary = hiddenNote;
  const isSummaryNoted = isFirstHidden;
  const availableProviderIds = connectedProviderIds.filter(
    (candidate) => PROVIDER_CAPABILITIES[candidate].models.length > 0,
  );

  const write = (choices: ReadonlyArray<RoleModelChoice>) => {
    onChange(roleModelSetPreference({ choices, effort: preference?.effort ?? facts.auto.effort }));
  };
  const choices = entries.map((entry) => entry.choice);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <span data-role-grid="" className={ROLE_GRID.row}>
          <span className={ROLE_GRID.name}>{label}</span>
          <TruncatedText
            className={cn(
              ROLE_GRID.job,
              isSummaryNoted ? 'text-muted-foreground' : 'text-faint-foreground',
            )}
          >
            {summary}
          </TruncatedText>
          <RoleModelCells
            provider={resolution.provider}
            model={resolution.model}
            effort={resolution.effort}
            moreCount={Math.max(entries.length - 1, 0)}
            isPinned={preference !== null}
            skippedReason={skippedLine}
          />
        </span>
      }
    >
      {isOpen ? (
        <div className="flex flex-col gap-default pt-1">
          <RoleHowItRuns label={label} facts={facts} />
          {role === 'auto' ? null : (
            <RoleCandidates workspaceId={workspaceId} role={role} label={label} />
          )}
          <RoleModelSet
            label={label}
            title={`Models for ${roleSetNoun(role)}`}
            entries={entries}
            auto={facts.auto}
            connectedProviders={availableProviderIds}
            disabled={disabled}
            onAdd={(choice) => write([...choices, choice])}
            onRemove={(index) => write(choices.filter((_, at) => at !== index))}
            onMove={({ index, offset }) => {
              const target = index + offset;
              if (target < 0 || target >= choices.length) {
                return;
              }
              const next = [...choices];
              const [moved] = next.splice(index, 1);
              if (moved === undefined) {
                return;
              }
              next.splice(target, 0, moved);
              write(next);
            }}
          />
        </div>
      ) : null}
    </Collapsible>
  );
};
