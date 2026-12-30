import { useEffect, useRef, useState } from 'react';
import { Button, FormActions, Input, PageColumn, Textarea } from '@goodboy/ui';
import { WordHint } from '../../../../../../features/voice/components/WordHint';
import { useAppStore } from '../../../../../../store';

type Props = {
  readonly field: 'area' | 'line';
  readonly word: string;
};

export const WordHintForm = ({ field, word }: Props) => {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const lineRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(`Move ${word} to the new invoices`);
  const [note, setNote] = useState(
    `Ask ${word} which orders are still open, then restart notify-relay and write the result in the task.`,
  );
  useEffect(() => {
    const element = field === 'area' ? areaRef.current : lineRef.current;
    if (element !== null) {
      useAppStore.setState({ voiceWordHint: { word, field: new WeakRef(element) } });
    }
  }, [field, word]);

  return (
    <main className="flex min-h-screen bg-background py-16 text-foreground">
      <PageColumn width="measure" className="flex flex-col gap-section">
        <div className="flex flex-col gap-2">
          <label htmlFor="hint-line" className="text-ui text-foreground">
            Title
          </label>
          <Input
            id="hint-line"
            ref={lineRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="hint-area" className="text-ui text-foreground">
            Description
          </label>
          <Textarea
            id="hint-area"
            ref={areaRef}
            minRows={4}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <FormActions>
          <Button size="sm">Create task</Button>
        </FormActions>
      </PageColumn>
      <WordHint />
    </main>
  );
};
