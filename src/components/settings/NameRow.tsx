"use client";

import { useState, useTransition } from "react";
import { toast } from "@/lib/toast";

import { renameSelf } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { SettingsRow } from "./parts";

export function NameRow({ name }: { name: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (draft === null) {
    return (
      <SettingsRow
        label="Name"
        action={
          <Button variant="outline" className="h-11 px-4 text-sm pointer-fine:h-9" aria-label="Edit name" onClick={() => setDraft(name)}>
            Edit
          </Button>
        }
      >
        {name || "Not filled in"}
      </SettingsRow>
    );
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await renameSelf(draft ?? "");
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDraft(null);
      toast.success("Name saved");
    });
  }

  return (
    <form onSubmit={save} onKeyDown={(e) => e.key === "Escape" && setDraft(null)} className="flex flex-col gap-2 py-4">
      <Label htmlFor="own-name" className="text-base font-bold">
        Name
      </Label>
      <div className="flex flex-wrap gap-2">
        <Input id="own-name" autoFocus autoComplete="name" required maxLength={60} value={draft} onChange={(e) => setDraft(e.target.value)} className="h-11 min-w-48 flex-1 text-base pointer-fine:h-9 md:text-sm" />
        <Button type="submit" disabled={pending} className="h-11 px-4 text-sm pointer-fine:h-9">
          Save
        </Button>
        <Button variant="ghost" className="h-11 px-4 text-sm pointer-fine:h-9" onClick={() => setDraft(null)}>
          Cancel
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
