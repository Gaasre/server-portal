import { findByRole, findByText, fireEvent, getByRole, queryByRole, waitFor } from '@testing-library/dom';
import { describe, expect, test } from 'vitest';
import { jellyfin, renderBoard, sonarr } from './render.tsx';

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

  test('in edit mode an arrow key moves the focused tile one place', async () => {
    const moves: unknown[] = [];
    renderBoard('admin', [jellyfin, sonarr], {
      calls: { widgets: { move: async (input: unknown) => moves.push(input) } },
    });
    await findByText(document.body, 'Jellyfin');
    getByRole(document.body, 'button', { name: /Edit/ }).click();
    const change = await findByRole(document.body, 'button', { name: 'Change Jellyfin' });
    change.focus();
    fireEvent.keyDown(change, { key: 'ArrowRight' });
    await waitFor(() => expect(moves).toEqual([{ id: 'w1', to: 1 }]));
  });
});
