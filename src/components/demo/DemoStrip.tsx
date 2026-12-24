// The line below the header that says what this is, on every page of the example.
export function DemoStrip({ family }: { family: string }) {
  return (
    <aside aria-label="About this example" className="border-b border-border bg-accent/50">
      <div className="mx-auto flex min-h-11 max-w-5xl items-center gap-3 px-4 xl:max-w-6xl">
        <span className="shrink-0 border border-foreground/50 px-1.5 py-0.5 text-[11px] leading-none font-bold tracking-widest">
          EXAMPLE
        </span>
        <p className="min-w-0 flex-1 py-1.5 text-[13px] leading-snug sm:text-sm">
          This is {family}. They are made up.
          <span className="hidden md:inline"> Yours starts empty and fills up with your own photos.</span>
        </p>
      </div>
    </aside>
  );
}
