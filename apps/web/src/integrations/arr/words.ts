import type { ArrItem } from '@server-portal/contract';

/** The words Sonarr's and Radarr's views share with Coming up. */

/** Which release of a movie a date is. */
export const RELEASE = { cinemas: 'In cinemas', digital: 'Digital', disc: 'On disc' } as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** "S02 E07", or nothing for a movie. */
export const code = (e: ArrItem['episode']) => (e ? `S${pad(e.season)} E${pad(e.number)}` : '');
