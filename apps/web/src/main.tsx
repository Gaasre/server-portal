import '@server-portal/ui/global.css';
import { render } from '@solidjs/web';
import { ApiContext, createApi } from './api.ts';
import { App } from './app.tsx';

render(
  () => (
    <ApiContext value={createApi()}>
      <App />
    </ApiContext>
  ),
  document.getElementById('app')!,
);
