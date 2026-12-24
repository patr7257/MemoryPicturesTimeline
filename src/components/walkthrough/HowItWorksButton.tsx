"use client";

// The question mark that plays the walkthrough: left of "Log in" on the public
// pages, left of the avatar in the app and in the example.
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CircleQuestionMark } from "lucide-react";

import { PANEL } from "@/components/walkthrough/walk";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Loaded on the first click: no page carries its pictures.
const Walkthrough = dynamic(() => import("@/components/walkthrough/Walkthrough").then((m) => m.Walkthrough), { ssr: false });

// Undoes the shared dialog's place and size: the whole screen on a phone.
const FRAME =
  "top-0 left-0 block max-h-none max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden bg-background p-0 ring-0 sm:max-w-none [@media(min-width:640px)_and_(min-height:560px)]:top-1/2 [@media(min-width:640px)_and_(min-height:560px)]:left-1/2 [@media(min-width:640px)_and_(min-height:560px)]:-translate-x-1/2 [@media(min-width:640px)_and_(min-height:560px)]:-translate-y-1/2";

export function HowItWorksButton({
  member = false,
  text = "never",
  onLogin,
  className,
}: {
  // Signed in: the last step says "Done" and offers no account.
  member?: boolean;
  // When the words stand beside the question mark.
  text?: "never" | "sm" | "always";
  // Opens the page's own login dialog. Without it, Log in is a link.
  onLogin?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const toLogin = useRef(false);
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="How it works"
        title={text === "always" ? undefined : "How it works"}
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap transition-colors hover:bg-muted",
          // Alone in the app's bar it is as tall as the tabs and the avatar beside it.
          text === "never" && "md:pointer-fine:h-9 md:pointer-fine:min-w-9",
          className,
        )}
      >
        <CircleQuestionMark aria-hidden className="size-5.5" />
        {text !== "never" && <span className={cn(text === "sm" && "hidden sm:inline")}>How it works</span>}
      </button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          // Only after this dialog is gone, so the two do not fight over the focus.
          if (isOpen || !toLogin.current) return;
          toLogin.current = false;
          onLogin?.();
        }}
      >
        <DialogContent aria-label="How it works" showCloseButton={false} className={cn(FRAME, PANEL)}>
          <Walkthrough
            className="size-full"
            member={member}
            onClose={close}
            onFollow={close}
            onLogin={
              onLogin &&
              (() => {
                toLogin.current = true;
                close();
              })
            }
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
