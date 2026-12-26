const CRISP_RIM =
  'inset 0 2.5px 1.5px rgb(255 255 255 / 0.92), inset 2px 0 1.5px rgb(255 255 255 / 0.55), inset -2px 0 1.5px rgb(255 255 255 / 0.55), inset 0 14px 20px -9px rgb(255 255 255 / 0.5), inset 0 40px 60px -28px rgb(255 240 225 / 0.3)';
const SOFT_RIM =
  'inset 0 11px 17px -6px rgb(255 255 255 / 0.55), inset 0 2.4px 2.4px rgb(255 255 255 / 0.55), inset 0 34px 55px -23px rgb(255 240 225 / 0.28)';

export const GLASS_LOGOS = {
  'LinkedIn logo': {
    picture: { file: 'linkedin-company-cover.jpg', width: 4168, left: -47, top: -174 },
    filter: 'blur(28px) saturate(1.75) brightness(0.9)',
    radius: 105,
    edge: 9,
    rim: CRISP_RIM,
    mark: 546,
    isCutOut: false,
  },
  'X logo': {
    picture: { file: 'x-header.jpg', width: 3809, left: -29, top: -1005 },
    filter: 'blur(31px) saturate(1.7) brightness(0.95)',
    radius: 400,
    edge: 0,
    rim: SOFT_RIM,
    mark: 470,
    isCutOut: false,
  },
  'README logo': {
    picture: { file: 'x-header.jpg', width: 3809, left: -29, top: -970 },
    filter: 'blur(30px) saturate(1.75)',
    radius: 191,
    edge: 9,
    rim: CRISP_RIM,
    mark: 573,
    isCutOut: true,
  },
};
