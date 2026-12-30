import { Suspense } from "react";
import { TvScreen } from "@/features/display/screen";
import { codeSchema } from "@/features/display/protocol";

export const metadata = {
  title: "Tinaoke TV",
  robots: { index: false, follow: false },
  referrer: "strict-origin-when-cross-origin" as const,
};

type Props = { params: Promise<{ code: string }> };

async function Display({ params }: Props) {
  const result = codeSchema.safeParse((await params).code.toUpperCase());
  return result.success ? <TvScreen key={result.data} code={result.data} /> : <p>Invalid TV link.</p>;
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-10">Opening TV display…</p>}><Display {...props} /></Suspense>;
}
