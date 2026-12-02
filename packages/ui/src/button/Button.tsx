import { Button as Base } from '@ui-sdk/solid/button';
import type { ComponentProps } from 'solid-js';
import { omit } from 'solid-js';
import styles from './button.module.css';

export type ButtonVariant = 'solid' | 'quiet' | 'danger' | 'pill' | 'round';

export type ButtonProps = ComponentProps<typeof Base> & { variant?: ButtonVariant };

/**
 * One button for the whole app. `solid` is the main action, `quiet` and `danger` sit beside it,
 * `pill` is a glass control on the page, `round` an icon-only one.
 */
export function Button(props: ButtonProps) {
  const rest = omit(props, 'variant', 'class');
  return <Base {...rest} class={[styles.button, styles[props.variant ?? 'solid'], props.class as string]} />;
}
