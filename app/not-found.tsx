import Link from "next/link";
export default function NotFound() {
  return <main className="access-page"><h1>Page not found</h1><p>This page isn’t available in EM².</p><Link href="/">Back to EM² home</Link></main>;
}
