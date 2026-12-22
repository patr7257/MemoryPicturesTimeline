"use client";

// Opens the device picker. Nothing at all for a viewer who may not cast, where
// casting is impossible, in a browser with no TV in reach, or while already
// casting (the bar takes over then).
import { Cast } from "lucide-react";

import { useCast } from "@/components/cast/CastProvider";
import { Button } from "@/components/ui/button";
import { mayShowButton } from "@/lib/cast/remote-core";
import { cn } from "@/lib/utils";

export function CastButton({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const cast = useCast();
  if (!cast || !mayShowButton(cast.platform, cast.snapshot.sender)) return null;
  return (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "outline"}
      className={cn("h-11 min-w-11 px-4 md:h-8 md:px-2.5 pointer-coarse:h-11", className)}
      aria-label={iconOnly ? "Cast to TV" : undefined}
      aria-busy={cast.connecting}
      disabled={cast.connecting}
      onClick={cast.connect}
    >
      <Cast className={iconOnly ? "size-5" : undefined} />
      {!iconOnly && "Cast to TV"}
    </Button>
  );
}
