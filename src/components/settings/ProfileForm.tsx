"use client";

import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";

import { saveProfile } from "@/actions/profile";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { textOn } from "@/lib/person-colors";
import { defaultInitials, INITIALS_MAX, type ColorChoice } from "@/lib/profile";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const FIELD = "h-11 text-base pointer-fine:h-9 md:text-sm";

export function ProfileForm({
  name,
  email,
  person,
}: {
  name: string;
  email: string;
  // Null for a login without a person: only the name can be set.
  person: { initials: string | null; colorKey: string | null; hex: string | undefined; colors: ColorChoice[] } | null;
}) {
  // Only what was touched; everything else follows the saved profile.
  const [draft, setDraft] = useState<{ name?: string; initials?: string; color?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const shownName = draft.name ?? name;
  const standard = defaultInitials(shownName, email);
  const typed = draft.initials ?? person?.initials ?? null;
  const shownInitials = (typed ?? standard).trim().toUpperCase() || standard;
  // A colour somebody else took meanwhile drops out by itself.
  const picked = person?.colors.find((c) => c.key === draft.color && !c.taken);
  const hex = picked?.hex ?? person?.hex;
  const dirty =
    shownName !== name ||
    (person !== null && (typed ?? standard) !== (person.initials ?? standard)) ||
    (picked !== undefined && picked.key !== person?.colorKey);

  function set(change: typeof draft) {
    setError(null);
    setDraft((d) => ({ ...d, ...change }));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await saveProfile({ name: shownName, initials: typed ?? "", color: picked?.key ?? null }).catch(() => null);
      if (!res?.ok) {
        setError(res?.error ?? "Something went wrong. Try again.");
        return;
      }
      setDraft({});
      toast.success("Profile saved");
    });
  }

  return (
    <form
      onSubmit={save}
      data-unsaved-work={dirty ? "" : undefined}
      className="space-y-6 rounded-xl bg-card p-4 shadow-[0_2px_10px_var(--paper-shadow)] sm:p-6"
    >
      {person && (
        <div className="flex items-center gap-4">
          <Avatar className="size-20">
            <AvatarFallback
              aria-label={`Your circle: ${shownInitials}`}
              role="img"
              className="bg-primary/15 text-3xl font-semibold text-accent-foreground"
              style={hex ? { backgroundColor: hex, color: textOn(hex) } : undefined}
            >
              {shownInitials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-lg font-bold break-words">{shownName.trim() || "Your name"}</p>
            <p className="text-pretty text-muted-foreground">This is your circle at the top of every page. The colour is also yours on the maps.</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="own-name" className="text-base font-bold">
          Name
        </Label>
        <Input
          id="own-name"
          autoComplete="name"
          required
          maxLength={60}
          value={shownName}
          onChange={(e) => set({ name: e.target.value })}
          className={FIELD}
        />
      </div>

      {person && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="own-initials" className="text-base font-bold">
              Initials
            </Label>
            <Input
              id="own-initials"
              aria-describedby="own-initials-hint"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={standard}
              value={typed ?? standard}
              onChange={(e) => set({ initials: Array.from(e.target.value.normalize("NFC")).slice(0, INITIALS_MAX).join("") })}
              className={cn(FIELD, "w-24 uppercase")}
            />
            <p id="own-initials-hint" className="text-sm text-muted-foreground">
              1 to {INITIALS_MAX} letters or digits. Leave it empty to use the letters of your name.
            </p>
          </div>

          <fieldset aria-describedby="own-colour-hint">
            <legend className="mb-2 text-base font-bold">Colour</legend>
            <div className="flex flex-wrap gap-1">
              {person.colors.map((c) => (
                <label key={c.key} title={colorLabel(c)} className={cn("relative", c.taken ? "cursor-not-allowed" : "cursor-pointer")}>
                  <input
                    type="radio"
                    name="own-colour"
                    value={c.key}
                    aria-label={colorLabel(c)}
                    checked={(picked?.key ?? person.colorKey) === c.key}
                    disabled={c.taken}
                    onChange={() => set({ color: c.key })}
                    className="peer sr-only"
                  />
                  <span className="grid size-11 place-items-center rounded-full border-2 border-transparent peer-checked:border-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground [&_svg]:hidden peer-checked:[&_svg]:block peer-disabled:[&_svg]:block">
                    <span
                      className={cn("grid size-8 place-items-center rounded-full", c.taken && "opacity-35")}
                      style={{ backgroundColor: c.hex, color: textOn(c.hex) }}
                    >
                      {c.taken ? <X aria-hidden className="size-5" /> : <Check aria-hidden className="size-5" />}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <p id="own-colour-hint" className="mt-2 text-sm text-muted-foreground">
              Everyone in a family has their own colour. The ones with a cross are taken.
            </p>
          </fieldset>
        </>
      )}

      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !dirty} className="h-11 px-6 text-sm">
        {pending ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}

function colorLabel(c: ColorChoice): string {
  if (!c.taken) return c.name;
  return c.takenBy ? `${c.name}, taken by ${c.takenBy}` : `${c.name}, taken`;
}
