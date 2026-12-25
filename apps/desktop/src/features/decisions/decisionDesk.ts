import { decisionKeyActionOf, type DecisionKeyFacts } from './decisionKeyActionOf';

type MarkParams = {
  readonly index: number;
};

export type DeskDecision = DecisionKeyFacts &
  Readonly<{
    mark: (params: MarkParams) => void;
    clear: () => void;
    answer: () => void;
  }>;

type WriteParams = {
  readonly text: string;
};

export type DeskField = Readonly<{
  isEmpty: () => boolean;
  write: (params: WriteParams) => void;
  focus: () => void;
}>;

export type DeskView = Readonly<{
  id: string;
  short: string;
  element: HTMLElement;
}>;

type PlaceParams = {
  readonly view: DeskView;
  readonly read: () => DeskDecision;
};

type SettleParams = {
  readonly previousId: string | undefined;
};

type FieldParams = {
  readonly field: DeskField;
};

type InViewParams = {
  readonly isInView: boolean;
};

type PressParams = {
  readonly key: string;
  readonly hasModifier: boolean;
  readonly isEscape: boolean;
};

type SubscribeParams = {
  readonly listener: () => void;
};

export type DecisionDesk = Readonly<{
  place: (params: PlaceParams) => () => void;
  attachField: (params: FieldParams) => () => void;
  press: (params: PressParams) => boolean;
  focusField: () => void;
  setInView: (params: InViewParams) => void;
  view: () => DeskView | null;
  isFieldEmpty: () => boolean;
  notify: () => void;
  subscribe: (params: SubscribeParams) => () => void;
}>;

export const createDecisionDesk = (): DecisionDesk => {
  const listeners = new Set<() => void>();
  let places: ReadonlyArray<PlaceParams> = [];
  let field: DeskField | null = null;
  let inViewSince: number | null = null;
  let typed = '';

  const notify = (): void => listeners.forEach((listener) => listener());
  const isFieldEmpty = (): boolean => field?.isEmpty() ?? true;
  const current = (): PlaceParams | null => places[0] ?? null;
  const settle = ({ previousId }: SettleParams): void => {
    if (current()?.view.id !== previousId) {
      inViewSince = null;
      typed = '';
    }
    notify();
  };

  return {
    place: ({ view, read }) => {
      const next: PlaceParams = { view, read };
      const previousId = current()?.view.id;
      const isKnown = places.some((place) => place.view.id === view.id);
      places = isKnown
        ? places.map((place) => (place.view.id === view.id ? next : place))
        : [...places, next];
      settle({ previousId });
      return () => {
        const leavingId = current()?.view.id;
        places = places.filter((place) => place !== next);
        settle({ previousId: leavingId });
      };
    },
    attachField: ({ field: next }) => {
      field = next;
      return () => {
        field = field === next ? null : field;
      };
    },
    press: ({ key, hasModifier, isEscape }) => {
      const decision = current()?.read() ?? null;
      const action = decisionKeyActionOf({
        key,
        hasModifier,
        isEscape,
        isFieldEmpty: isFieldEmpty(),
        typed,
        inViewMs: inViewSince === null ? null : performance.now() - inViewSince,
        decision,
      });
      switch (action.kind) {
        case 'none':
          return false;
        case 'mark':
          typed = action.typed;
          decision?.mark({ index: action.index });
          return true;
        case 'answer':
          typed = '';
          decision?.answer();
          return true;
        case 'clear':
          typed = '';
          decision?.clear();
          return true;
        case 'write':
          typed = '';
          decision?.clear();
          field?.write({ text: action.text });
          field?.focus();
          return true;
        default: {
          const unreachable: never = action;
          return unreachable;
        }
      }
    },
    focusField: () => field?.focus(),
    setInView: ({ isInView }) => {
      if (!isInView) {
        inViewSince = null;
        return;
      }
      inViewSince = inViewSince ?? performance.now();
    },
    view: () => current()?.view ?? null,
    isFieldEmpty,
    notify,
    subscribe: ({ listener }) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
