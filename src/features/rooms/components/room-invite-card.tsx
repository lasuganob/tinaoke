"use client";

import { Check, Copy, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export interface RoomInviteCardProps {
  code: string;
  joinUrl: string;
}

/**
 * Displays the public room code and join QR code (D04).
 * Encodes ONLY the public /join?code=... URL — never a display credential.
 */
export function RoomInviteCard({ code, joinUrl }: RoomInviteCardProps) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  async function copyText(text: string, kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => {
        setCopied((current) => (current === kind ? null : current));
      }, 2000);
    } catch {
      setCopied(null);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2">
        <QrCode aria-hidden="true" className="size-5 text-primary" />
        <h2 className="font-display text-lg font-semibold text-foreground">
          Invite singers
        </h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Singers can scan this QR code or enter the room code once singer join
        is enabled in Phase 7. This link grants join entry only, never display
        authority.
      </p>

      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-xl bg-white p-3">
          <QRCodeSVG
            value={joinUrl}
            size={148}
            level="M"
            title={`Join room ${code}`}
          />
        </div>

        <div className="w-full min-w-0 space-y-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Room code
            </p>
            <p className="mt-1 font-display text-3xl font-semibold tracking-[0.2em] text-foreground">
              {code}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => copyText(code, "code")}
              className="min-h-11 px-4"
            >
              {copied === "code" ? (
                <Check aria-hidden="true" className="size-4 text-success" />
              ) : (
                <Copy aria-hidden="true" className="size-4" />
              )}
              {copied === "code" ? "Code copied" : "Copy code"}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => copyText(joinUrl, "link")}
              className="min-h-11 px-4"
            >
              {copied === "link" ? (
                <Check aria-hidden="true" className="size-4 text-success" />
              ) : (
                <Copy aria-hidden="true" className="size-4" />
              )}
              {copied === "link" ? "Link copied" : "Copy join link"}
            </Button>
          </div>

          <p className="wrap-anywhere rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">
            {joinUrl}
          </p>
        </div>
      </div>
    </section>
  );
}
