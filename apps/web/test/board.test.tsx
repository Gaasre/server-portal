import { findByRole, findByText, queryByRole } from '@testing-library/dom';
import { describe, expect, test } from 'vitest';
import { jellyfin, renderBoard } from './render.tsx';

describe('board', () => {
  test('a member sees the tiles but no Edit button', async () => {
    renderBoard('member');
    await findByText(document.body, 'Jellyfin');
    expect(queryByRole(document.body, 'button', { name: 'Edit' })).toBeNull();
  });

  test('a tile with one link opens it in a new tab', async () => {
    renderBoard('member');
    await findByText(document.body, 'Jellyfin');
    const link = document.querySelector('a[data-open="home"]');
    expect(link?.getAttribute('href')).toBe('http://nas.local:8096');
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  test('a tile shows the status the server reports', async () => {
    renderBoard('member', [jellyfin], {
      statuses: [{ id: jellyfin.id, status: 'down', checkedAt: Date.now() }],
    });
    expect(await findByRole(document.body, 'img', { name: 'Not answering' })).toBeTruthy();
  });
});
