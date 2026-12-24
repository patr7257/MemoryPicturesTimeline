// The shared look of the settings pages.
export function SettingsPage({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <>
      <h2 className="font-hand text-3xl leading-none sm:text-4xl">{title}</h2>
      {intro && <p className="mt-2 max-w-prose text-pretty text-muted-foreground">{intro}</p>}
      <div className="mt-5 space-y-8">{children}</div>
    </>
  );
}

export function SettingsCard({ children }: { children: React.ReactNode }) {
  return <div className="divide-y divide-border rounded-xl bg-card px-4 shadow-[0_2px_10px_var(--paper-shadow)]">{children}</div>;
}

export function SettingsRow({ label, children, action }: { label: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <h3 className="font-bold">{label}</h3>
        <div className="mt-0.5 break-words text-muted-foreground">{children}</div>
      </div>
      {action}
    </div>
  );
}
