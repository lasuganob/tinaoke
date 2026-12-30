import { createSupabaseServerClient } from "@/lib/supabase/server";
import { playbackView } from "./contracts";
import { PlaybackControls } from "./controls";

export async function PlaybackPanel({ room, manage = false }: {
  room: string;
  manage?: boolean;
}) {
  const client = await createSupabaseServerClient();
  const { data } = await client.rpc("playback_control", {
    p_room: room, p_action: "READ", p_input: {},
  });
  const view = playbackView.safeParse(data).data;
  if (!view) {
    return <p role="status" className="p-3 text-center text-sm">Playback controls unavailable.</p>;
  }
  if (!manage && !view.canStop) return null;
  return <PlaybackControls room={room} view={view} manage={manage && view.owner} />;
}
