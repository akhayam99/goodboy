import { hearsKeys } from '../../shared/keyboard/hearsKeys';
import { useAppStore } from '../../store';
import {
  decisionKeyActionOf,
  type DecisionKeyAction,
  type DecisionKeyFacts,
} from './decisionKeyActionOf';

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

type PlacesParams = {
  readonly next: ReadonlyArray<PlaceParams>;
};

type Typed = Readonly<{
  id: string | null;
  text: string;
}>;

const NOTHING_TYPED: Typed = { id: null, text: '' };

type FieldParams = {
  readonly field: DeskField;
};

type InViewParams = {
  readonly id?: string;
  readonly isInView: boolean;
};

type PlaceIdParams = {
  readonly id?: string;
};

type HearParams = Readonly<{
  key: string;
  hasModifier: boolean;
}>;

type PressParams = PlaceIdParams & {
  readonly key: string;
  readonly hasModifier: boolean;
  readonly isOnCard?: boolean;
  readonly isFromField?: boolean;
};

type Heard = Readonly<{
  id: string;
  decision: DeskDecision;
  action: DecisionKeyAction;
}>;

type SubscribeParams = {
  readonly listener: () => void;
};

export type DecisionDesk = Readonly<{
  scope: string;
  place: (params: PlaceParams) => () => void;
  attachField: (params: FieldParams) => () => void;
  canHear: (params: HearParams) => boolean;
  press: (params: PressParams) => boolean;
  clear: (params?: PlaceIdParams) => void;
  focusField: () => void;
  tell: (params: TellParams) => void;
  note: (params: NoteParams) => void;
  forget: (params: RecallParams) => void;
  recall: (params: RecallParams) => RecalledDecision | null;
  setInView: (params: InViewParams) => void;
  inViewSinceMs: () => number | null;
  view: () => DeskView | null;
  views: () => ReadonlyArray<DeskView>;
  isFieldEmpty: () => boolean;
  notify: () => void;
  subscribe: (params: SubscribeParams) => () => void;
}>;

type CreateParams = {
  readonly scope?: string;
};

const NO_VIEWS: ReadonlyArray<DeskView> = [];

export const createDecisionDesk = ({ scope = '' }: CreateParams = {}): DecisionDesk => {
  const listeners = new Set<() => void>();
  let places: ReadonlyArray<PlaceParams> = [];
  const recalled = new Map<string, RecalledDecision>();
  let field: DeskField | null = null;
  let views = NO_VIEWS;
  const inViewSince = new Map<string, number>();
  let typed: Typed = NOTHING_TYPED;

  const notify = (): void => listeners.forEach((listener) => listener());
  const isFieldEmpty = (): boolean => field?.isEmpty() ?? true;
  const placeOf = ({ id }: PlaceIdParams): PlaceParams | null =>
    (id === undefined ? places[0] : places.find((place) => place.view.id === id)) ?? null;
  const current = (): PlaceParams | null => placeOf({});
  const setPlaces = ({ next }: PlacesParams): void => {
    places = next;
    views = next.map((place) => place.view);
  };
  const settle = ({ previousId }: SettleParams): void => {
    if (current()?.view.id !== previousId) {
      inViewSince.clear();
      typed = NOTHING_TYPED;
    }
    notify();
  };
  const heardOf = ({
    id,
    key,
    hasModifier,
    isOnCard = false,
    isFromField = false,
  }: PressParams): Heard | null => {
    const place = placeOf({ id });
    if (
      place === null ||
      !hearsKeys({ state: useAppStore.getState(), element: place.view.element })
    ) {
      return null;
    }
    const decision = place.read();
    if (isFromField && decision.isHeardFromField === false) {
      return null;
    }
    const since = inViewSince.get(place.view.id);
    const action = decisionKeyActionOf({
      key,
      hasModifier,
      isOnCard,
      isFieldEmpty: isFieldEmpty(),
      typed: typed.id === place.view.id ? typed.text : '',
      inViewMs: since === undefined ? null : performance.now() - since,
      decision,
    });
    return action.kind === 'none' ? null : { id: place.view.id, decision, action };
  };

  return {
    scope,
    place: ({ view, read }) => {
      const next: PlaceParams = { view, read };
      const previousId = current()?.view.id;
      const isKnown = places.some((place) => place.view.id === view.id);
      setPlaces({
        next: isKnown
          ? places.map((place) => (place.view.id === view.id ? next : place))
          : [...places, next],
      });
      settle({ previousId });
      return () => {
        const leavingId = current()?.view.id;
        setPlaces({ next: places.filter((place) => place !== next) });
        if (placeOf({ id: view.id }) === null) {
          inViewSince.delete(view.id);
        }
        settle({ previousId: leavingId });
      };
    },
    attachField: ({ field: next }) => {
      field = next;
      return () => {
        field = field === next ? null : field;
      };
    },
    canHear: ({ key, hasModifier }) => heardOf({ key, hasModifier }) !== null,
    press: ({ id: pressedId, key, hasModifier, isOnCard, isFromField }) => {
      const heard = heardOf({ id: pressedId, key, hasModifier, isOnCard, isFromField });
      if (heard === null) {
        return false;
      }
      const { id, decision, action } = heard;
      switch (action.kind) {
        case 'none':
          return false;
        case 'mark':
          typed = { id, text: action.typed };
          decision.mark({ index: action.index });
          return true;
        case 'answer':
          typed = NOTHING_TYPED;
          decision.answer();
          return true;
        case 'clear':
          typed = NOTHING_TYPED;
          decision.clear();
          return true;
        case 'write':
          typed = NOTHING_TYPED;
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
    clear: ({ id } = {}) => {
      typed = NOTHING_TYPED;
      placeOf({ id })?.read().clear();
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
    setInView: ({ id = current()?.view.id, isInView }) => {
      if (id === undefined) {
        return;
      }
      if (!isInView) {
        inViewSince.delete(id);
        return;
      }
      inViewSince.set(id, inViewSince.get(id) ?? performance.now());
    },
    inViewSinceMs: () => {
      const since = inViewSince.get(current()?.view.id ?? '');
      return since === undefined ? null : Date.now() - (performance.now() - since);
    },
    view: () => current()?.view ?? null,
    views: () => views,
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
