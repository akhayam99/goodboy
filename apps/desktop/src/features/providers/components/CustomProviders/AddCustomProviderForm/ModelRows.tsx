import { Checkbox, Input } from '@goodboy/ui';
import type { DraftModel } from './draftModels';

type Patch = {
  readonly id: string;
  readonly patch: Partial<DraftModel>;
};

type Props = {
  readonly drafts: ReadonlyArray<DraftModel>;
  readonly onPatch: (params: Patch) => void;
};

export const ModelRows = ({ drafts, onPatch }: Props) => (
  <div className="flex flex-col gap-1" role="group" aria-label="Models">
    <div className="grid grid-cols-[1.5rem_1fr_6rem_6rem] items-center gap-2 text-meta text-faint-foreground">
      <span />
      <span>Model</span>
      <span>In, per 1M</span>
      <span>Out, per 1M</span>
    </div>
    {drafts.map((draft) => (
      <div key={draft.id} className="grid grid-cols-[1.5rem_1fr_6rem_6rem] items-center gap-2">
        <Checkbox
          checked={draft.isEnabled}
          ariaLabel={`Use ${draft.id}`}
          onChange={(isEnabled) => onPatch({ id: draft.id, patch: { isEnabled } })}
        />
        <Input
          aria-label={`Name of ${draft.id}`}
          value={draft.label}
          className="font-mono"
          onChange={(event) => onPatch({ id: draft.id, patch: { label: event.target.value } })}
        />
        <Input
          aria-label={`Input price of ${draft.id}`}
          inputMode="decimal"
          placeholder="unknown"
          value={draft.input}
          onChange={(event) => onPatch({ id: draft.id, patch: { input: event.target.value } })}
        />
        <Input
          aria-label={`Output price of ${draft.id}`}
          inputMode="decimal"
          placeholder="unknown"
          value={draft.output}
          onChange={(event) => onPatch({ id: draft.id, patch: { output: event.target.value } })}
        />
      </div>
    ))}
  </div>
);
