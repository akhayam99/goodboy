import { hearsKeys } from '../../shared/keyboard/hearsKeys';
import { useAppStore } from '../../store';
import { decisionKeyActionOf, type DecisionKeyFacts } from './decisionKeyActionOf';

type MarkParams = {
  readonly index: number;
};

export type DeskDecision = DecisionKeyFacts &
  Readonly<{
    isHeardFromField?: boolean;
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

export type ToldDecision = Readonly<{
  id: string;
  question: string;
  hasOwnFold: boolean;
}>;

export type DecisionAnswer = Readonly<{
  text: string;
  isNo: boolean;
}>;

type NoteParams = {
  readonly id: string;
  readonly answer: DecisionAnswer | null;
};

type RecallParams = {
  readonly id: string;
};

export type RecalledDecision = Readonly<{
  told: ToldDecision;
  toldAtMs: number;
  answer: DecisionAnswer | null;
}>;

type TellParams = {
  readonly decision: ToldDecision;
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
  readonly isOnCard?: boolean;
  readonly isFromField?: boolean;
};

type SubscribeParams = {
  readonly listener: () => void;
};

export type DecisionDesk = Readonly<{
  scope: string;
  place: (params: PlaceParams) => () => void;
  attachField: (params: FieldParams) => () => void;
  press: (params: PressParams) => boolean;
  clear: () => void;
  focusField: () => void;
  tell: (params: TellParams) => void;
  note: (params: NoteParams) => void;
  forget: (params: RecallParams) => void;
  recall: (params: RecallParams) => RecalledDecision | null;
  setInView: (params: InViewParams) => void;
  inViewSinceMs: () => number | null;
  view: () => DeskView | null;
  isFieldEmpty: () => boolean;
  notify: () => void;
  subscribe: (params: SubscribeParams) => () => void;
}>;

type CreateParams = {
  readonly scope?: string;
};

export const createDecisionDesk = ({ scope = '' }: CreateParams = {}): DecisionDesk => {
  const listeners = new Set<() => void>();
  let places: ReadonlyArray<PlaceParams> = [];
  const recalled = new Map<string, RecalledDecision>();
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
    scope,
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
    press: ({ key, hasModifier, isOnCard = false, isFromField = false }) => {
      const place = current();
      if (
        place === null ||
        !hearsKeys({ state: useAppStore.getState(), element: place.view.element })
      ) {
        return false;
      }
      const decision = place.read();
      if (isFromField && decision.isHeardFromField === false) {
        return false;
      }
      const action = decisionKeyActionOf({
        key,
        hasModifier,
        isOnCard,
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
          decision.mark({ index: action.index });
          return true;
        case 'answer':
          typed = '';
          decision.answer();
          return true;
        case 'clear':
          typed = '';
          decision.clear();
          return true;
        case 'write':
          typed = '';
          decision.clear();
          field?.write({ text: action.text });
          field?.focus();
          return true;
        default: {
          const unreachable: never = action;
          return unreachable;
        }
      }
    },
    clear: () => {
      typed = '';
      current()?.read().clear();
    },
    focusField: () => field?.focus(),
    tell: ({ decision }) => {
      const known = recalled.get(decision.id);
      recalled.set(decision.id, {
        told: decision,
        toldAtMs: known?.toldAtMs ?? Date.now(),
        answer: known?.answer ?? null,
      });
    },
    note: ({ id, answer }) => {
      const known = recalled.get(id);
      if (known !== undefined) {
        recalled.set(id, { ...known, answer });
      }
    },
    forget: ({ id }) => {
      recalled.delete(id);
    },
    recall: ({ id }) => recalled.get(id) ?? null,
    setInView: ({ isInView }) => {
      if (!isInView) {
        inViewSince = null;
        return;
      }
      inViewSince = inViewSince ?? performance.now();
    },
    inViewSinceMs: () =>
      inViewSince === null ? null : Date.now() - (performance.now() - inViewSince),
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
