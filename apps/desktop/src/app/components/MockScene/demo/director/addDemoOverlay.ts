type Params = {
  readonly answers: Readonly<Record<string, unknown>>;
};

type Invoke = (command: string, ...rest: ReadonlyArray<unknown>) => Promise<unknown>;

const INTERNALS_KEY = '__TAURI_INTERNALS__';

export const addDemoOverlay = ({ answers }: Params): void => {
  const internals: unknown = Reflect.get(window, INTERNALS_KEY);
  if (typeof internals !== 'object' || internals === null) {
    return;
  }
  const previous = Reflect.get(internals, 'invoke');
  const isDispatcher = Reflect.get(internals, 'isGoodboyDemo') === true;
  const fallback: Invoke | null = typeof previous === 'function' && !isDispatcher ? previous : null;
  Reflect.set(internals, 'invoke', async (command: string, ...rest: ReadonlyArray<unknown>) => {
    const answer = answers[command];
    const given = typeof answer === 'function' ? answer({ payload: rest[0] }) : answer;
    if (command in answers && (typeof answer !== 'function' || given !== undefined)) {
      return given;
    }
    return fallback === null ? undefined : fallback(command, ...rest);
  });
};
