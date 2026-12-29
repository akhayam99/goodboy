import { Checkbox, Input } from '@goodboy/ui';
import type { DraftModel } from './draftModels';

export type DraftPatchParams = {
  readonly id: string;
  readonly patch: Partial<DraftModel>;
};

type Props = {
  readonly draft: DraftModel;
  readonly onPatch: (params: DraftPatchParams) => void;
};

export const ModelRow = ({ draft, onPatch }: Props) => (
  <div className="grid h-7 grid-cols-[1.5rem_1fr_6rem_6rem] items-center gap-tight">
    <Checkbox
      checked={draft.isEnabled}
      ariaLabel={`Use ${draft.id}`}
      onChange={(isEnabled) => onPatch({ id: draft.id, patch: { isEnabled } })}
    />
    <Input
      aria-label={`Name of ${draft.id}`}
      value={draft.label}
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
);
