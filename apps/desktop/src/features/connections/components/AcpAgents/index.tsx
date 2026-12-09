import { useState } from 'react';
import { ACP_PRESETS, type AcpPreset } from '@goodboy/core/providers';
import { Button, EmptyLine, SectionHeader } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import type { AcpAgent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { AcpAgentRow } from './AcpAgentRow';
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

  return (
    <section aria-label={NAMES.customAgents} className="flex flex-col gap-3">
      <SectionHeader
        label={NAMES.customAgents}
        headingLevel={2}
        meta={
          <span className="text-meta text-faint-foreground">
            Any agent that speaks the Agent Client Protocol: its command, arguments and name.
          </span>
        }
        action={
          adding === null ? (
            <div className="flex items-center gap-2">
              {offered.map((preset) => (
                <Button
                  key={preset.key}
                  size="sm"
                  variant="quiet"
                  onClick={() => setAdding({ preset })}
                >
                  <Plus aria-hidden />
                  {`Add ${preset.name}`}
                </Button>
              ))}
              <Button size="sm" variant="quiet" onClick={() => setAdding({ preset: null })}>
                <Plus aria-hidden />
                Add an agent
              </Button>
            </div>
          ) : null
        }
      />
      {agents.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {agents.map((agent) => (
            <AcpAgentRow key={agent.id} agent={agent} />
          ))}
        </ul>
      ) : null}
      {isLoaded && agents.length === 0 && adding === null ? (
        <EmptyLine>No agent of your own yet</EmptyLine>
      ) : null}
      {adding === null ? null : (
        <AddAcpAgentForm
          key={adding.preset?.key ?? 'custom'}
          preset={adding.preset}
          onDone={() => setAdding(null)}
        />
      )}
    </section>
  );
};
