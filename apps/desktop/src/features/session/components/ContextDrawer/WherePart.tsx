import { useId, useMemo } from 'react';
import { cn } from '@goodboy/ui';
import { parseSummaryDocument } from '@goodboy/core/context';
import { ContextCutLine } from './ContextCutLine';
import { isItemLeftOut } from './isItemLeftOut';
import { SummaryFactList } from './SummaryFactList';
import { SummaryLine } from './SummaryLine';
import { SummaryStepList } from './SummaryStepList';
import { summaryDisplayBlocks } from './summaryDisplayBlocks';
import { summaryItems } from './summaryItems';

type Props = {
  readonly value: string;
  readonly leftOut: ReadonlyArray<string>;
};

type ItemParams = {
  readonly item: string;
};

export const WherePart = ({ value, leftOut }: Props) => {
  const listId = useId();
  const { state, blocks } = useMemo(() => {
    const document = parseSummaryDocument({ text: value });
    const body = document.blocks.find((block) => block.sectionKey === 'state')?.body ?? '';
    return {
      state: summaryItems({ body }),
      blocks: summaryDisplayBlocks({ document })
        .map((block) => ({ ...block, items: summaryItems({ body: block.body }) }))
        .filter((block) => block.items.length > 0),
    };
  }, [value]);
  const isOut = ({ item }: ItemParams): boolean => isItemLeftOut({ item, leftOut });
  const cut = [...state, ...blocks.flatMap((block) => block.items)].filter((item) =>
    isOut({ item }),
  ).length;

  return (
    <>
      {state.length === 0 ? null : (
        <div className="flex min-w-0 flex-col gap-1">
          {state.map((item, index) => (
            <SummaryLine
              key={`${index}-${item}`}
              item={item}
              className={cn(
                'text-body',
                isOut({ item }) ? 'text-muted-foreground' : 'text-foreground',
              )}
            />
          ))}
        </div>
      )}
      {blocks.map((block) => {
        const List = block.sectionKey === 'next' ? SummaryStepList : SummaryFactList;
        return (
          <div key={block.id} className="flex min-w-0 flex-col gap-1">
            <h3 className="text-meta text-muted-foreground">{block.title}</h3>
            <List
              id={`${listId}-${block.id}`}
              label={block.title}
              items={block.items}
              leftOut={leftOut}
            />
          </div>
        );
      })}
      {cut === 0 ? null : <ContextCutLine count={cut} noun="line" />}
    </>
  );
};
