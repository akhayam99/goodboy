type Params = {
  readonly activeId: string | undefined;
};

export const scrollActiveOptionIntoView = ({ activeId }: Params): void => {
  if (activeId === undefined) {
    return;
  }
  const element = document.getElementById(activeId);
  if (element !== null && typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ block: 'nearest' });
  }
};
