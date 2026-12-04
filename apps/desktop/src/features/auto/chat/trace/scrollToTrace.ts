type Params = {
  readonly treeId: string;
};

export const scrollToTrace = ({ treeId }: Params): void => {
  const target = [...document.querySelectorAll('[data-auto-trace]')].find(
    (element) => element.getAttribute('data-auto-trace') === treeId,
  );
  target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};
