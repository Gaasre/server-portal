import { os } from '../../rpc.ts';

export function systemRouter(version: string) {
  return {
    info: os.system.info.handler(() => ({ name: 'Server Portal' as const, version })),
  };
}
