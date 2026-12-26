import {
  ArrowRight,
  Copy,
  EyeOff,
  FolderOpen,
  Pin,
  PinOff,
  Square,
  SquareArrowOutUpRight,
  SquarePen,
  SquareTerminal,
  Zap,
} from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import type { HiddenPortSource } from '@goodboy/core/monitoring';
import { revealInFileManager } from '../../../shared/lib/reveal';
import { NAMES } from '../../../shared/utils/names';
import { revealLabelOf } from '../../../shared/utils/revealLabelOf';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { stopProcessesLabelOf } from '../stopProcessesLabelOf';
import { openWebAction } from '../openWebAction';
import type { StopProgress } from '../../../store/slices/monitoring/types';
import type { ActionEnv, ActionRunOutcome, ObjectKindDefinition, PortActionTarget } from '../types';

export const PORT_EDIT_EVENT = 'goodboy:port-edit-description';

export const PORT_FORCE_EVENT = 'goodboy:port-force-stop';

export const PORT_COMMAND_EVENT = 'goodboy:port-show-command';

export type PortEditRequest = {
  readonly port: number;
};

export type PortPidRequest = {
  readonly pid: number;
};

export type PortLayer = 'pinned' | HiddenPortSource;

export type PortHolder = {
  readonly pid: number | null;
  readonly name: string;
  readonly spawnId: string | null;
  readonly owner: string | null;
};

export type PortGroupMember = {
  readonly pid: number;
  readonly spawnId: string | null;
  readonly name: string;
};

export type PortGroup = {
  readonly key: string;
  readonly title: string;
  readonly members: ReadonlyArray<PortGroupMember>;
};

export type PortFacts = {
  readonly port: number | null;
  readonly layer: PortLayer;
  readonly description: string;
  readonly holder?: PortHolder;
  readonly folder?: string | null;
  readonly sessionId?: SessionId | null;
  readonly group?: PortGroup;
};

export type PortKindFacts = PortFacts & {
  readonly stopProgress: StopProgress | null;
};

type FactsParams = {
  readonly facts: PortKindFacts;
};

type StopParams = {
  readonly facts: PortKindFacts;
  readonly env: ActionEnv;
};

const hasPort = ({ facts }: FactsParams): boolean => facts.port !== null;

const isPinned = ({ facts }: FactsParams): boolean =>
  hasPort({ facts }) && facts.layer === 'pinned';

const isListening = ({ facts }: FactsParams): boolean =>
  hasPort({ facts }) && facts.holder !== undefined;

const canStop = ({ facts }: FactsParams): boolean =>
  facts.holder !== undefined && facts.holder.pid !== null;

const stopBlockedReason = ({ facts }: FactsParams): string | null =>
  facts.stopProgress === 'stopping' ? 'Stopping' : null;

type AddressParams = {
  readonly port: number;
};

const addressOf = ({ port }: AddressParams): string => `localhost:${port}`;

const scheduleOf = async ({ facts, env }: StopParams): Promise<'unchanged'> => {
  const holder = facts.holder;
  if (holder === undefined || holder.pid === null) {
    return 'unchanged';
  }
  await env.getState().scheduleStop({
    pid: holder.pid,
    spawnId: holder.spawnId,
    name: holder.name,
  });
  return 'unchanged';
};

type PidEventParams = {
  readonly facts: PortKindFacts;
  readonly event: string;
};

const requestOnRow = ({ facts, event }: PidEventParams): void => {
  const pid = facts.holder?.pid ?? null;
  if (pid === null) {
    return;
  }
  window.dispatchEvent(new CustomEvent<PortPidRequest>(event, { detail: { pid } }));
};

export const PORT_KIND: ObjectKindDefinition<PortActionTarget, PortKindFacts> = {
  noun: 'port',
  facts: ({ state, target }) => {
    const pid = target.facts.holder?.pid ?? null;
    return {
      ...target.facts,
      stopProgress:
        pid === null
          ? null
          : state.monitorPendingStops[pid] === undefined
            ? (state.monitorStopping[pid] ?? null)
            : 'stopping',
    };
  },
  actions: [
    {
      id: 'port.openInBrowser',
      label: 'Open in browser',
      icon: SquareArrowOutUpRight,
      group: 'next',
      when: isListening,
      run: ({ facts, env }) => {
        if (facts.port === null) {
          return;
        }
        return openWebAction({ url: `http://${addressOf({ port: facts.port })}`, env });
      },
    },
    {
      id: 'port.stopAll',
      label: ({ facts }) => stopProcessesLabelOf({ count: facts.group?.members.length ?? 0 }),
      icon: Square,
      group: 'stop',
      when: ({ facts }) => (facts.group?.members.length ?? 0) > 0,
      run: async ({ facts, env }): Promise<ActionRunOutcome> => {
        for (const member of facts.group?.members ?? []) {
          await env.getState().scheduleStop({
            pid: member.pid,
            spawnId: member.spawnId,
            name: member.name,
          });
        }
        return 'unchanged';
      },
    },
    {
      id: 'port.reveal',
      label: () => revealLabelOf(),
      icon: FolderOpen,
      group: 'open',
      placement: ({ facts }) => (facts.group === undefined ? 'palette' : 'everywhere'),
      when: ({ facts }) => facts.folder != null,
      run: async ({ facts }) => {
        if (facts.folder == null) {
          return;
        }
        await revealInFileManager({ path: facts.folder });
      },
    },
    {
      id: 'port.goToSession',
      label: NAMES.openSession,
      icon: ArrowRight,
      group: 'open',
      when: ({ facts }) => facts.sessionId != null,
      run: ({ facts, env }) => {
        if (facts.sessionId == null) {
          return;
        }
        env.getState().navigate({ to: sessionPlace({ sessionId: facts.sessionId }) });
      },
    },
    {
      id: 'port.pin',
      label: 'Pin',
      icon: Pin,
      group: 'act',
      when: ({ facts }) => hasPort({ facts }) && !isPinned({ facts }),
      run: async ({ facts, env }) => {
        if (facts.port === null) {
          return;
        }
        await env.getState().pinPort({ port: facts.port, description: facts.description });
      },
    },
    {
      id: 'port.editDescription',
      label: 'Edit description',
      icon: SquarePen,
      group: 'act',
      when: isPinned,
      run: ({ facts }) => {
        if (facts.port === null) {
          return;
        }
        window.dispatchEvent(
          new CustomEvent<PortEditRequest>(PORT_EDIT_EVENT, { detail: { port: facts.port } }),
        );
      },
    },
    {
      id: 'port.unpin',
      label: 'Unpin',
      icon: PinOff,
      group: 'act',
      isUndoable: true,
      when: isPinned,
      run: async ({ facts, env }) => {
        if (facts.port === null) {
          return;
        }
        await env.getState().unpinPort({ port: facts.port });
      },
    },
    {
      id: 'port.stop',
      label: 'Stop',
      icon: Square,
      group: 'stop',
      slot: () => 'hover',
      when: ({ facts }) => canStop({ facts }) && facts.stopProgress !== 'still-running',
      blockedReason: stopBlockedReason,
      run: ({ facts, env }) => scheduleOf({ facts, env }),
    },
    {
      id: 'port.forceStop',
      label: 'Force stop',
      icon: Zap,
      group: 'stop',
      placement: 'palette',
      description: ({ facts }) =>
        facts.stopProgress === 'still-running' ? "It didn't stop on its own" : null,
      when: canStop,
      blockedReason: stopBlockedReason,
      run: ({ facts }) => {
        requestOnRow({ facts, event: PORT_FORCE_EVENT });
        return 'unchanged';
      },
    },
    {
      id: 'port.hide',
      label: 'Hide',
      icon: EyeOff,
      group: 'act',
      isUndoable: true,
      when: ({ facts }) => hasPort({ facts }) && !isPinned({ facts }),
      run: async ({ facts, env }) => {
        if (facts.layer === 'pinned' || facts.port === null) {
          return;
        }
        await env.getState().hidePort({ port: facts.port, source: facts.layer });
      },
    },
    {
      id: 'port.copyAddress',
      label: 'Copy URL',
      icon: Copy,
      group: 'copy',
      when: isListening,
      run: ({ facts, env }) => {
        if (facts.port === null) {
          return;
        }
        return env.copyText({ text: `http://${addressOf({ port: facts.port })}` });
      },
    },
    {
      id: 'port.showCommand',
      label: 'Show command line',
      icon: SquareTerminal,
      group: 'open',
      placement: 'palette',
      when: canStop,
      run: ({ facts }) => {
        requestOnRow({ facts, event: PORT_COMMAND_EVENT });
      },
    },
  ],
};
