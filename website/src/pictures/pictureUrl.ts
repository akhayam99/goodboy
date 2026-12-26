const FILES: Readonly<Record<string, string>> = import.meta.glob<string>('./files/*.avif', {
  eager: true,
  query: '?url',
  import: 'default',
});

type Params = {
  readonly name: string;
  readonly width: number;
};

export const pictureUrl = ({ name, width }: Params): string => {
  const url = FILES[`./files/${name}-${width}.avif`];
  if (url === undefined) {
    throw new Error(`No picture ${name} at ${width} pixels`);
  }
  return url;
};
