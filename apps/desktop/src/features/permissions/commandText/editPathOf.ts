import { askReader } from '../../../shared/platform/askReader';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const editPathOf = ({ toolName, input }: Params): string | null => {
  if (askReader().toolClassOf({ toolName }) !== 'edit') {
    return null;
  }
  const fields = Object(input);
  const path: unknown = Reflect.get(fields, 'file_path') ?? Reflect.get(fields, 'notebook_path');
  return typeof path === 'string' && path !== '' ? path : null;
};
