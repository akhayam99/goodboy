export const AUTO_BRIDGE_EVENT = {
  artifactsChanged: 'goodboy:auto-artifacts-changed',
} as const;

export type AutoArtifactsChanged = Readonly<{
  sessionId: string;
}>;

type EmitParams = {
  readonly event: string;
  readonly payload: unknown;
};

type ListenParams = {
  readonly event: string;
  readonly onPayload: (payload: unknown) => void;
};

export type AutoBridgeBus = Readonly<{
  emit: (params: EmitParams) => Promise<void>;
  listen: (params: ListenParams) => Promise<() => void>;
}>;
