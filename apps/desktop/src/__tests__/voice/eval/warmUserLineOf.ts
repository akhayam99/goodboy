type Params = {
  readonly text: string;
};

export const warmUserLineOf = ({ text }: Params): string =>
  `${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`;
