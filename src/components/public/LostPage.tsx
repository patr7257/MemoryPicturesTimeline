// The page for a dead end: a missing address or a crash. It always carries its
// own way out, because the iPhone app and home screen installs have no back button.
import { SIDE_SAFE } from "@/components/public/side-safe";
import { Scene } from "@/components/subscriptions/PlanArt";
import { cn } from "@/lib/utils";

export const lostAction =
  "inline-flex h-12 items-center justify-center rounded-lg bg-foreground px-6 font-bold text-background transition-colors duration-100 hover:bg-foreground/85";
export const lostSecondAction =
  "inline-flex h-12 items-center justify-center rounded-lg border-2 border-foreground px-6 font-bold";

export function LostPage({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main
      className={cn(
        "mx-auto flex w-full max-w-md flex-col items-center pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center",
        SIDE_SAFE,
      )}
    >
      <div aria-hidden className="relative w-56 -rotate-3 bg-card p-3 pb-10 shadow-[0_6px_24px_var(--paper-shadow)]">
        <span className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-2 bg-tape shadow-sm" />
        <div className="h-32 overflow-hidden">
          <Scene id="islands" />
        </div>
      </div>
      <h1 className="font-hand mt-8 text-5xl leading-none text-balance">{title}</h1>
      <p className="mt-3 text-pretty text-muted-foreground">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}
