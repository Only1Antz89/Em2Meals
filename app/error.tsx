"use client";
import Link from "next/link";
export default function ErrorPage({reset}:{reset:()=>void}) {
  return <main className="access-page"><h1>Something went wrong</h1><p>Try again, or go back to EM² home.</p><button type="button" onClick={reset}>Try again</button> <Link href="/">EM² home</Link></main>;
}
