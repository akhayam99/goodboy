import { oncePatternText, type ActionTarget } from './permissionActionPatterns';

const NAME_GRANT = 'name:';

type PrefixParams = {
  readonly nameOnlyAgent: string;
};

type Params = ActionTarget & {
  readonly nameOnlyAgent: string | null;
};

type TurnParams = {
  readonly grants: ReadonlyArray<string>;
  readonly nameOnlyAgent: string | null;
};

const agentPrefixOf = ({ nameOnlyAgent }: PrefixParams): string =>
  `${NAME_GRANT}${JSON.stringify(nameOnlyAgent)}:`;

export const onceGrantOf = ({
  toolName,
  input,
  nameOnlyAgent,
  isWindows = false,
}: Params): string | null =>
  nameOnlyAgent === null
    ? oncePatternText({ toolName, input, isWindows })
    : `${agentPrefixOf({ nameOnlyAgent })}${toolName}`;

export const grantsForTurnOf = ({ grants, nameOnlyAgent }: TurnParams): ReadonlyArray<string> => {
  if (nameOnlyAgent === null) {
    return grants.filter((grant) => !grant.startsWith(NAME_GRANT));
  }
  const prefix = agentPrefixOf({ nameOnlyAgent });
  return grants.flatMap((grant) => (grant.startsWith(prefix) ? [grant.slice(prefix.length)] : []));
};
