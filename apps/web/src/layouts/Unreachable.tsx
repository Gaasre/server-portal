import { Button } from '@server-portal/ui';
import { welcomeStyles as styles, Welcome } from './Welcome.tsx';

/** Shown when the server does not answer at all, so the page never sits blank. */
export function Unreachable(props: { retry: () => void }) {
  return (
    <Welcome
      title="The portal is not answering"
      lead="Check that the server is running and this device is online."
    >
      <div class={styles.form}>
        <Button class={styles.submit} onClick={() => props.retry()}>
          Try again
        </Button>
      </div>
    </Welcome>
  );
}
