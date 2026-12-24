import { SettingsNav } from "@/components/settings/SettingsNav";

export default function SettingsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      <h1 className="font-hand text-4xl leading-none sm:text-5xl">Settings</h1>
      <div className="mt-5 grid gap-8 md:mt-6 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-12">
        <SettingsNav />
        <div className="min-w-0 max-w-2xl">{children}</div>
      </div>
    </main>
  );
}
