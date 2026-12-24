import { redirect } from "next/navigation";

import { getViewer } from "@/lib/access";
import { canAdminister } from "@/lib/access-policy";

// An old address: everyone for a super admin, the family for a member.
export default async function PeoplePage() {
  redirect(canAdminister(await getViewer()) ? "/admin#people" : "/family");
}
