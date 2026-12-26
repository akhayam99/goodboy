import { isCutInput } from '../../../store/slices/permissions/isCutInput';
import { askTextOf } from './askTextOf';
import { bashNoteOf } from './bashNoteOf';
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
};

export const requestToReadOf = ({ toolName, input }: Params): RequestToRead => {
  const edit = editChangesOf({ toolName, input });
  return {
    text: isCutInput({ input }) ? null : askTextOf({ toolName, input }),
    edit,
    runNote: edit?.note ?? bashNoteOf({ toolName, input }),
    isOutsideSandbox: isOutsideSandbox({ toolName, input }),
  };
};
