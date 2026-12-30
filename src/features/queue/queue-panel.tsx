import { readQueue } from "./actions";
import { QueueList } from "./controls";

export async function QueuePanel({ code, mine }: { code: string; mine?: boolean }) {
  const data = await readQueue(code);
  return <QueueList data={data} code={code} mine={mine} />;
}
