type Tabs = Readonly<Record<string, true>>;

type Params = {
  readonly tabs: Tabs;
  readonly tabId: string;
};

export const withoutElsewhere = ({ tabs, tabId }: Params): Tabs => {
  if (tabs[tabId] === undefined) {
    return tabs;
  }
  const next = { ...tabs };
  delete next[tabId];
  return next;
};
