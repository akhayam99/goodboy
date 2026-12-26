import { useCallback, useEffect, useState } from 'react';
import { browserFailureText } from '../../browserFailureText';
import { isProfileBusy } from '../../isProfileBusy';

type PaneErrorKind = 'lasting' | 'busy' | 'view';

type PaneErrorState = {
  readonly text: string;
  readonly kind: PaneErrorKind;
};

type FailParams = {
  readonly error: unknown;
  readonly isFromView?: boolean;
};

type EndParams = {
  readonly kinds: ReadonlyArray<PaneErrorKind>;
};

type PaneError = {
  readonly error: string | null;
  readonly setError: (text: string | null) => void;
  readonly fail: (params: FailParams) => void;
  readonly end: (params: EndParams) => void;
};

const CLEAR_LASTS_MS = 10_000;

export const usePaneError = (): PaneError => {
  const [state, setState] = useState<PaneErrorState | null>(null);

  const setError = useCallback(
    (text: string | null) => setState(text === null ? null : { text, kind: 'lasting' }),
    [],
  );

  const fail = useCallback(({ error, isFromView = false }: FailParams) => {
    const kind = isProfileBusy({ error }) ? 'busy' : isFromView ? 'view' : 'lasting';
    setState({ text: browserFailureText({ error }), kind });
  }, []);

  const end = useCallback(({ kinds }: EndParams) => {
    setState((current) => (current !== null && kinds.includes(current.kind) ? null : current));
  }, []);

  useEffect(() => {
    if (state?.kind !== 'busy') {
      return;
    }
    const timer = setTimeout(() => {
      setState((current) => (current === state ? null : current));
    }, CLEAR_LASTS_MS);
    return () => clearTimeout(timer);
  }, [state]);

  return { error: state?.text ?? null, setError, fail, end };
};
