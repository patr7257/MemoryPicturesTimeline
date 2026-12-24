"use client";

// The name of a family as the title of its page, and the way to change it for
// whoever may: the pencil turns the title into a field in the same place.
import { useState, useTransition } from "react";
import { Check, Pencil, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import { FAMILY_NAME_MAX } from "@/lib/family-admin";

const icon = "size-11 shrink-0 pointer-fine:size-9";
const title = "font-hand text-3xl leading-none sm:text-4xl";

export function FamilyName({
  name,
  rename,
}: {
  name: string;
  // Null for someone who may not rename it.
  rename: ((name: string) => Promise<ActionResult>) | null;
}) {
  const [pending, start] = useTransition();
  // Null while nobody is renaming.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The pencil comes back with the focus once the field has been open.
  const [wasOpen, setWasOpen] = useState(false);

  function stop() {
    setDraft(null);
    setError(null);
  }

  if (draft === null || rename === null) {
    return (
      <div className="flex min-h-11 items-center gap-x-1">
        <h2 className={`${title} min-w-0 break-words`}>{name}</h2>
        {rename && (
          <Button
            variant="ghost"
            className={icon}
            aria-label="Rename the family"
            title="Rename"
            autoFocus={wasOpen}
            onClick={() => {
              setWasOpen(true);
              setDraft(name);
            }}
          >
            <Pencil />
          </Button>
        )}
      </div>
    );
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (pending || draft === null || rename === null) return;
    if (draft.trim() === name) {
      stop();
      return;
    }
    setError(null);
    start(async () => {
      const res = await rename(draft).catch(() => null);
      if (res?.ok) stop();
      else setError(res?.error ?? "Something went wrong. Try again.");
    });
  }

  return (
    <form onKeyDown={(e) => e.key === "Escape" && stop()} onSubmit={save}>
      <div className="flex min-h-11 items-center gap-x-1">
        <Input
          className={`${title} h-11 max-w-md flex-1 px-2 sm:h-11 md:text-4xl`}
          aria-label="Family name"
          aria-invalid={error !== null || undefined}
          aria-describedby={error ? "family-name-error" : undefined}
          autoComplete="off"
          autoFocus
          maxLength={FAMILY_NAME_MAX}
          required
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button type="submit" variant="ghost" className={icon} disabled={pending} aria-label="Save the name" title="Save">
          <Check />
        </Button>
        <Button type="button" variant="ghost" className={icon} aria-label="Cancel" title="Cancel" onClick={stop}>
          <X />
        </Button>
      </div>
      {error && (
        <p id="family-name-error" role="alert" className="mt-1 text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
