import { useState } from 'react';
import { Button, FormActions, Input } from '@goodboy/ui';
import { HelpMenuList } from '../../../features/actions/HelpMenuList';
import type { ColumnActions } from './columnDoors';

type Props = {
  readonly name: string;
  readonly actions: ColumnActions;
  readonly onSaveName: (name: string) => void;
  readonly onClose: () => void;
};

export const ProfileMenu = ({ name, actions, onSaveName, onClose }: Props) => {
  const [draft, setDraft] = useState(name);
  const trimmed = draft.trim();
  const canSave = trimmed !== name;
  return (
    <>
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
      <HelpMenuList
        onOpenGuide={actions.openGuide}
        onOpenChangelog={actions.openChangelog}
        onClose={onClose}
      />
    </>
  );
};
