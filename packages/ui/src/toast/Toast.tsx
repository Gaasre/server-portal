import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import styles from './toast.module.css';

export type ToastProps = {
  message: JSX.Element;
  detail?: JSX.Element;
  /** A button such as Undo. A line under the message runs out as its time does. */
  action?: { label: string; onClick: () => void };
  /** How long the message stays, in milliseconds, so the line runs out with it. */
  duration: number;
};

/** A short message in glass at the foot of the page. */
export function Toast(props: ToastProps) {
  return (
    <div
      class={[styles.toast, { [styles.timed]: !!props.action }]}
      role="status"
      style={{ '--toast-ms': `${props.duration}ms` }}
    >
      <div class={styles.message}>
        <strong>{props.message}</strong>
        <Show when={props.detail}>
          <span>{props.detail}</span>
        </Show>
      </div>
      <Show when={props.action}>
        {(action) => (
          <button type="button" class={styles.action} onClick={() => action().onClick()}>
            {action().label}
          </button>
        )}
      </Show>
    </div>
  );
}
