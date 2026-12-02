import { NewAccount } from '@server-portal/contract';
import { Button, TextField } from '@server-portal/ui';
import { createSignal, Show, useContext } from 'solid-js';
import { ApiContext } from '../../api.ts';
import { signIn } from '../../auth.ts';
import { fieldErrors, messageOf } from '../../errors.ts';
import { welcomeStyles as styles, Welcome } from '../../layouts/Welcome.tsx';
import { SessionContext } from '../../session.ts';

/** The first screen of a fresh install: it creates the one admin, then signs them in. */
export function SetupPage() {
  const api = useContext(ApiContext);
  const session = useContext(SessionContext);
  const [name, setName] = createSignal('');
  const [email, setEmail] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [problem, setProblem] = createSignal('');

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setProblem('');
    const checked = fieldErrors(NewAccount, { name: name(), email: email(), password: password() });
    setErrors(checked.errors);
    if (!checked.ok) return;
    try {
      await api.setup.createAdmin(checked.value);
      const failed = await signIn(checked.value.email, checked.value.password);
      if (failed) setProblem(failed);
      session.reload();
    } catch (err) {
      setProblem(messageOf(err));
    }
  }

  return (
    <Welcome
      title="Set up your portal"
      lead="Create the admin account. You add the rest of the household after."
    >
      <form class={styles.form} onSubmit={submit} novalidate>
        <TextField
          label="Your name"
          value={name()}
          onValue={setName}
          error={errors().name}
          autocomplete="name"
        />
        <TextField
          label="Email"
          type="email"
          value={email()}
          onValue={setEmail}
          error={errors().email}
          autocomplete="email"
          inputmode="email"
        />
        <TextField
          label="Password"
          type="password"
          value={password()}
          onValue={setPassword}
          error={errors().password}
          hint="At least 8 characters."
          autocomplete="new-password"
        />
        <Show when={problem()}>
          <p class={styles.problem} role="alert">
            {problem()}
          </p>
        </Show>
        <Button type="submit" class={styles.submit}>
          Create admin
        </Button>
      </form>
    </Welcome>
  );
}
