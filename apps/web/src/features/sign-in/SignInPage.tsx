import { Button, TextField } from '@server-portal/ui';
import { createSignal, Show, useContext } from 'solid-js';
import { signIn } from '../../auth.ts';
import { welcomeStyles as styles, Welcome } from '../../layouts/Welcome.tsx';
import { SessionContext } from '../../session.ts';

export function SignInPage() {
  const session = useContext(SessionContext);
  const [email, setEmail] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [problem, setProblem] = createSignal('');

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!email().trim() || !password()) {
      setProblem('Enter your email and password.');
      return;
    }
    const failed = await signIn(email(), password());
    if (failed) setProblem(failed);
    else session.reload();
  }

  return (
    <Welcome title="Sign in" lead="Server Portal keeps every app in the house one tap away.">
      <form class={styles.form} onSubmit={submit} novalidate>
        <TextField
          label="Email"
          type="email"
          value={email()}
          onValue={setEmail}
          autocomplete="username"
          inputmode="email"
        />
        <TextField
          label="Password"
          type="password"
          value={password()}
          onValue={setPassword}
          autocomplete="current-password"
        />
        <Show when={problem()}>
          <p class={styles.problem} role="alert">
            {problem()}
          </p>
        </Show>
        <Button type="submit" class={styles.submit}>
          Sign in
        </Button>
      </form>
    </Welcome>
  );
}
