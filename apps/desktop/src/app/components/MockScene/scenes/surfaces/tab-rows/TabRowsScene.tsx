import { useEffect, useState } from 'react';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { TabRow, type TabRowSpec } from './TabRow';

type Props = {
  readonly theme: 'light' | 'dark';
  readonly isNarrow: boolean;
};

const ROWS: ReadonlyArray<TabRowSpec> = [
  {
    name: 'Session',
    start: 'overview',
    options: [
      { value: 'overview', label: 'Overview' },
      { value: 'runs', label: 'Runs', badge: '3' },
      { value: 'artifacts', label: 'Artifacts', badge: '2' },
      { value: 'context', label: 'Context' },
    ],
  },
  {
    name: 'Branch',
    start: 'pr',
    options: [
      { value: 'pr', label: 'Pull request' },
      { value: 'comments', label: 'Comments', badge: '4' },
      { value: 'files', label: 'Changes', badge: '12' },
    ],
  },
  {
    name: 'Connections',
    start: 'linear',
    options: [
      { value: 'linear', label: 'Issue trackers' },
      { value: 'git', label: 'Git hosts' },
      { value: 'calendar', label: 'Calendars' },
    ],
  },
  {
    name: 'Impact',
    start: 'week',
    options: [
      { value: 'week', label: 'This week' },
      { value: 'projects', label: 'Projects' },
      { value: 'people', label: 'People' },
    ],
  },
  {
    name: 'Workflows',
    start: 'workflows',
    options: [
      { value: 'workflows', label: 'Workflows', badge: '5' },
      { value: 'every', label: 'Every run' },
      { value: 'steps', label: 'Saved steps', badge: '8' },
    ],
  },
  {
    name: 'Meeting',
    start: 'notes',
    options: [
      { value: 'notes', label: 'Notes' },
      { value: 'transcript', label: 'Transcript' },
      { value: 'report', label: 'Report' },
    ],
  },
];

export const TabRowsScene = ({ theme, isNarrow }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    applyDocumentTheme({ theme });
    setIsReady(true);
  }, [theme]);

  if (!isReady) {
    return null;
  }
  return (
    <div
      data-tab-rows=""
      className="flex min-h-screen w-full flex-col gap-6 bg-background p-6"
      style={{ maxWidth: isNarrow ? 320 : undefined }}
    >
      {ROWS.map((row) => (
        <TabRow key={row.name} row={row} />
      ))}
    </div>
  );
};
