import { SettingsNav } from "@/components/settings/SettingsNav";

export default function SettingsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      {/* The page's own heading starts level with this one. A phone shows only that. */}
      <div className="md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:gap-12">
        <div>
          <h1 className="sr-only md:not-sr-only md:font-hand md:text-5xl md:leading-none">Settings</h1>
          <SettingsNav />
        </div>
        <div className="min-w-0 max-w-2xl">{children}</div>
      </div>
    </main>
  );
}
