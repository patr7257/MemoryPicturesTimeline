import { SettingsNav } from "@/components/settings/SettingsNav";

export default function SettingsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-24">
      <h1 className="font-hand text-5xl leading-none">Settings</h1>
      <div className="mt-6 grid gap-8 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-12">
        <SettingsNav />
        <div className="min-w-0 max-w-2xl">{children}</div>
      </div>
    </main>
  );
}
