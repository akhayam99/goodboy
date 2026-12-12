const HERO_CAPTURE_VISIBLE_PX = 240;
const HERO_FIRST_SCREEN_PX = 900;

export const checkHome = ({ fail, rules, viewport }) => {
  if (rules.heroMock === null) {
    fail('no [data-hero-capture] on the home page');
  } else if (viewport.isDesktop === true) {
    const visible =
      Math.min(rules.heroMock.bottom, HERO_FIRST_SCREEN_PX) - Math.max(rules.heroMock.top, 0);
    if (visible < HERO_CAPTURE_VISIBLE_PX) {
      fail(
        `${Math.round(Math.max(visible, 0))} px of the hero capture show in the first ${HERO_FIRST_SCREEN_PX} px, at least ${HERO_CAPTURE_VISIBLE_PX} are needed`,
      );
    }
  }
  rules.headingEdges.forEach((message) => fail(message));
};
