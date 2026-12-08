import Link from "next/link";
import Image from "next/image";
import { storefrontOrigin } from "@/lib/storefront-origin";
import styles from "./platform-home.module.css";

export default function Home() {
  return <main className={styles.home}>
    <div className={styles.copy}>
      <div className={styles.brand}>Em<sup>2</sup></div>
      <h1>EM² Catering Platform</h1>
      <p>Manage enquiries, events, menus and recipes in one private workspace.</p>
      <Link className={styles.button} href="/sign-in">Sign in to EM²</Link>
      <p className={styles.storefront}>
        Looking for catering? <Link href={storefrontOrigin}>Visit Fork Goodness Baked</Link>
      </p>
    </div>
    <div className={styles.image} aria-hidden="true">
      <Image src="/images/em2-catering-operations.webp" alt="" fill sizes="(max-width: 750px) 100vw, 48vw" />
    </div>
  </main>;
}
