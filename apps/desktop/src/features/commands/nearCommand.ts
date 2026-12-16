import type { CommandId } from './commandId';

export type NearCommand = {
  readonly commandId: CommandId;
  readonly label: string;
  readonly phrase: string;
};
