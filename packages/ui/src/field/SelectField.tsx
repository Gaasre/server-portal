import { For } from 'solid-js';
import styles from './field.module.css';

export type SelectOption<T extends string> = { value: T; label: string };

/** A label over a soft box that opens the device's own list, so a phone shows its native picker. */
export function SelectField<T extends string>(props: {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <label class={styles.field}>
      <span class={styles.label}>{props.label}</span>
      <span class={styles.select}>
        <select
          class={styles.input}
          value={props.value}
          onChange={(e) => props.onChange(e.currentTarget.value as T)}
        >
          <For each={props.options}>{(o) => <option value={o.value}>{o.label}</option>}</For>
        </select>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m7 10 5 5 5-5" />
        </svg>
      </span>
    </label>
  );
}
