import { Button, ICON_SIZE } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { PickRow } from '../../../../shared/components/PickRows/PickRow';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { AGENT_NEED } from '../../../providers/agentNeeds';
import type { AgentRow } from '../agentRowOf';
import { accountDetailOf } from './accountDetailOf';

type PickParams = {
  readonly providerId: ProviderId;
};

type Props = {
  readonly rows: ReadonlyArray<AgentRow>;
  readonly onPick: (params: PickParams) => void;
  readonly onPickKey: () => void;
};

export const AccountRows = ({ rows, onPick, onPickKey }: Props) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    {[...rows]
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((row) => (
        <PickRow
          key={row.id}
          icon={<ProviderGlyph id={row.id} size={ICON_SIZE.hero} />}
          title={row.label}
          detail={accountDetailOf({ row })}
          onPick={() => onPick({ providerId: row.id })}
        />
      ))}
    <PickRow
      icon={<ProviderGlyph id="opencode" size={ICON_SIZE.hero} />}
      title="None of these"
      detail={AGENT_NEED.opencode ?? ''}
      onPick={() => onPick({ providerId: 'opencode' })}
    />
    <div className="flex min-w-0 items-center gap-1 pt-1">
      <span className="text-meta text-faint-foreground">Have a key instead?</span>
      <Button size="xs" variant="quiet" onClick={onPickKey}>
        Use an API key
      </Button>
    </div>
  </div>
);
