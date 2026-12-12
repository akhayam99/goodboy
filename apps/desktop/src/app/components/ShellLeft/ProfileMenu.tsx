import { useState } from 'react';
import { Button, FormActions, Input } from '@goodboy/ui';

type Props = {
  readonly name: string;
  readonly onSaveName: (name: string) => void;
  readonly onClose: () => void;
};

export const ProfileMenu = ({ name, onSaveName, onClose }: Props) => {
  const [draft, setDraft] = useState(name);
  const trimmed = draft.trim();
  const canSave = trimmed !== name;
  return (
    <form
      className="flex flex-col gap-tight p-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave) {
          return;
        }
        onSaveName(trimmed);
        onClose();
      }}
    >
      <label htmlFor="profile-name" className="text-meta text-muted-foreground">
        Your name
      </label>
      <Input
        id="profile-name"
        size="md"
        value={draft}
        placeholder="Name"
        autoComplete="off"
        onChange={(event) => setDraft(event.target.value)}
      />
      <FormActions>
        <Button type="submit" size="sm" disabled={!canSave}>
          Save
        </Button>
      </FormActions>
    </form>
  );
};
