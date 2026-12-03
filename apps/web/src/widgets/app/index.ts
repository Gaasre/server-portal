import { PlusGlyph } from '@server-portal/ui';
import type { WidgetPart } from '../registry.ts';
import { AppForm } from './AppForm.tsx';
import { AppTile } from './AppTile.tsx';

export const appWidget: WidgetPart<'app'> = {
  choice: {
    name: 'App',
    text: 'A link to something on your server. Connect it to see what is going on inside.',
    glyph: PlusGlyph,
  },
  adding: { title: 'Add an app', button: 'Add app' },
  title: (settings) => settings.name,
  words: (settings) => `${settings.name} ${settings.description ?? ''}`,
  links: (settings) => ({ home: settings.homeUrl, internet: settings.internetUrl }),
  Tile: AppTile,
  SettingsForm: AppForm,
};
