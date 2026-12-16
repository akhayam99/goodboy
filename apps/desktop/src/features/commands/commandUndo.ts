import type { CommandId } from './commandId';

export type CommandUndo = 'toast' | { readonly inverse: CommandId } | 'none';
