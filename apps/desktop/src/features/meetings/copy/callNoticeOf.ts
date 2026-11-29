type Params = {
  readonly providerLabel: string;
};

export const callNoticeOf = ({ providerLabel }: Params): string =>
  `Heads up: I am transcribing this call on my laptop for my own notes. The text stays on my machine unless I choose to send it to ${providerLabel}, my coding agent's provider, for a summary. This is a notice, not a request for your consent. Tell me if you would rather I did not, and I will stop and delete it.`;
