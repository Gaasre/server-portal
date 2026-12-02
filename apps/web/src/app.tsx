import { createMemo, Errored, Loading, Match, refresh, Switch, useContext } from 'solid-js';
import { ApiContext } from './api.ts';
import { AccountMenu } from './features/account/AccountMenu.tsx';
import { BoardPage } from './features/board/BoardPage.tsx';
import { SetupPage } from './features/setup/SetupPage.tsx';
import { SignInPage } from './features/sign-in/SignInPage.tsx';
import { Unreachable } from './layouts/Unreachable.tsx';
import { loadSession, SessionContext } from './session.ts';

/** Three screens, picked by where the visitor stands: setup, sign-in or the board. */
export function App() {
  const api = useContext(ApiContext);
  const state = createMemo(() => loadSession(api));
  const reload = () => refresh(state);
  const account = () => {
    const s = state();
    return s.kind === 'in' ? s.account : undefined;
  };

  return (
    <SessionContext value={{ state, reload }}>
      <Errored
        fallback={(err, reset) => {
          console.error(err());
          return <Unreachable retry={reset} />;
        }}
      >
        <Loading>
          <Switch>
            <Match when={state().kind === 'setup'}>
              <SetupPage />
            </Match>
            <Match when={state().kind === 'out'}>
              <SignInPage />
            </Match>
            <Match when={account()}>
              {(me) => <BoardPage account={me()} menu={<AccountMenu account={me()} />} />}
            </Match>
          </Switch>
        </Loading>
      </Errored>
    </SessionContext>
  );
}
