import Link from "next/link";
import { Wordmark } from "@/components/brand/BrandMark";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between">
        <Wordmark />
        <Link href="/brand" className="text-sm text-ink-300 hover:text-teal-300">
          Brand
        </Link>
      </header>
      <section className="mt-16">
        <h1 className="text-4xl font-semibold tracking-tight">Turn postmortems into rules every change must pass.</h1>
      </section>
    </main>
  );
}
