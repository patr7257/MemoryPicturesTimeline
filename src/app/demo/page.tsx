import { redirect } from "next/navigation";

import { demoHref } from "@/lib/demo/ids";

export default function DemoPage() {
  redirect(demoHref("/timeline"));
}
