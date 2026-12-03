import type { AppProblem } from '@server-portal/contract';
import { createMemo } from 'solid-js';
import { IconPlate } from '../../icons/IconPlate.tsx';
import { integrationParts } from '../../integrations/registry.ts';
import type { TileProps } from '../registry.ts';
import { Tile } from '../tile/Tile.tsx';

/** The problems the admin can fix, said in one line where the data would be. */
const FIX: Partial<Record<AppProblem, (app: string) => string>> = {
  refused: (app) => `${app} refused the key`,
  notThisApp: (app) => `That address is not ${app}`,
  unexpected: (app) => `${app} answered in a way this version doesn’t understand`,
};

/** An app: its icon, name, status and links, and one view of the app once it is connected. */
export function AppTile(props: TileProps<'app'>) {
  const s = () => props.widget.settings;
  const links = () =>
    (['home', 'internet'] as const).flatMap((which) => {
      const url = which === 'home' ? s().homeUrl : s().internetUrl;
      return url ? [{ which, url }] : [];
    });
  const view = createMemo(() => {
    const c = s().connection;
    const integration = c && integrationParts[c.integration];
    const part = c && integration?.views[c.view];
    if (!part) return undefined;
    return { id: c.view, part, fix: (p: AppProblem) => FIX[p]?.(integration.name) };
  });

  return (
    <Tile
      size={props.size}
      editing={props.editing}
      aim={props.aim}
      admin={props.admin}
      now={props.now}
      act={props.act}
      live={props.live}
      icon={<IconPlate id={s().iconId ?? null} name={s().name} />}
      name={s().name}
      description={s().description}
      tint={s().tint}
      dot={s().statusCheck ? (props.status ?? 'unknown') : undefined}
      links={links()}
      view={view()}
    />
  );
}
