import { useState, type ReactNode } from 'react';
import { Button, ICON_SIZE, Notice } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { PickRow } from '../../../../shared/components/PickRows/PickRow';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAppStore } from '../../../../store';
import { accountPlanOf } from '../../../../store/slices/providers/accountPlanOf';
import { KeyConnect } from '../../../providers/components/KeyConnect';
import { ProviderConnect } from '../../../providers/components/ProviderConnect';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import { accountLineOf } from '../accountLineOf';
import { LaunchStep } from '../LaunchStep';
import type { LaunchAgent } from '../useLaunchAgent';
import { AccountRows } from './AccountRows';
import { countWordOf } from './countWordOf';
import { ReadyAgents } from './ReadyAgents';
import { readyLineOf } from './readyLineOf';
import type { SetupTarget } from './setupTarget';
import { computerWord } from '../../../../shared/platform/computerWord';

const KEY_PROVIDERS: ReadonlyArray<ProviderId> = ['moonshot', 'openrouter'];

type Props = {
  readonly agent: LaunchAgent;
  readonly isCurrent: boolean;
  readonly isLocked: boolean;
  readonly onChange: () => void;
  readonly onChosen: () => void;
};

type ChooseParams = {
  readonly providerId: ProviderId;
};

type BackParams = {
  readonly label: string;
  readonly next: SetupTarget | null;
};

type View = {
  readonly title: string;
  readonly help: string | null;
  readonly end: ReactNode;
  readonly body: ReactNode;
};

export const AgentStep = ({ agent, isCurrent, isLocked, onChange, onChosen }: Props) => {
  const { agentId, ready, rows, isLooking, error, choose } = agent;
  const [target, setTarget] = useState<SetupTarget | null>(null);
  const account = useAppStore((state) =>
    agentId === null
      ? null
      : accountLineOf({
          identity: state.providers.find((provider) => provider.id === agentId)?.identity ?? null,
          plan: accountPlanOf({ state, providerId: agentId }),
          reason: state.authResults?.[agentId]?.reason ?? null,
        }),
  );

  if (isLooking) {
    return (
      <LaunchStep
        ordinal={1}
        status="working"
        title={`Looking for agents on this ${computerWord()}`}
      />
    );
  }

  if (!isCurrent && agentId !== null) {
    return (
      <LaunchStep
        ordinal={1}
        status="done"
        title={`${PROVIDER_LABEL[agentId]} is ready`}
        help={readyLineOf({ agentId, account, ready, rows })}
        end={
          <Button
            size="sm"
            variant="quiet"
            isFlush
            disabled={isLocked}
            aria-label="Change the agent"
            onClick={() => {
              setTarget(null);
              onChange();
            }}
          >
            Change
          </Button>
        }
      />
    );
  }

  const take = ({ providerId }: ChooseParams): void => {
    void choose({ providerId }).then(() => {
      setTarget(null);
      onChosen();
    });
  };

  const back = ({ label, next }: BackParams) => (
    <Button size="sm" variant="quiet" isFlush onClick={() => setTarget(next)}>
      {label}
    </Button>
  );

  const accounts: SetupTarget | null = ready.length === 0 ? null : { kind: 'accounts' };

  const viewOf = (): View => {
    if (target?.kind === 'agent') {
      const { providerId } = target;
      return {
        title: `Set up ${PROVIDER_LABEL[providerId]}`,
        help: null,
        end: back({ label: 'Choose another', next: accounts }),
        body: (
          <ProviderConnect
            key={providerId}
            providerId={providerId}
            hasHead={false}
            onDone={() => take({ providerId })}
          />
        ),
      };
    }
    if (target?.kind === 'key') {
      const { providerId } = target;
      return {
        title: `Set up ${PROVIDER_LABEL[providerId]}`,
        help: null,
        end: back({ label: 'Choose another', next: { kind: 'keys' } }),
        body: (
          <KeyConnect
            key={providerId}
            providerId={providerId}
            hasHead={false}
            onDone={() => take({ providerId })}
          />
        ),
      };
    }
    if (target?.kind === 'keys') {
      return {
        title: 'Which key do you have?',
        help: null,
        end: back({ label: 'Back', next: accounts }),
        body: (
          <div className="flex min-w-0 flex-col gap-0.5">
            {KEY_PROVIDERS.map((providerId) => (
              <PickRow
                key={providerId}
                icon={<ProviderGlyph id={providerId} size={ICON_SIZE.hero} />}
                title={PROVIDER_LABEL[providerId]}
                detail="Runs through OpenCode"
                onPick={() => setTarget({ kind: 'key', providerId })}
              />
            ))}
          </div>
        ),
      };
    }
    if (ready.length > 0 && target === null) {
      return {
        title:
          ready.length === 1
            ? 'Who works first?'
            : `${countWordOf({ count: ready.length })} agents are ready. Who works first?`,
        help: 'You can change the order whenever you like.',
        end: back({ label: 'Add another', next: { kind: 'accounts' } }),
        body: <ReadyAgents ready={ready} onPick={take} />,
      };
    }
    return {
      title: 'Which of these accounts do you have?',
      help: 'One is enough to start.',
      end: ready.length === 0 ? null : back({ label: 'Back', next: null }),
      body: (
        <AccountRows
          rows={rows.filter((row) => !ready.includes(row.id) || !row.canVouch)}
          onPick={({ providerId }) => setTarget({ kind: 'agent', providerId })}
          onPickKey={() => setTarget({ kind: 'keys' })}
        />
      ),
    };
  };

  const view = viewOf();
  return (
    <LaunchStep ordinal={1} status="current" title={view.title} help={view.help} end={view.end}>
      <div className="flex min-w-0 flex-col gap-tight">
        {view.body}
        {error === null ? null : (
          <Notice
            tone="danger"
            placement="inline"
            role="alert"
            title="Couldn't save who works first"
            body={error}
          />
        )}
      </div>
    </LaunchStep>
  );
};
