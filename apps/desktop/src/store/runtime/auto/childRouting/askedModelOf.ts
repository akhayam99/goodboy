import type { RoutingRequest } from '../ports';

type Params = {
  readonly request: RoutingRequest;
};

export const askedModelOf = ({ request }: Params): string | null => {
  const value = request.fields.model;
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
};
