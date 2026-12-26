import type { GetFn } from './slice-types';
import { NOTHING_CHANGED } from './slices/notifications/errorRecovery';
import { isReportedError, ReportedError } from './slices/notifications/reportedError';

const NOT_LOADED = "A part of Goodboy didn't load. Restart Goodboy and try again.";

type Params<TActions> = {
  readonly get: GetFn;
  readonly title: string;
  readonly load: () => Promise<TActions>;
};

type AsyncAction<TArgs extends ReadonlyArray<unknown>, TResult> = (
  ...args: TArgs
) => Promise<TResult>;

type UntoldParams = {
  readonly error: unknown;
};

const throwUntold = ({ error }: UntoldParams): void => {
  if (!isReportedError(error)) {
    throw error;
  }
};

export const onDemandActions = <TActions>({ get, title, load }: Params<TActions>) => {
  const memory: { ready: Promise<TActions> | null; loaded: { readonly actions: TActions } | null } =
    {
      ready: null,
      loaded: null,
    };
  const settled = async (): Promise<TActions> => {
    memory.ready ??= load();
    try {
      const actions = await memory.ready;
      memory.loaded = { actions };
      return actions;
    } catch (cause) {
      memory.ready = null;
      void get().reportError({
        recovery: NOTHING_CHANGED,
        title,
        error: new Error(NOT_LOADED, { cause }),
      });
      throw new ReportedError(NOT_LOADED);
    }
  };
  return <TArgs extends ReadonlyArray<unknown>, TResult>(
      pick: (actions: TActions) => AsyncAction<TArgs, TResult>,
    ): AsyncAction<TArgs, TResult> =>
    (...args) => {
      if (memory.loaded !== null) {
        return pick(memory.loaded.actions)(...args);
      }
      const ready = settled();
      const answer = ready.then((actions) => pick(actions)(...args));
      void ready.catch(() => answer.catch((error: unknown) => throwUntold({ error })));
      return answer;
    };
};
