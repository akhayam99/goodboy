import { argsMatchSchema } from './argsMatchSchema';
import type { ArgSchema } from './argSchema';
import type { ResolvedArgs } from './resolvedArgs';

type Params<A> = {
  readonly schema: ArgSchema<A>;
  readonly args: ResolvedArgs;
};

export const typedArgsOf = <A>({ schema, args }: Params<A>): A | null =>
  [args].find((candidate): candidate is ResolvedArgs & A =>
    argsMatchSchema({ schema, args: candidate }),
  ) ?? null;
