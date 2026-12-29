import type { RawArgs } from '../../commands/rawArgs';

type Params = {
  readonly args: RawArgs;
  readonly name: string;
};

export const argTextOf = ({ args, name }: Params): string | undefined => {
  const raw = args[name];
  return typeof raw === 'string' ? raw : undefined;
};
