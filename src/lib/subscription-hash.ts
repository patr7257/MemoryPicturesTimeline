// Where the links from before the tabs lead. Apart from subscription-tabs.ts,
// which reads the prices and must stay on the server.

// Null for a hash that was never a part of the page.
export function subscriptionHrefOfHash(hash: string): string | null {
  if (hash === "#family-plan") return "/settings/subscription?tab=family";
  if (hash === "#own-plan") return "/settings/subscription";
  return null;
}
