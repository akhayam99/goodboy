const PATHS = {
  scout:
    'M5 15.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M13 15.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M11 15c.6-.5 1.400-.5 2 0M5.200 14.500 7 7.500h2.500l1 6M18.800 14.500 17 7.500h-2.500l-1 6',
  implementer: 'm8.500 8-4 4 4 4M15.500 8l4 4-4 4M13.300 6.500l-2.600 11',
  tester:
    'M9.500 5h5M10.500 5v5L6 18a1 1 0 0 0 .900 1.500h10.200A1 1 0 0 0 18 18l-4.500-8V5M8.200 14.500h7.600',
  reviewer:
    'M3.500 12S6.500 6.500 12 6.500 20.500 12 20.500 12 17.500 17.500 12 17.500 3.500 12 3.500 12ZM12 14.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600Z',
} as const;

type Props = {
  readonly name: keyof typeof PATHS;
};

export const LiveIcon = ({ name }: Props) => (
  <svg
    className="liveIcon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={PATHS[name]} />
  </svg>
);
