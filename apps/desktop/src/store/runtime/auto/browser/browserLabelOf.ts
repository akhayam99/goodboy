import { textFieldOf } from '../../../../shared/utils/textFieldOf';

type Params = {
  readonly id: string;
  readonly request: Readonly<Record<string, unknown>>;
};

export const browserLabelOf = ({ id, request }: Params): string =>
  textFieldOf({ source: request, key: 'title' }) ?? id;
