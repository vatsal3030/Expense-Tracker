'use client';

import React from 'react';
import { AppFrame, useIsInsidePersistentShell } from './PersistentAppShell';

/**
 * Compatibility wrapper used across core pages. When mounted inside `RootLayout`'s
 * `PersistentAppShell`, returns `{children}` directly so Sidebar and Header stay
 * mounted without reloading across page navigations.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const insidePersistentShell = useIsInsidePersistentShell();

  if (insidePersistentShell) {
    return <>{children}</>;
  }

  return <AppFrame>{children}</AppFrame>;
}
