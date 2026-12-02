import type { WidgetPart } from '../registry.ts';
import { AppForm } from './AppForm.tsx';
import { AppTile } from './AppTile.tsx';

export const appWidget: WidgetPart<'app'> = {
  adding: { title: 'Add an app', button: 'Add app' },
  title: (settings) => settings.name,
  Tile: AppTile,
  SettingsForm: AppForm,
};
