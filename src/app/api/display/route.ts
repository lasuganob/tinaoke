import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { capability, requestSchema, snapshot } from "@/features/display/protocol";
import { requireSupabasePublicEnv } from "@/lib/env/supabase";

const reply = z.union([snapshot, z.object({ ok: z.literal(true) })]);
const cookie = { secure: true, httpOnly: true, sameSite: "strict", path: "/" } as const;
const expired = { ...cookie, maxAge: 0 };

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Keep database messages, credentials and request details out of client responses.
function unavailable(action: string, code = "", status = 0) {
  const reason = code === "PGRST202" ? "RPC_UNAVAILABLE"
    : code === "42501" || status === 401 || status === 403 ? "SERVER_AUTH"
    : code === "CONFIG" ? "SERVER_CONFIG"
    : "DISPLAY_UNAVAILABLE";
  console.warn("[display]", action, reason, /^[A-Z0-9_]{1,16}$/.test(code) ? code : status);
  return respond({ reason }, 503);
}

function deviceHint(ua: string) {
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const device = /Android/i.test(ua) ? "Android" : /Tizen/i.test(ua) ? "Tizen"
    : /webOS/i.test(ua) ? "webOS" : /Windows/.test(ua) ? "Windows"
    : /iPhone|iPad/.test(ua) ? "iOS" : /Macintosh/.test(ua) ? "macOS" : null;
  return device ? browser + " on " + device : browser;
}

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin || req.nextUrl.protocol !== "https:" ||
      !req.headers.get("content-type")?.startsWith("application/json")) {
    return respond({}, 403);
  }
  const body = requestSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return respond({}, 400);
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return unavailable(body.data.action, "CONFIG");
  const { code, instance, ...operation } = body.data;
  const name = "__Host-tv-" + code + "-" + instance;
  const pending = "__Host-tv-request-" + code;
  const credential = capability.safeParse(req.cookies.get(name)?.value).data;
  const proof = capability.safeParse(req.cookies.get(pending)?.value).data;

  try {
    const db = createClient(requireSupabasePublicEnv().url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    if (operation.action === "REQUEST" || operation.action === "STATUS") {
      // A saved lease still has to pass POLL before receiving any room details.
      if (credential) return respond({ status: "resume" });
      if (!proof) {
        if (operation.action === "STATUS") return respond({ status: "expired" });
        const response = respond({ status: "prepared" });
        response.cookies.set(pending, randomBytes(32).toString("hex"), cookie);
        return response;
      }
      const { data, error, status } = await db.rpc("tv_request", {
        p_code: code, p_secret: proof, p_action: operation.action,
        p_label: deviceHint(req.headers.get("user-agent") ?? ""),
      });
      if (error || !data) return unavailable(operation.action, error?.code, status);
      const response = respond({ status: data.status, created: data.created });
      if (data.status === "approved") {
        response.cookies.set(name, capability.parse(data.credential), cookie);
      }
      if (data.status !== "pending") response.cookies.set(pending, "", expired);
      return response;
    }

    if (!credential) return respond({}, 403);
    const { data, error, status } = await db.rpc("tv_display", {
      p_code: code, p_action: operation.action, p_secret: credential, p_input: operation,
    });
    if (error || !data) return unavailable(operation.action, error?.code, status);
    if (data.error) {
      if (data.error !== "Access denied") return respond({}, 409);
      const response = respond({}, 403);
      response.cookies.set(name, "", expired);
      return response;
    }
    return respond(reply.parse(data));
  } catch {
    return unavailable(operation.action);
  }
}
