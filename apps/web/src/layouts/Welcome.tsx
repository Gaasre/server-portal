import { Logo } from '@server-portal/ui';
import type { JSX } from '@solidjs/web';
import styles from './welcome.module.css';

/** The calm card that setup and sign-in share: the mark, a title, a line, and a form. */
export function Welcome(props: { title: string; lead: string; children: JSX.Element }) {
  return (
    <main class={styles.page}>
      <section class={styles.card} aria-labelledby="welcome-title">
        <span class={styles.mark} data-logo-hover>
          <Logo play />
        </span>
        <h1 id="welcome-title" class={styles.title}>
          {props.title}
        </h1>
        <p class={styles.lead}>{props.lead}</p>
        {props.children}
      </section>
    </main>
  );
}

export const welcomeStyles = styles;
