type Params = {
  readonly text: string;
};

export const keyIdOf = ({ text }: Params): string => text.replace(/\\[nrt]|[\s\\>]/g, '');
