import type { JSX } from '@solidjs/web';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { For } from 'solid-js';
import styles from './segmented.module.css';

export type SegmentedOption<T extends string> = { value: T; label: string; content?: JSX.Element };

/** A few choices in one soft track, with a lifted thumb that slides to the chosen one. */
export function Segmented<T extends string>(props: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  label: string;
  iconOnly?: boolean;
}) {
  return (
    <SegmentedControl
      class={[styles.track, { [styles.icons]: props.iconOnly }]}
      aria-label={props.label}
      value={props.value}
      onValueChange={(v) => v && props.onChange(v as T)}
    >
      <SegmentedControlIndicator class={styles.thumb} />
      <For each={props.options}>
        {(o) => (
          <SegmentedControlItem
            class={styles.item}
            value={o.value}
            aria-label={props.iconOnly ? o.label : undefined}
            title={props.iconOnly ? o.label : undefined}
          >
            {o.content ?? o.label}
          </SegmentedControlItem>
        )}
      </For>
    </SegmentedControl>
  );
}
