import React from 'react';
import OwinoInteractiveLoader from '@/components/common/OwinoInteractiveLoader';

/**
 * Main-panel loading view rendered inside PersistentAppShell's `<main>` during
 * route transitions so the Sidebar, Header, and Bottom Nav remain untouched.
 */
export function RouteLoadingShell({ statusText }: { statusText?: string } = {}) {
  return <OwinoInteractiveLoader variant="inline" statusText={statusText} />;
}
