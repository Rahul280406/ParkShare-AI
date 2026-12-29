"use client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="grid min-h-[70dvh] place-items-center p-6 text-center"><div><h1 className="text-2xl font-semibold">This page could not load</h1><p className="mt-2 max-w-sm text-soft">Nothing you entered was changed. Try again, and contact support if it keeps happening.</p><Button className="mt-5" onClick={reset}>Try again</Button></div></main>
  );
}
