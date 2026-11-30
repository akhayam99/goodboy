type Params = {
  readonly providerLabel: string;
};

export const callNoticeOf = ({ providerLabel }: Params): string =>
  `Heads up: I am transcribing this call on my laptop for my own notes. I am not keeping the audio, and the text stays on my machine unless I choose to send it to ${providerLabel}, my coding agent's provider, for a summary or an answer. If you would rather I did not, tell me and I will stop and delete it.`;
