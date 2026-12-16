type Listener = () => void;

type SayParams = {
  readonly text: string;
  readonly ms?: number;
};

type SubscribeParams = {
  readonly listener: Listener;
};

export type DropLiveStore = {
  readonly get: () => string;
  readonly say: (params: SayParams) => void;
  readonly subscribe: (params: SubscribeParams) => () => void;
};

let current = '';
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

const publish = ({ text }: Pick<SayParams, 'text'>): void => {
  current = text;
  listeners.forEach((listener) => listener());
};

export const dropLiveStore: DropLiveStore = {
  get: () => current,
  say: ({ text, ms }) => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    publish({ text });
    if (ms !== undefined) {
      timer = setTimeout(() => {
        timer = null;
        publish({ text: '' });
      }, ms);
    }
  },
  subscribe: ({ listener }) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
