import type { Account } from '@server-portal/contract';
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuHeading,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@server-portal/ui';
import { createSignal, Show, useContext } from 'solid-js';
import { signOut } from '../../auth.ts';
import { SessionContext } from '../../session.ts';
import { setTheme, type ThemeChoice, theme } from '../../theme.ts';
import styles from './account.module.css';
import { MembersSheet } from './MembersSheet.tsx';
import { PasswordSheet } from './PasswordSheet.tsx';

/** The round button with your initial: theme, members for the admin, password and sign out. */
export function AccountMenu(props: { account: Account }) {
  const session = useContext(SessionContext);
  const [sheet, setSheet] = createSignal<'members' | 'password' | undefined>();
  const close = (open: boolean) => !open && setSheet(undefined);

  async function leave() {
    await signOut();
    session.reload();
  }

  return (
    <>
      <Menu>
        <MenuTrigger aria-label={`Account: ${props.account.name}`} class={styles.trigger}>
          {props.account.name.trim().charAt(0).toUpperCase() || '?'}
        </MenuTrigger>
        <MenuContent>
          <MenuHeading title={props.account.name} detail={props.account.email} />
          <MenuRadioGroup name="theme" value={theme()} onValueChange={(v) => setTheme(v as ThemeChoice)}>
            <MenuGroupLabel>Theme</MenuGroupLabel>
            <MenuRadioItem value="device">Same as device</MenuRadioItem>
            <MenuRadioItem value="light">Light</MenuRadioItem>
            <MenuRadioItem value="dark">Dark</MenuRadioItem>
          </MenuRadioGroup>
          <MenuSeparator />
          <Show when={props.account.role === 'admin'}>
            <MenuItem onSelect={() => setSheet('members')}>Members</MenuItem>
          </Show>
          <MenuItem onSelect={() => setSheet('password')}>Change password</MenuItem>
          <MenuItem onSelect={leave}>Sign out</MenuItem>
        </MenuContent>
      </Menu>
      <Show when={props.account.role === 'admin'}>
        <MembersSheet open={sheet() === 'members'} onOpenChange={close} me={props.account.id} />
      </Show>
      <PasswordSheet open={sheet() === 'password'} onOpenChange={close} />
    </>
  );
}
