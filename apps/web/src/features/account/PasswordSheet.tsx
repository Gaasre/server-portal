import { Password } from '@server-portal/contract';
import { Button, Sheet, SheetFoot, TextField } from '@server-portal/ui';
import { createSignal, Show, useContext } from 'solid-js';
import { z } from 'zod';
import { ApiContext } from '../../api.ts';
import { fieldErrors, messageOf } from '../../errors.ts';
import styles from './account.module.css';

const Change = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: Password,
});

/** Everyone changes their own password here, with the current one. */
export function PasswordSheet(props: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange} title="Change password">
      <PasswordForm close={() => props.onOpenChange(false)} />
    </Sheet>
  );
}

function PasswordForm(props: { close: () => void }) {
  const api = useContext(ApiContext);
  const [current, setCurrent] = createSignal('');
  const [next, setNext] = createSignal('');
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [problem, setProblem] = createSignal('');
  const [done, setDone] = createSignal(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setProblem('');
    const checked = fieldErrors(Change, { currentPassword: current(), newPassword: next() });
    setErrors(checked.errors);
    if (!checked.ok) return;
    try {
      await api.me.changePassword(checked.value);
      setDone(true);
    } catch (err) {
      setProblem(messageOf(err));
    }
  }

  return (
    <Show
      when={!done()}
      fallback={
        <>
          <p class={styles.note}>Your password is changed. Use the new one next time you sign in.</p>
          <SheetFoot>
            <Button onClick={() => props.close()}>Done</Button>
          </SheetFoot>
        </>
      }
    >
      <form class={styles.form} onSubmit={submit} novalidate>
        <TextField
          label="Current password"
          type="password"
          value={current()}
          onValue={setCurrent}
          error={errors().currentPassword}
          autocomplete="current-password"
        />
        <TextField
          label="New password"
          type="password"
          value={next()}
          onValue={setNext}
          error={errors().newPassword}
          hint="At least 8 characters."
          autocomplete="new-password"
        />
        <Show when={problem()}>
          <p class={styles.problem} role="alert">
            {problem()}
          </p>
        </Show>
        <SheetFoot>
          <Button variant="quiet" onClick={() => props.close()}>
            Cancel
          </Button>
          <Button type="submit">Change password</Button>
        </SheetFoot>
      </form>
    </Show>
  );
}
