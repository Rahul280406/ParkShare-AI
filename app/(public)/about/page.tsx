import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <article className="wrap-page max-w-[860px] py-14 lg:py-20">
      <h1 className="text-4xl font-semibold sm:text-5xl">Parking is a sharing problem</h1>
      <p className="mt-5 text-lg text-soft">In a busy city, private bays sit empty for hours while drivers circle the same streets. ParkShare AI connects the two: people with an unused space and people who need one for a few hours.</p>
      <div className="mt-10 space-y-9 text-[17px] leading-relaxed">
        <section><h2 className="text-2xl font-semibold">Who it is for</h2><p className="mt-3">Home owners, apartment communities, offices and commercial properties can offer bays when they do not need them. Drivers can plan a regular commute, a single meeting or a weekend trip.</p></section>
        <section><h2 className="text-2xl font-semibold">What makes it intelligent</h2><p className="mt-3">Most parking apps sort by distance. ParkShare first removes every space that cannot cover your complete time. It then weighs distance, price, time fit and quality, and tells you why each space was suggested.</p></section>
        <section><h2 className="text-2xl font-semibold">What it does not do yet</h2><p className="mt-3">There is no trained machine-learning model in this version. Availability prediction, price suggestions and city-wide allocation are planned research extensions, described in the project report. Payments are simulated.</p></section>
        <section><h2 className="text-2xl font-semibold">The project</h2><p className="mt-3">ParkShare AI is a fifth-semester Computer Science Engineering project that starts in Bengaluru. Cities are data rather than code, so it can grow to other Indian cities.</p></section>
      </div>
      <div className="mt-10 flex flex-wrap gap-3"><Button asChild><Link href="/explore">Explore parking</Link></Button><Button asChild variant="outline"><Link href="/how-it-works">How it works</Link></Button></div>
    </article>
  );
}
