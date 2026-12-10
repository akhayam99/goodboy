import { useState } from 'react';
import { ACP_PRESETS, type AcpPreset } from '@goodboy/core/providers';
import { EmptyLine } from '@goodboy/ui';
import type { AcpAgent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { CustomSection } from '../CustomSection';
import { AcpAgentRow } from './AcpAgentRow';
import { AcpPresetSuggestions } from './AcpPresetSuggestions';
import { AddAcpAgentForm } from './AddAcpAgentForm';

type Adding = { readonly preset: AcpPreset | null } | null;

type PresetParams = {
  readonly agents: ReadonlyArray<AcpAgent>;
  readonly preset: AcpPreset;
};

const isPresetAdded = ({ agents, preset }: PresetParams): boolean =>
  agents.some(
    (agent) => [agent.command, ...agent.args].join(' ') === `${preset.command} ${preset.argsText}`,
  );

export const AcpAgents = () => {
  const agents = useAppStore((state) => state.acpAgents);
  const isLoaded = useAppStore((state) => state.isAcpAgentsLoaded);
  const [adding, setAdding] = useState<Adding>(null);
  const offered = ACP_PRESETS.filter((preset) => !isPresetAdded({ agents, preset }));
  const isIdle = adding === null;

  return (
    <CustomSection
      label={NAMES.customAgents}
      description="Any agent that speaks the Agent Client Protocol"
      addLabel="Add an agent"
      isAddHidden={!isIdle}
      onAdd={() => setAdding({ preset: null })}
    >
      {agents.length > 0 ? (
        <ul className="flex flex-col gap-tight">
          {agents.map((agent) => (
            <AcpAgentRow key={agent.id} agent={agent} />
          ))}
        </ul>
      ) : null}
      {isLoaded && agents.length === 0 && isIdle ? (
        <EmptyLine>No agent of your own yet</EmptyLine>
      ) : null}
      {isLoaded && isIdle && offered.length > 0 ? (
        <AcpPresetSuggestions presets={offered} onPick={(preset) => setAdding({ preset })} />
      ) : null}
      {adding === null ? null : (
        <AddAcpAgentForm
          key={adding.preset?.key ?? 'custom'}
          preset={adding.preset}
          onDone={() => setAdding(null)}
        />
      )}
    </CustomSection>
  );
};
