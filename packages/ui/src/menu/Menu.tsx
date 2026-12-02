import type { JSX } from '@solidjs/web';
import {
  MenuContent as BaseContent,
  MenuGroupLabel as BaseGroupLabel,
  MenuItemIndicator as BaseIndicator,
  MenuItem as BaseItem,
  MenuRadioItem as BaseRadioItem,
  MenuSeparator as BaseSeparator,
  MenuTrigger as BaseTrigger,
  Menu,
  MenuRadioGroup,
} from '@ui-sdk/solid/menu';
import type { ComponentProps } from 'solid-js';
import { omit } from 'solid-js';
import type { ButtonVariant } from '../button/Button.tsx';
import buttonStyles from '../button/button.module.css';
import { CheckGlyph } from '../glyphs/glyphs.tsx';
import styles from './menu.module.css';

export { Menu, MenuRadioGroup };

/** The button that opens a menu, drawn like any other button. Round by default. */
export function MenuTrigger(props: ComponentProps<typeof BaseTrigger> & { variant?: ButtonVariant }) {
  const rest = omit(props, 'variant', 'class');
  return (
    <BaseTrigger
      {...rest}
      class={[buttonStyles.button, buttonStyles[props.variant ?? 'round'], props.class as string]}
    />
  );
}

/** Who or what the menu is about, at its top. Not an item, so focus passes over it. */
export function MenuHeading(props: { title: JSX.Element; detail?: JSX.Element }) {
  return (
    <div class={styles.heading}>
      <strong>{props.title}</strong>
      <span>{props.detail}</span>
    </div>
  );
}

export function MenuContent(props: ComponentProps<typeof BaseContent>) {
  const rest = omit(props, 'class');
  return <BaseContent sideOffset={8} align="end" {...rest} class={[styles.content, props.class as string]} />;
}

export function MenuItem(props: ComponentProps<typeof BaseItem>) {
  const rest = omit(props, 'class');
  return <BaseItem {...rest} class={[styles.item, props.class as string]} />;
}

export function MenuRadioItem(props: ComponentProps<typeof BaseRadioItem> & { children: JSX.Element }) {
  const rest = omit(props, 'class', 'children');
  return (
    <BaseRadioItem {...rest} class={[styles.item, props.class as string]}>
      {props.children}
      <BaseIndicator class={styles.indicator}>
        <CheckGlyph />
      </BaseIndicator>
    </BaseRadioItem>
  );
}

export function MenuGroupLabel(props: { children: JSX.Element }) {
  return <BaseGroupLabel class={styles.label}>{props.children}</BaseGroupLabel>;
}

export function MenuSeparator() {
  return <BaseSeparator class={styles.separator} />;
}
