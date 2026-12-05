export type TerminalChunk = {
  readonly bytes: Uint8Array;
  readonly offset: number | null;
};

export type TerminalSnapshot = {
  readonly bytes: Uint8Array;
  readonly offset: number;
  readonly exitCode: number | null;
};

export type TerminalDriver = {
  write(data: string): void;
  resize(cols: number, rows: number): void;
  onOutput(handler: (chunk: TerminalChunk) => void): Promise<() => void>;
  onExit(handler: (exitCode: number) => void): Promise<() => void>;
  snapshot?(): Promise<TerminalSnapshot | null>;
};

export type TerminalRenderer = 'webgl' | 'plain';
