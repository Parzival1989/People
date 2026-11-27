import type { ReactNode } from "react";

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const OrbitIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="2.2" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="9.5" />
    <circle cx="18" cy="12" r="1.2" fill="currentColor" />
    <circle cx="6.5" cy="16.5" r="1.2" fill="currentColor" />
  </Svg>
);
export const PeopleIcon = () => (
  <Svg>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
    <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14c1.8.7 3 2.3 3 5" />
  </Svg>
);
export const TimeIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.2 2" />
  </Svg>
);
export const YouIcon = () => (
  <Svg>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.5 20c.6-3.7 3.6-6 7.5-6s6.9 2.3 7.5 6" />
  </Svg>
);
export const SlidersIcon = () => (
  <Svg>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Svg>
);
export const PlusIcon = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const BackIcon = () => (
  <Svg>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const CloseIcon = () => (
  <Svg>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

/** The app mark: three rings with a dot on each. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="var(--ink)" />
      <g fill="none" stroke="var(--logo-ring)" strokeWidth="1.4">
        <circle cx="24" cy="24" r="6.5" />
        <circle cx="24" cy="24" r="12" />
        <circle cx="24" cy="24" r="17.5" />
      </g>
      <circle cx="24" cy="24" r="2.8" fill="var(--bg)" />
      <circle cx="30" cy="18.5" r="2.6" fill="var(--v-nurture)" />
      <circle cx="13" cy="28" r="2.6" fill="var(--v-keep)" />
      <circle cx="35.5" cy="31.5" r="2.6" fill="var(--v-watch)" />
      <circle cx="19" cy="7.5" r="2.6" fill="var(--v-protect)" />
    </svg>
  );
}
