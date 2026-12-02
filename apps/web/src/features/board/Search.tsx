import { SearchGlyph } from '@server-portal/ui';
import type { Which } from '../../widgets/registry.ts';
import styles from './search.module.css';

export type SearchProps = {
  query: string;
  /** On a phone the dock rises to the top while it is used, clear of the keyboard. */
  up: boolean;
  editing: boolean;
  onQuery: (query: string) => void;
  /** Enter: the home link of the first match, or with Shift its internet link. */
  onOpen: (want: Which) => void;
  onFocusChange: (focused: boolean) => void;
  inputRef: (el: HTMLInputElement) => void;
};

/** The search pill in the header, or a dock under the thumb on a phone. In edit mode it gives way to a hint. */
export function Search(props: SearchProps) {
  return (
    <search
      class={styles.search}
      data-up={props.up ? '' : undefined}
      data-editing={props.editing ? '' : undefined}
    >
      <label class={styles.field}>
        <SearchGlyph />
        <span class="sr-only">Search apps</span>
        <input
          ref={props.inputRef}
          type="search"
          value={props.query}
          placeholder="Search apps"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          enterkeyhint="go"
          aria-describedby="search-help"
          tabindex={props.editing ? -1 : undefined}
          onInput={(e) => props.onQuery(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            props.onOpen(e.shiftKey ? 'internet' : 'home');
          }}
          onFocus={() => props.onFocusChange(true)}
          onBlur={() => props.onFocusChange(false)}
        />
      </label>
      <span id="search-help" class="sr-only">
        Enter opens the home link of the first match, and Shift with Enter opens its internet link.
      </span>
      <p class={styles.hint} aria-hidden={props.editing ? undefined : 'true'}>
        Drag to move, pull a corner to resize, tap to change.
      </p>
    </search>
  );
}
