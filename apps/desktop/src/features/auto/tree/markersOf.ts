export type PermissionFact = Readonly<{
  agentId: string;
  toolName: string;
  decision: 'allow' | 'deny';
}>;

export type PermissionMark = Readonly<{
  decision: 'allow' | 'deny';
  count: number;
  tools: ReadonlyArray<string>;
}>;

export type AgentMarks = Readonly<{
  permissions: ReadonlyArray<PermissionMark>;
}>;

export const NO_MARKS: AgentMarks = { permissions: [] };

type Params = {
  readonly permissions: ReadonlyArray<PermissionFact>;
};

type FactsParams = {
  readonly facts: ReadonlyArray<PermissionFact>;
};

const permissionMarksOf = ({ facts }: FactsParams): ReadonlyArray<PermissionMark> =>
  (['allow', 'deny'] as const).flatMap((decision): ReadonlyArray<PermissionMark> => {
    const matching = facts.filter((fact) => fact.decision === decision);
    if (matching.length === 0) {
      return [];
    }
    return [
      {
        decision,
        count: matching.length,
        tools: [...new Set(matching.map((fact) => fact.toolName))],
      },
    ];
  });

export const markersOf = ({ permissions }: Params): ReadonlyMap<string, AgentMarks> => {
  const agentIds = new Set(permissions.map((fact) => fact.agentId));
  return new Map(
    [...agentIds].map((agentId): [string, AgentMarks] => [
      agentId,
      {
        permissions: permissionMarksOf({
          facts: permissions.filter((fact) => fact.agentId === agentId),
        }),
      },
    ]),
  );
};
