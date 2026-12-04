type Params = {
  readonly segmentKey: string;
};

export const scrollToTrace = ({ segmentKey }: Params): void => {
  const target = [...document.querySelectorAll('[data-auto-trace]')].find(
    (element) => element.getAttribute('data-auto-trace') === segmentKey,
  );
  target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};
