"use client";

import { useSearchParams } from "next/navigation";

import { PassportScreen } from "@/components/passport/PassportScreen";
import type { PassportView } from "@/lib/passport/types";

// ?person=<id> picks whose passport lies open. The first is the visitor's "own".
export function PassportSwitch({ views }: { views: PassportView[] }) {
  const person = useSearchParams().get("person");
  const view = views.find((v) => v.person.id === person) ?? views[0];
  return <PassportScreen key={view.person.id} view={view} />;
}
