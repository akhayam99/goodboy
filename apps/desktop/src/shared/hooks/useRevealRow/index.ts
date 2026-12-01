import { useEffect, useState } from 'react';
import { appScrollIntoView } from '@goodboy/ui';

type Params = {
  readonly rowAttribute: string;
};

type RevealParams = {
  readonly rowKey: string;
};

type Reveal = Readonly<{
  revealRow: (params: RevealParams) => void;
}>;

export const useRevealRow = ({ rowAttribute }: Params): Reveal => {
  const [revealRowKey, setRevealRowKey] = useState<string | null>(null);

  useEffect(() => {
    if (revealRowKey === null) {
      return;
    }
    const row = document.querySelector<HTMLElement>(
      `[${rowAttribute}="${CSS.escape(revealRowKey)}"]`,
    );
    if (row === null) {
      return;
    }
    setRevealRowKey(null);
    appScrollIntoView({ element: row, block: 'center' });
    row.focus();
  }, [revealRowKey, rowAttribute]);

  return { revealRow: ({ rowKey }) => setRevealRowKey(rowKey) };
};
