import { type Member, NewAccount, Password } from '@server-portal/contract';
import { Button, ChevronGlyph, PlusGlyph, Sheet, SheetFoot, Switch, TextField } from '@server-portal/ui';
import { Switch as Branch, createMemo, createSignal, For, Loading, Match, Show, useContext } from 'solid-js';
import { ApiContext } from '../../api.ts';
import { fieldErrors, messageOf } from '../../errors.ts';
import styles from './account.module.css';

type View = { kind: 'list' } | { kind: 'add' } | { kind: 'member'; member: Member };

/** The admin's list of the household: add someone, then set a password, stop sign-in or remove them. */
export function MembersSheet(props: { open: boolean; onOpenChange: (open: boolean) => void; me: string }) {
  const [view, setView] = createSignal<View>({ kind: 'list' });
  const list = () => setView({ kind: 'list' });
  const title = () => {
    const v = view();
    return v.kind === 'add' ? 'Add a member' : v.kind === 'member' ? v.member.name : 'Members';
  };

  return (
    <Sheet
      open={props.open}
      onOpenChange={(open) => {
        props.onOpenChange(open);
        if (!open) list();
      }}
      title={title()}
      description={view().kind === 'list' ? 'Everyone here signs in to the same board.' : undefined}
    >
      <Branch>
        <Match when={view().kind === 'list'}>
          <MemberList
            me={props.me}
            pick={(member) => setView({ kind: 'member', member })}
            add={() => setView({ kind: 'add' })}
          />
        </Match>
        <Match when={view().kind === 'add'}>
          <AddMember back={list} />
        </Match>
        <Match
          when={(() => {
            const v = view();
            return v.kind === 'member' ? v.member : undefined;
          })()}
        >
          {(member) => <MemberDetail member={member()} back={list} />}
        </Match>
      </Branch>
    </Sheet>
  );
}

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function MemberList(props: { me: string; pick: (member: Member) => void; add: () => void }) {
  const api = useContext(ApiContext);
  const members = createMemo(() => api.members.list());

  return (
    <>
      <Loading fallback={<p class={styles.note}>Loading members…</p>}>
        <ul class={styles.list}>
          <For each={members()}>
            {(m) => (
              <li>
                <Show
                  when={m.id !== props.me}
                  fallback={
                    <div class={styles.row}>
                      <span class={styles.avatar}>{initial(m.name)}</span>
                      <span class={styles.who}>
                        <strong>{m.name}</strong>
                        <span>{m.email}</span>
                      </span>
                      <span class={styles.tag}>Admin</span>
                    </div>
                  }
                >
                  <button type="button" class={[styles.row, styles.pick]} onClick={() => props.pick(m)}>
                    <span class={styles.avatar}>{initial(m.name)}</span>
                    <span class={styles.who}>
                      <strong>{m.name}</strong>
                      <span>{m.email}</span>
                    </span>
                    <Show when={!m.signInAllowed}>
                      <span class={[styles.tag, styles.stopped]}>Stopped</span>
                    </Show>
                    <ChevronGlyph class={styles.chevron} />
                  </button>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Loading>
      <SheetFoot>
        <Button onClick={() => props.add()}>
          <PlusGlyph />
          Add member
        </Button>
      </SheetFoot>
    </>
  );
}

function AddMember(props: { back: () => void }) {
  const api = useContext(ApiContext);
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
      await api.members.create(checked.value);
      props.back();
    } catch (err) {
      setProblem(messageOf(err));
    }
  }

  return (
    <form class={styles.form} onSubmit={submit} novalidate>
      <TextField label="Name" value={name()} onValue={setName} error={errors().name} autofocus />
      <TextField
        label="Email"
        type="email"
        value={email()}
        onValue={setEmail}
        error={errors().email}
        hint="They sign in with this. No email is sent."
        inputmode="email"
      />
      <TextField
        label="Password"
        type="password"
        value={password()}
        onValue={setPassword}
        error={errors().password}
        hint="At least 8 characters. Give it to them yourself."
        autocomplete="new-password"
      />
      <Show when={problem()}>
        <p class={styles.problem} role="alert">
          {problem()}
        </p>
      </Show>
      <SheetFoot>
        <Back onClick={props.back} />
        <Button type="submit">Add member</Button>
      </SheetFoot>
    </form>
  );
}

function MemberDetail(props: { member: Member; back: () => void }) {
  const api = useContext(ApiContext);
  const [allowed, setAllowed] = createSignal(() => props.member.signInAllowed);
  const [password, setPassword] = createSignal('');
  const [passwordError, setPasswordError] = createSignal('');
  const [passwordSet, setPasswordSet] = createSignal(false);
  const [confirming, setConfirming] = createSignal(false);
  const [problem, setProblem] = createSignal('');

  async function toggle(next: boolean) {
    setProblem('');
    setAllowed(next);
    try {
      await api.members.setSignIn({ id: props.member.id, allowed: next });
    } catch (err) {
      setAllowed(!next);
      setProblem(messageOf(err));
    }
  }

  async function savePassword(e: SubmitEvent) {
    e.preventDefault();
    setProblem('');
    setPasswordSet(false);
    const checked = Password.safeParse(password());
    setPasswordError(checked.success ? '' : (checked.error.issues[0]?.message ?? ''));
    if (!checked.success) return;
    try {
      await api.members.setPassword({ id: props.member.id, password: checked.data });
      setPassword('');
      setPasswordSet(true);
    } catch (err) {
      setProblem(messageOf(err));
    }
  }

  async function remove() {
    setProblem('');
    try {
      await api.members.remove({ id: props.member.id });
      props.back();
    } catch (err) {
      setProblem(messageOf(err));
    }
  }

  return (
    <>
      <p class={styles.note}>{props.member.email}</p>
      <Switch checked={allowed()} onChange={toggle}>
        Can sign in
      </Switch>
      <form class={styles.inline} onSubmit={savePassword} novalidate>
        <TextField
          label="New password"
          type="password"
          value={password()}
          onValue={(v) => {
            setPassword(v);
            setPasswordSet(false);
          }}
          error={passwordError()}
          hint={passwordSet() ? 'Password set. Tell them the new one.' : 'At least 8 characters.'}
          autocomplete="new-password"
        />
        <Button type="submit" variant="pill">
          Set
        </Button>
      </form>
      <Show when={problem()}>
        <p class={styles.problem} role="alert">
          {problem()}
        </p>
      </Show>
      <Show
        when={confirming()}
        fallback={
          <SheetFoot>
            <Back onClick={props.back} />
            <Button variant="danger" onClick={() => setConfirming(true)}>
              Remove member
            </Button>
          </SheetFoot>
        }
      >
        <div class={styles.confirm} role="alert">
          <p>{props.member.name} is signed out and cannot sign in again. This cannot be undone.</p>
          <SheetFoot>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              Keep
            </Button>
            <Button variant="danger" class={styles.remove} onClick={remove}>
              Remove {props.member.name}
            </Button>
          </SheetFoot>
        </div>
      </Show>
    </>
  );
}

function Back(props: { onClick: () => void }) {
  return (
    <Button variant="quiet" class={styles.back} onClick={() => props.onClick()}>
      <ChevronGlyph back />
      Back
    </Button>
  );
}
