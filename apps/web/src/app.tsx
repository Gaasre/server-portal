import { Logo } from '@server-portal/ui';
import styles from './app.module.css';

export function App() {
  return (
    <div class={styles.app}>
      <header class={styles.top}>
        <h1 class={styles.brand} data-logo-hover>
          <Logo class={styles.mark} play />
          Server Portal
        </h1>
      </header>
    </div>
  );
}
