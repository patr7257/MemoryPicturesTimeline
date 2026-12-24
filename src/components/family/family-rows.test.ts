import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const address = vi.hoisted(() => ({ tab: "people" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams({ tab: address.tab }) }));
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
vi.mock("@/components/ui/address-tabs", () => vi.importActual("../ui/address-tabs"));
vi.mock("@/components/ui/badge", () => vi.importActual("../ui/badge"));
vi.mock("@/components/ui/button", () => vi.importActual("../ui/button"));
vi.mock("@/components/ui/input", () => vi.importActual("../ui/input"));
vi.mock("@/components/ui/label", () => vi.importActual("../ui/label"));
vi.mock("@/components/ui/tabs", () => vi.importActual("../ui/tabs"));
vi.mock("@/components/family/AddOrInviteForm", () => ({ AddOrInviteForm: () => null }));
vi.mock("@/components/family/ColorSwatches", () => vi.importActual("./ColorSwatches"));
vi.mock("@/components/family/FamilyChecks", () => vi.importActual("./FamilyChecks"));
vi.mock("@/components/family/FamilyTabs", () => vi.importActual("./FamilyTabs"));
vi.mock("@/components/family/LoginEditor", () => vi.importActual("./LoginEditor"));
vi.mock("@/components/family/LoginsList", () => ({ LoginsList: () => "the logins list" }));
vi.mock("@/components/family/MemberRow", () => vi.importActual("./MemberRow"));
vi.mock("@/components/family/OpenInvitations", () => vi.importActual("./OpenInvitations"));
vi.mock("@/components/family/PersonDot", () => vi.importActual("./PersonDot"));
vi.mock("@/components/filter/PickSheet", () => ({
  PickSheet: ({ name, label, disabled }: { name: string; label: string; disabled?: boolean }) =>
    createElement("button", { disabled }, `${name}: ${label}`),
}));

import type { AdminPerson } from "../../lib/member-queries";
import type { MemberLogin } from "../../lib/members";
import type { OwnFamilyPerson } from "../../lib/own-family-queries";
import { FamilyTabs } from "./FamilyTabs";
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
const rowsOf = (html: string) => html.split("<li").slice(1).map((row) => text(`<li${row.split("</li>")[0]}`));
const tabsOf = (html: string) => [...html.matchAll(/<button[^>]*role="tab"[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);

const superAdmin = () =>
  renderToStaticMarkup(
    createElement(
      FamilyTabs,
      null,
      createElement(PeopleTab, {
        only: family,
        families: [family],
        people: PEOPLE,
        logins: LOGINS,
        colors: {},
        viewerEmail: "Alex@example.com",
        invitePersonId: null,
      }),
    ),
  );

const OWN: OwnFamilyPerson[] = [
  { id: "p1", name: "Alex", isAdmin: true, isSelf: true, login: { email: "alex@example.com", status: "active" } },
  { id: "p2", name: "Bo", isAdmin: false, isSelf: false, login: { email: "bo@example.com", status: "invited" } },
  { id: "p3", name: "Caro", isAdmin: false, isSelf: false, login: null },
];
const familyAdmin = () =>
  renderToStaticMarkup(createElement(OwnFamilyAdmin, { familyId: "f1", familyName: family.name, people: OWN, colors: {} }));

beforeEach(() => {
  address.tab = "people";
});

describe("the family's page for who manages it", () => {
  it("has the people with their logins, and opens them for the old tab names", () => {
    for (const tab of ["people", "logins"]) {
      address.tab = tab;
      expect(tabsOf(superAdmin())).toEqual(["Family members", "Invite"]);
      expect(rowsOf(superAdmin())).toEqual([
        "Alex You Super admin Active alex@example.com",
        "Bo Invited bo@example.com",
        "Caro No login",
      ]);
      expect(superAdmin()).not.toContain("the logins list");
      expect(tabsOf(familyAdmin())).toEqual(["Family members", "Invite"]);
      expect(rowsOf(familyAdmin())).toEqual([
        "Alex You Family admin Active alex@example.com",
        "Bo Invited bo@example.com",
        "Caro No login",
      ]);
    }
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

  it("can be changed, invited again and removed when it is someone else's", () => {
    const html = editor(LOGINS[1], false);
    expect(html).toContain("<button>Role: Member");
    expect(html).toContain("Belongs to: Bo");
    expect(html).toContain("Send again");
    expect(html).toContain("Remove login");
    expect(editor(login({ id: "m3" }), false)).not.toContain("Send again");
  });
});
