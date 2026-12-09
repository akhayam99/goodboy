import { useState } from 'react';
import { customProviderMark } from '@goodboy/core/providers';
import type { AcpAgent } from '@goodboy/types';
import { ConfirmPopover, ICON_SIZE, IconButton } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';

type Props = {
  readonly agent: AcpAgent;
};

export const AcpAgentRow = ({ agent }: Props) => {
  const removeAcpAgent = useAppStore((state) => state.removeAcpAgent);
  const [isArmed, setIsArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    try {
      await removeAcpAgent({ id: agent.id });
    } catch {
      setError("Couldn't remove it. Try again.");
      setIsArmed(false);
    }
  };

  return (
    <li className="flex items-center gap-default rounded-lg border border-border-soft bg-elevated p-tight">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-fill text-ui text-muted-foreground"
      >
        {customProviderMark({ name: agent.name })}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-foreground">{agent.name}</span>
        <span className="truncate text-meta text-faint-foreground">
          {[agent.command, ...agent.args].join(' ')}
        </span>
        {error === null ? null : <span className="text-meta text-danger">{error}</span>}
      </div>
      <ConfirmPopover
        role="danger"
        icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
        title={`Remove "${agent.name}"?`}
        description="Removes the agent from this Mac and from the picker."
        confirmLabel={`Remove ${agent.name}`}
        isOpen={isArmed}
        onConfirm={() => void remove()}
        onCancel={() => setIsArmed(false)}
        trigger={() => (
          <IconButton
            icon={Trash2}
            label={`Remove ${agent.name}`}
            onClick={() => setIsArmed(true)}
          />
        )}
      />
    </li>
  );
};
