import { TOKEN_SHAPES, type TokenShape } from './tokenShapes';

type Params = {
  readonly secret: string;
};

export const tokenShapeOf = ({ secret }: Params): TokenShape | null =>
  TOKEN_SHAPES.find(
    (shape) => secret.startsWith(shape.prefix) && (shape.pattern?.test(secret) ?? true),
  ) ?? null;
