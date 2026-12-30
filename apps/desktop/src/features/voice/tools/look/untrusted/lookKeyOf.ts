import type { RawArgs } from '../../../../commands/rawArgs';

type Params = {
  readonly tool: string;
  readonly args: RawArgs;
};

export const lookKeyOf = ({ tool, args }: Params): string => `${tool} ${JSON.stringify(args)}`;
