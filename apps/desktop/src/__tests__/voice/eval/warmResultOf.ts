type Params = {
  readonly line: string;
};

export type WarmResultLine = {
  readonly text: string;
  readonly isError: boolean;
};

export const warmResultOf = ({ line }: Params): WarmResultLine | null => {
  try {
    const parsed: unknown = JSON.parse(line);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const fields = new Map(Object.entries(parsed));
    if (fields.get('type') !== 'result') {
      return null;
    }
    const text = fields.get('result');
    return {
      text: typeof text === 'string' ? text : '',
      isError: fields.get('is_error') === true,
    };
  } catch {
    return null;
  }
};
