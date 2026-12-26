type Params = {
  readonly tool: string;
};

const CODE_HOSTS: ReadonlySet<string> = new Set(['GitHub', 'GitLab', 'Bitbucket']);

export const openOnToolLabelOf = ({ tool }: Params): string =>
  `Open ${CODE_HOSTS.has(tool) ? 'on' : 'in'} ${tool}`;
