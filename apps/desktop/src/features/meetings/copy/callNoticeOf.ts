type Params = {
  readonly providerLabel: string;
};

export const callNoticeOf = ({ providerLabel }: Params): string =>
  `Heads up: I'm transcribing this call for my own notes. It keeps the text, not the audio, and I may send the text to ${providerLabel} for a summary. Tell me and I'll stop.`;
