import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { capability, requestSchema, snapshot } from "@/features/display/protocol";
import { requireSupabasePublicEnv } from "@/lib/env/supabase";

const claim = z.object({ credential: capability, displayId: z.uuid(), pending: z.boolean() });
const reply = z.union([snapshot, z.object({ pending: z.literal(true) }), z.object({ ok: z.literal(true) })]);

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin !== req.nextUrl.origin || req.nextUrl.protocol !== "https:" ||
      !req.headers.get("content-type")?.startsWith("application/json")) {
    return respond({}, 403);
  }
  const body = requestSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return respond({}, 400);
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return respond({}, 503);
  const { code, instance, ...operation } = body.data;
  const name = "__Host-tv-" + code + "-" + instance;
  const secret = operation.action === "CLAIM" ? operation.token : req.cookies.get(name)?.value;
  if (!capability.safeParse(secret).success) return respond({}, 403);

  try {
    // This client never shares user cookies or authorization headers.
    const db = createClient(requireSupabasePublicEnv().url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await db.rpc("tv_display", {
      p_code: code, p_action: operation.action, p_secret: secret,
      p_input: operation.action === "CLAIM" ? {} : operation,
    });
    if (error || !data) return respond({}, 503);
    if (data.error) {
      if (data.error !== "Access denied") return respond({}, 409);
      const response = respond({}, 403);
      response.cookies.set(name, "", { secure: true, httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
      return response;
    }
    if (operation.action === "CLAIM") {
      const { credential, ...safe } = claim.parse(data);
      const response = respond(safe);
      response.cookies.set(name, credential, { secure: true, httpOnly: true, sameSite: "strict", path: "/" });
      return response;
    }
    return respond(reply.parse(data));
  } catch {
    return respond({}, 503);
  }
}
