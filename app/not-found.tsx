import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-6 text-center"><div><div className="flex justify-center"><Logo /></div><h1 className="mt-8 text-3xl font-semibold">This bay is empty</h1><p className="mx-auto mt-2 max-w-sm text-soft">The page does not exist, or the listing is no longer shared.</p><div className="mt-6 flex justify-center gap-3"><Button asChild><Link href="/explore">Explore parking</Link></Button><Button asChild variant="outline"><Link href="/">Home</Link></Button></div></div></main>
  );
}
