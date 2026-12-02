import type { Account } from '@server-portal/contract';
import { Logo } from '@server-portal/ui';
import type { JSX } from '@solidjs/web';
import styles from './board.module.css';

/** The signed-in page: the name on the left and the account button on the right, with no bar behind them. */
export function BoardPage(props: { account: Account; menu: JSX.Element }) {
  return (
    <div class={styles.page}>
      <header class={styles.top}>
        <h1 class={styles.brand} data-logo-hover>
          <Logo class={styles.mark} play />
          Server Portal
        </h1>
        <div class={styles.actions}>{props.menu}</div>
      </header>
      <main class={styles.board} />
    </div>
  );
}
