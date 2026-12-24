type Params = {
  readonly data: string;
};

const MAX_BYTES = 65_536;

const decoder = new TextDecoder();

export const snapshotTextOf = ({ data }: Params): string => {
  const binary = atob(data);
  const start = Math.max(0, binary.length - MAX_BYTES);
  const bytes = new Uint8Array(binary.length - start);
  for (let index = start; index < binary.length; index += 1) {
    bytes[index - start] = binary.charCodeAt(index);
  }
  return decoder.decode(bytes);
};
