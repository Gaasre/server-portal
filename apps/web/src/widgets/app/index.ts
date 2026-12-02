import type { WidgetPart } from '../registry.ts';
import { AppForm } from './AppForm.tsx';
import { AppTile } from './AppTile.tsx';

export const appWidget: WidgetPart<'app'> = {
  adding: { title: 'Add an app', button: 'Add app' },
  title: (settings) => settings.name,
  words: (settings) => `${settings.name} ${settings.description ?? ''}`,
  links: (settings) => ({ home: settings.homeUrl, internet: settings.internetUrl }),
  Tile: AppTile,
  SettingsForm: AppForm,
};
