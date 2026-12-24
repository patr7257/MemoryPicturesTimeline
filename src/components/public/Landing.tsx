import { Lock } from "lucide-react";
import Link from "next/link";

import { signUpLabel } from "@/components/demo/signup-state";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { SIDE_SAFE } from "@/components/public/side-safe";
import { Scene, Stamp, type SceneId } from "@/components/subscriptions/PlanArt";
import { demoHref } from "@/lib/demo/ids";
import { PLANS } from "@/lib/plans";
import { PAGE_TEXT } from "@/lib/pricing-copy";
import { cn } from "@/lib/utils";

export const LINK_EXPIRED = "That link has expired or was already used. Ask for a new one.";

const primary =
  "inline-flex h-13 items-center rounded-lg bg-foreground px-7 text-lg font-bold text-background transition-colors duration-100 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const second =
  "inline-flex h-13 items-center rounded-lg text-lg font-bold underline decoration-2 underline-offset-6 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

// The public front page. The pictures are drawings: no family's photo is ever
// shown here. "Demo tour" opens the example, a made-up family with stock photos.
export function Landing({
  signupOpen,
  loginOpen,
  linkFailed,
}: {
  signupOpen: boolean;
  loginOpen: boolean;
  linkFailed: boolean;
}) {
  const start = signUpLabel(signupOpen);
  return (
    <div className="overflow-x-clip selection:bg-accent">
      <PublicHeader signedIn={false} loginOpen={loginOpen} notice={linkFailed ? LINK_EXPIRED : null} />
      <main>
        <section className={cn("mx-auto grid w-full max-w-6xl gap-14 pt-12 pb-20 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:items-center", SIDE_SAFE)}>
          <div>
            <h1 className="font-hand text-7xl leading-[0.9] text-balance sm:text-8xl">A trip down memory lane</h1>
            <p className="mt-6 max-w-lg text-xl text-pretty">
              Vacation Timeline keeps your family&apos;s vacations in one place, year by year: the photos, the places and the stories you tell about them.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Link href="/signup" className={primary}>
                {start}
              </Link>
              <Link href={demoHref("/timeline")} className={second}>
                Demo tour
              </Link>
              <Link href="/subscriptions" className={second}>
                See subscriptions
              </Link>
            </div>
          </div>
          <div aria-hidden className="relative mx-auto h-[24rem] w-full max-w-md sm:h-[29rem]">
            <Print scene="islands" caption="Croatia, 2016" className="top-0 right-0 w-56 rotate-6 sm:w-64" />
            <Print scene="mountains" caption="Norway, 2021" className="top-10 left-0 w-56 -rotate-6 sm:top-10 sm:w-64" />
            <Print scene="beach" caption="Skagen, 2024" className="right-4 bottom-0 w-60 rotate-2 sm:right-8 sm:w-72" tape />
          </div>
        </section>

        <section aria-labelledby="how" className={cn("relative mx-auto w-full max-w-6xl py-16", SIDE_SAFE)}>
          <h2 id="how" className="font-hand max-w-2xl text-5xl leading-none text-balance sm:text-6xl">
            Every vacation becomes a stop along the way
          </h2>
          <ol className="relative mt-14 list-none space-y-20 p-0 lg:space-y-24">
            {/* The route the stops sit on. */}
            <li aria-hidden className="absolute inset-y-6 left-1/2 hidden border-l-4 border-dotted border-primary/50 lg:block" />
            <Stop
              title="See the years go by"
              text="Scroll from the latest summer back to the first one. Every vacation has its own scrapbook page, with captions on the photos and notes from those who were there."
            >
              <div className="flex items-start justify-center pt-4">
                <Print scene="beach" caption="2024" className="static -mr-6 w-32 -rotate-3 sm:-mr-8 sm:w-48" />
                <Print scene="mountains" caption="2021" className="static z-10 mt-8 w-32 rotate-2 sm:w-48" />
                <Print scene="islands" caption="2016" className="static -ml-6 w-32 -rotate-1 sm:-ml-8 sm:w-48" />
              </div>
            </Stop>
            <Stop
              flip
              title="Find the spot on the map"
              text="Photos that know where they were taken land on the map by themselves. The rest you place by hand, and the globe shows every vacation at once."
            >
              <RouteMap />
            </Stop>
            <Stop
              title="Collect the countries"
              text="Your vacations fill in a map of the countries you have been to. Add the years, keep a wishlist, and compare with the rest of the family. An optional extra."
            >
              <div className="flex flex-wrap justify-center gap-y-2">
                <Stamp id="countries" className="-mx-1 size-28 sm:size-36" />
                <Stamp id="wishlist" className="-mx-1 mt-6 size-28 sm:size-36" />
                <Stamp id="globe" className="-mx-1 size-28 sm:size-36" />
              </div>
            </Stop>
            <Stop
              flip
              title="Put the show on"
              text="Dim the lights and let the slideshow run: one photo at a time, or a whole vacation with its notes underneath."
            >
              <div className="mx-auto max-w-md rounded-xl bg-foreground p-4 pb-6 shadow-[0_10px_30px_var(--paper-shadow)]">
                <div className="h-52 overflow-hidden sm:h-60">
                  <Scene id="islands" />
                </div>
                <p className="font-hand mt-3 text-center text-2xl text-background">The day we rented the boat</p>
              </div>
            </Stop>
          </ol>
        </section>

        <section aria-labelledby="private" className="mt-16 bg-foreground text-background">
          <div className={cn("mx-auto grid w-full max-w-6xl gap-8 py-20 lg:grid-cols-[auto_1fr] lg:gap-14", SIDE_SAFE)}>
            <Lock aria-hidden className="size-16 text-accent" strokeWidth={1.5} />
            <div>
              <h2 id="private" className="font-hand text-5xl leading-none text-balance sm:text-6xl">For your family&apos;s eyes only</h2>
              <p className="mt-5 max-w-2xl text-xl text-pretty">
                You decide who is in the family. A vacation is seen by whoever made it, the people who were on it and those they share it with, and nobody else.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="price" className={cn("mx-auto w-full max-w-6xl py-24 text-center", SIDE_SAFE)}>
          <h2 id="price" className="font-hand text-5xl leading-none text-balance sm:text-7xl">
            {PLANS.free.maxPeople} people, {PLANS.free.maxVacations} vacations, {PLANS.free.maxPhotosPerVacation} photos in each, 0 kr
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-xl text-pretty">
            Start with the vacations you talk about most. If the family wants more room, one subscription covers everyone.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
            <Link href="/signup" className={primary}>
              {start}
            </Link>
            <Link href="/subscriptions" className={second}>
              See subscriptions
            </Link>
          </div>
          <p className="mx-auto mt-12 max-w-xl text-pretty text-muted-foreground">{PAGE_TEXT.backupText}</p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function Print({ scene, caption, className, tape = false }: { scene: SceneId; caption: string; className?: string; tape?: boolean }) {
  return (
    <div className={cn("absolute bg-card p-2.5 pb-2 shadow-[0_6px_24px_var(--paper-shadow)]", className)}>
      {tape && <span className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-2 bg-tape shadow-sm" />}
      <div className="aspect-[5/4] overflow-hidden">
        <Scene id={scene} />
      </div>
      <p className="font-hand pt-1.5 text-center text-2xl leading-tight">{caption}</p>
    </div>
  );
}

function Stop({ title, text, flip = false, children }: { title: string; text: string; flip?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-center lg:gap-28">
      <span aria-hidden className="absolute top-1/2 left-1/2 hidden size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-background bg-primary lg:block" />
      <div className={cn(flip && "lg:order-2")}>
        <h3 className="font-hand text-4xl leading-none text-balance sm:text-5xl">{title}</h3>
        <p className="mt-4 max-w-md text-lg text-pretty">{text}</p>
      </div>
      <div aria-hidden>{children}</div>
    </li>
  );
}

function RouteMap() {
  return (
    <svg viewBox="0 0 440 280" className="mx-auto block w-full max-w-md -rotate-1 bg-country-sea shadow-[0_6px_24px_var(--paper-shadow)]">
      <g fill="var(--country-land)" stroke="var(--border)" strokeWidth="2">
        <path d="M0 0h168c10 22-8 34-2 54 7 22 34 18 38 42 4 26-26 30-30 52-5 26 18 40 6 62-14 26-52 12-76 30-22 16-20 34-34 40H0z" />
        <path d="M262 0h178v132c-24 8-42-8-66 0-22 8-22 30-46 32-26 2-34-22-36-46-2-30-24-34-32-60-6-22 2-40 2-58z" />
        <path d="M284 214c26-22 66-30 98-16 22 10 36 26 58 28v54H262c-4-26 2-50 22-66z" />
      </g>
      <path d="M96 84c50 10 66 60 118 66 58 8 74-44 132-76" fill="none" stroke="var(--primary)" strokeWidth="4" strokeDasharray="2 11" strokeLinecap="round" />
      <path d="M214 150c30 40 70 56 128 84" fill="none" stroke="var(--primary)" strokeWidth="4" strokeDasharray="2 11" strokeLinecap="round" />
      {[
        [96, 84],
        [346, 74],
        [342, 234],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M0 0c-13-15-20-24-20-35a20 20 0 1 1 40 0c0 11-7 20-20 35z" fill="var(--primary)" />
          <circle cy="-35" r="7.5" fill="var(--card)" />
        </g>
      ))}
    </svg>
  );
}
