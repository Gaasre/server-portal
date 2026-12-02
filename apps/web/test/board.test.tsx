import { findByRole, findByText, fireEvent, getByRole, queryByRole, waitFor } from '@testing-library/dom';
import { describe, expect, test, vi } from 'vitest';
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

describe('search', () => {
  test('typing filters the tiles by name and description', async () => {
    renderBoard('member', [jellyfin, { ...sonarr, settings: { ...sonarr.settings, description: 'Series' } }]);
    await findByText(document.body, 'Jellyfin');
    fireEvent.input(getByRole(document.body, 'searchbox'), { target: { value: 'series' } });
    const shown = [...document.querySelectorAll('li[data-sortable-id]:not([hidden]) h2')].map(
      (h) => h.textContent,
    );
    expect(shown).toEqual(['Sonarr']);
  });

  test('Enter opens the home link of the first match, and Shift+Enter its internet link', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderBoard('member', [
      { ...jellyfin, settings: { ...jellyfin.settings, internetUrl: 'https://jellyfin.example.com' } },
    ]);
    await findByText(document.body, 'Jellyfin');
    const box = getByRole(document.body, 'searchbox');
    fireEvent.input(box, { target: { value: 'jelly' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(open.mock.calls.map((c) => c[0])).toEqual([
      'http://nas.local:8096',
      'https://jellyfin.example.com',
    ]);
    open.mockRestore();
  });
});
