"use client";

// The family's name, and the way to change it for whoever may. The children take
// the place of the heading: the list to change family, which shows the name.
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";
import { FAMILY_NAME_MAX } from "@/lib/family-admin";

const small = "h-11 px-3 text-sm pointer-fine:h-9";

export function FamilyName({
  familyId,
  name,
  rename,
  children,
}: {
  familyId: string;
  name: string;
  // Null for someone who may not rename it.
  rename: ((name: string) => Promise<ActionResult>) | null;
  children?: React.ReactNode;
}) {
  const [pending, start] = useTransition();
  // Null while nobody is renaming.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function stop() {
    setDraft(null);
    setError(null);
  }

  if (draft === null || rename === null) {
    return (
      <div className="flex items-center gap-x-3">
        {children ?? <h3 className="font-hand min-w-0 text-3xl break-words">{name}</h3>}
        {rename && (
          <Button variant="ghost" className={small} onClick={() => setDraft(name)}>
            Rename
          </Button>
        )}
      </div>
    );
  }
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onKeyDown={(e) => e.key === "Escape" && stop()}
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await rename(draft);
          if (res.ok) stop();
          else setError(res.error);
        });
      }}
    >
      <div className="flex min-w-48 flex-1 flex-col gap-1.5">
        <Label htmlFor={`rename-${familyId}`}>Family name</Label>
        <Input
          id={`rename-${familyId}`}
          className="h-11 text-base pointer-fine:h-10 md:text-sm"
          maxLength={FAMILY_NAME_MAX}
          required
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      </div>
      <Button type="submit" className={small} disabled={pending}>
        Save
      </Button>
      <Button type="button" variant="ghost" className={small} onClick={stop}>
        Cancel
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
