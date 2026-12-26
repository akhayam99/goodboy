type Params = {
  readonly host: string;
};

const PREFIX = /^(?:www|m)\./u;

export const bareHostOf = ({ host }: Params): string => host.toLowerCase().replace(PREFIX, '');
