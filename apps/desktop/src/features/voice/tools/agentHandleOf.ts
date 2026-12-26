import type { HandleTable } from '@goodboy/core/voice';
import type { RawArgs } from '../../commands/rawArgs';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { handleValueOf } from './handleValueOf';

type Params = {
  readonly args: RawArgs;
  readonly handles: HandleTable<ResolvedValue>;
};

export const agentHandleOf = ({ args, handles }: Params): ResolvedValue | null =>
  handleValueOf({ args, name: 'agent', handles, kind: 'agent' }) ??
  handleValueOf({ args, name: 'agent', handles, kind: 'lead' });
