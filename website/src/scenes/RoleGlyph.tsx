import { CodeXml, Eye, FlaskConical, MapIcon, Telescope } from '../mocks/generated/icons';

const GLYPHS = {
  scout: Telescope,
  planner: MapIcon,
  implementer: CodeXml,
  tester: FlaskConical,
  reviewer: Eye,
} as const;

export type RoleGlyphName = keyof typeof GLYPHS;

type Props = {
  readonly name: RoleGlyphName;
};

export const RoleGlyph = ({ name }: Props) => {
  const Glyph = GLYPHS[name];

  return <Glyph className="roleGlyph" size={18} />;
};
