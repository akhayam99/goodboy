type Params = {
  readonly name: string;
};

const FILE_NAME = /^(?:\.[\w-]+|[^.\\/\s]+(?:\.[A-Za-z0-9]{1,8})+)(?::\d+){0,2}:?$/;

export const isFileName = ({ name }: Params): boolean => FILE_NAME.test(name);
