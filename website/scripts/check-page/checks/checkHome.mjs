const HERO_CAPTURE_VISIBLE_PX = 240;
const HERO_FIRST_SCREEN_PX = 900;
const PHONE_VISIBLE_PX = 660;

export const checkHome = ({ fail, probe, rules, viewport }) => {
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
  if (viewport.isTouch === true) {
    if (probe.heroCtaBottom === null || probe.bannerHeight === null) {
      fail('no hero button or no consent card on a touch device');
      return;
    }
    const needed = Math.round(probe.heroCtaBottom + probe.bannerHeight);
    if (needed > PHONE_VISIBLE_PX) {
      fail(
        `the hero button and the consent card need ${needed} px, a phone with its browser bars open shows ${PHONE_VISIBLE_PX}`,
      );
    }
  }
};
