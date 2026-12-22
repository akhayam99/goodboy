const AGENT_HEADER_OMIT: ReadonlyArray<string> = ['agent.stop', 'agent.model'];

export const agentHeaderOmitOf = (): ReadonlyArray<string> => AGENT_HEADER_OMIT;
