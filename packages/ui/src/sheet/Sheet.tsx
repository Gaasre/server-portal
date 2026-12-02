import type { JSX } from '@solidjs/web';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { createEffect, Show } from 'solid-js';
import { CloseGlyph } from '../glyphs/glyphs.tsx';
import { followKeyboard } from './keyboard.ts';
import styles from './sheet.module.css';

export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: JSX.Element;
  description?: JSX.Element;
  /** Shown before the title, such as the app's icon. */
  lead?: JSX.Element;
  children: JSX.Element;
};

/**
 * A dialog of glass that rises over the board, and slides up from the bottom on a phone.
 * Its fields follow it in one by one.
 */
export function Sheet(props: SheetProps) {
  createEffect(
    () => props.open,
    (open) => (open ? followKeyboard() : undefined),
  );

  return (
    <Dialog open={props.open} onOpenChange={(open) => props.onOpenChange(open)} presentation="auto">
      <DialogBackdrop class={styles.backdrop} />
      <DialogContent class={styles.sheet}>
        <header class={styles.head}>
          {props.lead}
          <DialogTitle class={styles.title}>{props.title}</DialogTitle>
          <DialogClose class={styles.close} aria-label="Close">
            <CloseGlyph />
          </DialogClose>
        </header>
        <Show when={props.description}>
          <DialogDescription class={styles.description}>{props.description}</DialogDescription>
        </Show>
        <div class={styles.body}>{props.children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** The row of buttons at the foot of a sheet. */
export function SheetFoot(props: { children: JSX.Element }) {
  return <footer class={styles.foot}>{props.children}</footer>;
}
