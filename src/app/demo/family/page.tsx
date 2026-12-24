import type { Metadata } from "next";

import { FamilyView } from "@/components/family/FamilyView";
import { demoFamilyView } from "@/lib/demo/views";

export const metadata: Metadata = { title: "My family" };

export default function DemoFamilyPage() {
  return <FamilyView {...demoFamilyView()} />;
}
