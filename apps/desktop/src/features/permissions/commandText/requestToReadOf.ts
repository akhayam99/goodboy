import { isCutInput } from '../../../store/slices/permissions/isCutInput';
import type { PresentText } from '../../worktree/worktreeChangeFacts';
import { askTextOf } from './askTextOf';
import { commandNoteOf } from './commandNoteOf';
import { editChangesOf, type EditChanges } from './editChangesOf';
import { isOutsideSandbox } from './isOutsideSandbox';

export type RequestToRead = Readonly<{
  text: string | null;
  edit: EditChanges | null;
  runNote: string | null;
  isOutsideSandbox: boolean;
}>;

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly present?: PresentText;
};

export const requestToReadOf = ({ toolName, input, present }: Params): RequestToRead => {
  const edit = editChangesOf({ toolName, input, ...(present !== undefined && { present }) });
  return {
    text: isCutInput({ input }) ? null : askTextOf({ toolName, input }),
    edit,
    runNote: edit?.note ?? commandNoteOf({ toolName, input }),
    isOutsideSandbox: isOutsideSandbox({ toolName, input }),
  };
};
