"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Tv } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { codeSchema } from "./protocol";

export function TvDisplayDialog() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);

  return (
    <Dialog.Root onOpenChange={() => setInvalid(false)}>
      <Dialog.Trigger className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 text-sm font-medium hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-primary">
        <Tv aria-hidden="true" className="size-4" />
        TV Display
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Popup
          initialFocus={input}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl border border-border bg-surface-elevated p-6 text-foreground"
        >
          <Dialog.Title className="font-display text-xl font-semibold">TV Display</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">
            Enter the six-character room code. The host must approve each new TV.
          </Dialog.Description>
          <form
            className="mt-5"
            onSubmit={(event) => {
              event.preventDefault();
              const code = codeSchema.safeParse(input.current?.value.trim().toUpperCase());
              if (!code.success) {
                setInvalid(true);
                input.current?.focus();
                return;
              }
              router.push(`/room/${code.data}/display`);
            }}
          >
            <label htmlFor="tv-code" className="text-sm font-medium">Room code</label>
            <input
              ref={input}
              id="tv-code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              aria-invalid={invalid}
              aria-describedby={invalid ? "tv-error" : undefined}
              onChange={() => setInvalid(false)}
              className="mt-2 w-full rounded-lg border border-border bg-background p-3 text-center font-mono text-xl tracking-widest uppercase focus:ring-2 focus:ring-primary"
            />
            {invalid && (
              <p id="tv-error" role="alert" className="mt-2 text-sm text-destructive">
                Check the six characters. Codes exclude I, O, 0 and 1.
              </p>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
              <Button type="submit" className="min-h-11">Connect to room</Button>
              <Dialog.Close render={<Button type="button" variant="outline" className="min-h-11" />}>
                Cancel
              </Dialog.Close>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
