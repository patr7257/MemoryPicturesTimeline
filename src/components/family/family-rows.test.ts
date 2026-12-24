import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ inApp: false }));
vi.mock("@/actions/family", () => ({ resendInvite: async () => ({ ok: true }) }));
vi.mock("@/actions/own-family", () => ({}));
vi.mock("@/lib/toast", () => ({ toast: {} }));
// The path alias is not set up in the tests.
vi.mock("@/lib/utils", () => vi.importActual("../../lib/utils"));
vi.mock("@/lib/members", () => vi.importActual("../../lib/members"));
vi.mock("@/lib/family-admin", () => vi.importActual("../../lib/family-admin"));
vi.mock("@/lib/person-colors", () => vi.importActual("../../lib/person-colors"));
vi.mock("@/lib/share-rules", () => vi.importActual("../../lib/share-rules"));
vi.mock("@/components/ui/alert-dialog", () => vi.importActual("../ui/alert-dialog"));
vi.mock("@/components/ui/badge", () => vi.importActual("../ui/badge"));
vi.mock("@/components/ui/button", () => vi.importActual("../ui/button"));
vi.mock("@/components/ui/input", () => vi.importActual("../ui/input"));
vi.mock("@/components/ui/label", () => vi.importActual("../ui/label"));
vi.mock("@/lib/capacity", () => vi.importActual("../../lib/capacity"));
vi.mock("@/lib/format-bytes", () => vi.importActual("../../lib/format-bytes"));
vi.mock("@/lib/subscription-tabs", () => vi.importActual("../../lib/subscription-tabs"));
vi.mock("@/lib/usage-bar", () => vi.importActual("../../lib/usage-bar"));
vi.mock("@/components/admin/parts", () => vi.importActual("../admin/parts"));
vi.mock("@/components/demo/AccountNeededSheet", () => ({ useInAppShell: () => shell.inApp }));
vi.mock("@/components/subscriptions/WebOnly", () => vi.importActual("../subscriptions/WebOnly"));
vi.mock("@/components/upgrade/useUpgrade", () => ({
  useUpgrade: () => ({ refused: () => false, popup: null }),
  FamilyUpgradeButton: ({ limit, label }: { limit: object; label: string }) =>
    createElement("button", { "aria-label": label, "data-limit": JSON.stringify(limit) }, "Upgrade"),
}));
vi.mock("@/components/family/AddOrInviteForm", () => ({ AddOrInviteForm: () => "the invite form" }));
vi.mock("@/components/family/ColorSwatches", () => vi.importActual("./ColorSwatches"));
vi.mock("@/components/family/FamilyChecks", () => vi.importActual("./FamilyChecks"));
vi.mock("@/components/family/FamilyMembers", () => vi.importActual("./FamilyMembers"));
vi.mock("@/components/family/LoginEditor", () => vi.importActual("./LoginEditor"));
vi.mock("@/components/family/LoginsList", () => ({ LoginsList: () => "the logins list" }));
vi.mock("@/components/family/MemberRow", () => vi.importActual("./MemberRow"));
vi.mock("@/components/family/PersonDot", () => vi.importActual("./PersonDot"));
vi.mock("@/components/family/SendAgain", () => vi.importActual("./SendAgain"));
vi.mock("@/components/filter/PickSheet", () => ({
  PickSheet: ({ name, label, disabled }: { name: string; label: string; disabled?: boolean }) =>
    createElement("button", { disabled }, `${name}: ${label}`),
}));

import { familyDashboard } from "../../lib/family-dashboard";
import type { AdminPerson } from "../../lib/member-queries";
import type { MemberLogin } from "../../lib/members";
import type { OwnFamilyPerson } from "../../lib/own-family-queries";
import { FamilyDashboard } from "./FamilyDashboard";
import { FamilyName } from "./FamilyName";
import { LoginEditor } from "./LoginEditor";
import { OwnFamilyAdmin } from "./OwnFamilyAdmin";
import { PeopleTab } from "./PeopleTab";

const login = (over: Partial<MemberLogin>): MemberLogin => ({
  kind: "member",
  id: "m1",
  email: "alex@example.com",
  role: "super_admin",
  personId: "p1",
  personName: "Alex",
  status: "active",
  passkeyCount: 2,
  ...over,
});
const LOGINS = [login({}), login({ id: "m2", email: "bo@example.com", role: "member", personId: "p2", personName: "Bo", status: "invited", passkeyCount: 0 })];
const person = (id: string, name: string): AdminPerson => ({
  id,
  name,
  color: null,
  familyIds: ["f1"],
  logins: LOGINS.filter((l) => l.personId === id),
  soleTrips: 0,
  soleTripPhotos: 0,
});
const family = { id: "f1", name: "The Holm family", memberIds: ["p1", "p2", "p3"] };
const PEOPLE = [person("p1", "Alex"), person("p2", "Bo"), person("p3", "Caro")];

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const rowsOf = (html: string) => html.split(/<li(?=[ >])/).slice(1).map((row) => text(`<li${row.split("</li>")[0]}`));

const superAdmin = (inviteOpen = false) =>
  renderToStaticMarkup(
    createElement(PeopleTab, {
      only: family,
      inviteOpen,
      families: [family],
      people: PEOPLE,
      logins: LOGINS,
      colors: {},
      viewerEmail: "Alex@example.com",
      invitePersonId: null,
    }),
  );

const OWN: OwnFamilyPerson[] = [
  { id: "p1", name: "Alex", isAdmin: true, isSelf: true, login: { email: "alex@example.com", status: "active" } },
  { id: "p2", name: "Bo", isAdmin: false, isSelf: false, login: { email: "bo@example.com", status: "invited" } },
  { id: "p3", name: "Caro", isAdmin: false, isSelf: false, login: null },
];
const familyAdmin = (inviteOpen = false) =>
  renderToStaticMarkup(createElement(OwnFamilyAdmin, { familyId: "f1", familyName: family.name, people: OWN, colors: {}, inviteOpen }));

describe("the family's page for who manages it", () => {
  it("has the people with their logins, and the invitation to send again in the row it is about", () => {
    expect(rowsOf(superAdmin())).toEqual([
      "Alex You Super admin Active alex@example.com",
      "Bo Invited bo@example.com Send again",
      "Caro No login",
    ]);
    expect(superAdmin()).not.toContain("the logins list");
    expect(rowsOf(familyAdmin())).toEqual([
      "Alex You Family admin Active alex@example.com",
      "Bo Invited bo@example.com Send again",
      "Caro No login",
    ]);
  });

  it("has no tabs, and opens the invite form in place", () => {
    for (const html of [superAdmin(), familyAdmin()]) {
      expect(html).not.toContain('role="tab"');
      expect(text(html)).toContain("Family members Invite");
      expect(html).not.toMatch(/the invite form|Add someone/);
    }
    expect(superAdmin(true)).toContain("the invite form");
    expect(familyAdmin(true)).toContain("Add someone");
  });

  it("gives a family admin no way to change their own row", () => {
    expect(familyAdmin()).not.toContain('aria-label="Edit Alex"');
    expect(familyAdmin()).toContain('aria-label="Edit Bo"');
  });
});

describe("one login behind the pencil", () => {
  const editor = (of: MemberLogin, isSelf: boolean) =>
    renderToStaticMarkup(createElement(LoginEditor, { login: of, isSelf, people: PEOPLE.map(({ id, name }) => ({ id, name })) }));

  it("cannot be demoted or removed when it is one's own", () => {
    const html = editor(LOGINS[0], true);
    expect(html).toContain('<button disabled="">Role: Super admin');
    expect(html).toContain("This is your own login");
    expect(html).toContain("2 passkeys");
    expect(html).not.toContain("Remove login");
  });

  it("can be changed and removed when it is someone else's", () => {
    const html = editor(LOGINS[1], false);
    expect(html).toContain("<button>Role: Member");
    expect(html).toContain("Belongs to: Bo");
    expect(html).toContain("Remove login");
  });
});

describe("the title", () => {
  const title = (rename: (() => Promise<{ ok: true }>) | null) =>
    renderToStaticMarkup(createElement(FamilyName, { name: family.name, rename }));

  it("is the family's name, with a pencil only for who may rename it", () => {
    expect(text(title(null))).toBe(family.name);
    expect(title(null)).not.toContain("<button");
    expect(title(async () => ({ ok: true }))).toContain('aria-label="Rename the family"');
  });
});

describe("the dashboard", () => {
  const board = (showPlans: boolean, people = 2) =>
    renderToStaticMarkup(
      createElement(FamilyDashboard, {
        familyId: "f1",
        view: familyDashboard({
          planId: "plus",
          storage: { usedBytes: 1024 ** 3, limitBytes: 20 * 1024 ** 3, fraction: 0.05, overLimit: false, full: false },
          people,
          figures: { vacations: 4, seen: 4, photos: 80, days: 30, years: 2, firstYear: 2025, lastYear: 2026, countries: 3, sharedCountries: 1 },
          isAdmin: true,
          admins: ["Alex"],
          showPlans,
        }),
      }),
    );
  const LINK = "/settings/subscription?tab=family";

  it("leads to the subscriptions, and to the popup from the card that is running out when one is", () => {
    expect(board(true)).toContain("See all subscriptions");
    expect(board(true, 5)).toContain('aria-label="Upgrade for more family members"');
    expect(board(true, 5)).not.toContain("See all subscriptions");
    expect(board(true, 5).replaceAll("&quot;", '"')).toContain(JSON.stringify({ kind: "people", familyId: "f1" }));
  });

  it("has no way there in the iPhone app, also when the server did not recognise it", () => {
    expect(board(false, 5)).not.toContain(LINK);
    shell.inApp = true;
    const html = board(true, 5);
    shell.inApp = false;
    expect(html).not.toContain(LINK);
    expect(html).not.toContain("Upgrade");
    expect(text(html)).toContain("Family members 5 of 5");
  });
});
