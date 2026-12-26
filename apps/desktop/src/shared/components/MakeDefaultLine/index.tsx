import { useEffect, useRef, useState } from 'react';
import { Button } from '@goodboy/ui';

type ValueParams<Value> = {
  readonly value: Value;
};

type Props<Value> = {
  readonly picked: Value;
  readonly saved: Value;
  readonly place: string;
  readonly labelOf: (params: ValueParams<Value>) => string;
  readonly onSave: (params: ValueParams<Value>) => Promise<void>;
};

type Phase<Value> =
  | { readonly kind: 'rest' }
  | { readonly kind: 'saving' }
  | { readonly kind: 'saved'; readonly before: Value }
  | { readonly kind: 'failed'; readonly wanted: Value };

type WriteParams<Value> = ValueParams<Value> & {
  readonly before: Value | null;
};

export const MakeDefaultLine = <Value,>({
  picked,
  saved,
  place,
  labelOf,
  onSave,
}: Props<Value>) => {
  const [phase, setPhase] = useState<Phase<Value>>({ kind: 'rest' });
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const write = async ({ value, before }: WriteParams<Value>): Promise<void> => {
    setPhase({ kind: 'saving' });
    try {
      await onSave({ value });
      if (isMounted.current) {
        setPhase(before === null ? { kind: 'rest' } : { kind: 'saved', before });
      }
    } catch {
      if (isMounted.current) {
        setPhase({ kind: 'failed', wanted: value });
      }
    }
  };

  const isSaving = phase.kind === 'saving';
  if (phase.kind === 'failed') {
    return (
      <p role="alert" className="flex items-center gap-tight px-2 text-meta text-foreground">
        <span className="min-w-0 flex-1">{`Couldn't save it. The default is still ${labelOf({ value: saved })}.`}</span>
        <Button
          size="xs"
          variant="ghost"
          isBusy={isSaving}
          onClick={() => void write({ value: phase.wanted, before: saved })}
        >
          Retry
        </Button>
      </p>
    );
  }
  if (phase.kind === 'saved') {
    return (
      <p role="status" className="flex items-center gap-tight px-2 text-meta text-muted-foreground">
        <span className="min-w-0 flex-1">{`The default in ${place} is now ${labelOf({ value: saved })}.`}</span>
        <Button
          size="xs"
          variant="ghost"
          isBusy={isSaving}
          onClick={() => void write({ value: phase.before, before: null })}
        >
          Undo
        </Button>
      </p>
    );
  }
  if (picked === saved) {
    return null;
  }
  return (
    <div className="flex px-1">
      <Button
        size="xs"
        variant="ghost"
        isBusy={isSaving}
        onClick={() => void write({ value: picked, before: saved })}
      >
        {`Make ${labelOf({ value: picked })} the default in ${place}`}
      </Button>
    </div>
  );
};
