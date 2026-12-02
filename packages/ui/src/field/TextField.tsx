import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Show } from 'solid-js';
import styles from './field.module.css';

export type TextFieldProps = {
  label: string;
  /** A quiet word after the label, such as "optional". */
  aside?: string;
  value: string;
  onValue: (value: string) => void;
  /** A message from the server about this field. */
  error?: string;
  hint?: string;
  type?: 'text' | 'email' | 'password' | 'url';
  name?: string;
  placeholder?: string;
  autocomplete?: string;
  inputmode?: 'text' | 'email' | 'url';
  required?: boolean;
  autofocus?: boolean;
};

/** A label, a soft text box and room for a hint or an error. */
export function TextField(props: TextFieldProps) {
  return (
    <Field class={styles.field} name={props.name} invalid={props.error ? true : undefined}>
      <FieldLabel class={styles.label}>
        {props.label}
        <Show when={props.aside}>
          <span class={styles.aside}>{props.aside}</span>
        </Show>
      </FieldLabel>
      <Input
        class={styles.input}
        type={props.type ?? 'text'}
        value={props.value}
        onValueChange={(v) => props.onValue(v)}
        placeholder={props.placeholder}
        autocomplete={props.autocomplete ?? 'off'}
        inputmode={props.inputmode}
        autocapitalize={props.type === 'url' || props.type === 'email' ? 'off' : undefined}
        spellcheck={props.type === 'url' || props.type === 'email' ? false : undefined}
        required={props.required}
        autofocus={props.autofocus}
      />
      <Show when={props.hint && !props.error}>
        <FieldDescription class={styles.hint}>{props.hint}</FieldDescription>
      </Show>
      <FieldError class={styles.error} match={!!props.error}>
        {props.error}
      </FieldError>
    </Field>
  );
}
