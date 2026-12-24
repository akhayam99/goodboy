type Params = {
  readonly tool: string;
};

export const plainToolNameOf = ({ tool }: Params): string => {
  const name = tool.slice(tool.lastIndexOf('.') + 1);
  const words = name
    .split(/(?=[A-Z])|[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
    .map((word) => word.toLowerCase());
  return words.length === 0 ? 'the app' : words.join(' ');
};
