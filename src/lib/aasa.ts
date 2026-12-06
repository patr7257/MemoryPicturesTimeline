/**
 * The apple-app-site-association file. iOS fetches it from this host before the
 * app may use the host's passkeys (webcredentials) and open its links in the
 * app (applinks). Only /app/link opens the app; every other link stays in the
 * browser. The Team ID comes from env (APPLE_TEAM_ID); without a valid one the
 * file is not served at all.
 */

export const IOS_BUNDLE_ID = "dk.patrickrobel.memories";

const TEAM_ID = /^[A-Z0-9]{10}$/;

export function buildAasa(teamId: string | undefined): object | null {
  if (teamId === undefined || !TEAM_ID.test(teamId)) return null;
  const appId = `${teamId}.${IOS_BUNDLE_ID}`;
  return {
    webcredentials: { apps: [appId] },
    applinks: {
      details: [
        {
          appIDs: [appId],
          // The trailing-slash form too, in case a mail client or a redirect adds one.
          components: [{ "/": "/app/link" }, { "/": "/app/link/" }],
        },
      ],
    },
  };
}
