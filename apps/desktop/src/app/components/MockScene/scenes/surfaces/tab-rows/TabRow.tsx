import { useState } from 'react';
import { PageTabs, type PageTabOption } from '@goodboy/ui';

export type TabRowSpec = {
  readonly name: string;
  readonly options: ReadonlyArray<PageTabOption>;
  readonly start: string;
};

type Props = {
  readonly row: TabRowSpec;
};

export const TabRow = ({ row }: Props) => {
  const [value, setValue] = useState(row.start);
  return <PageTabs ariaLabel={row.name} value={value} options={row.options} onChange={setValue} />;
};
