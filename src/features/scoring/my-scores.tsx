import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const scores = z.array(z.object({
  id: z.uuid(), title: z.string(), score: z.number().int().min(70).max(100),
}));

export async function MyScores({ room }: { room: string }) {
  const db = await createSupabaseServerClient();
  const { data } = await db.rpc("my_room_scores", { p_room: room });
  const items = scores.safeParse(data).data;
  return <section className="space-y-3 border-t border-border pt-5">
    <h2 className="font-display text-xl font-semibold">My entertainment scores</h2>
    <p className="text-sm text-muted-foreground">Random scores for fun. No microphone or vocal analysis.</p>
    {!items ? <p role="alert">Could not load your scores. Refresh to try again.</p>
      : !items.length ? <p>No scored songs yet.</p>
      : <ol aria-live="polite" className="space-y-2">
        {items.map(item => <li key={item.id} className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">
          <span className="wrap-anywhere">{item.title}</span>
          <strong className="font-display text-3xl tabular-nums text-foreground">{item.score}</strong>
        </li>)}
      </ol>}
  </section>;
}
