export type ConnectFact = {
  readonly isAllowed: boolean;
  readonly text: string;
};

export type ConnectItem = {
  readonly id: string;
  readonly title: string;
};

export type ConnectProof = {
  readonly who: string;
  readonly name: string;
  readonly where: string;
  readonly accountKey: string;
  readonly facts: ReadonlyArray<ConnectFact>;
  readonly items: ReadonlyArray<ConnectItem>;
  readonly endsAt: string | null;
  readonly isEnough: boolean;
  readonly canRead: boolean;
};
