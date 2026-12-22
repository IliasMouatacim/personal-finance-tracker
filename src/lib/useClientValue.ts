import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** A value only the browser knows: null on the server and during hydration. */
export function useClientValue<T extends string>(read: () => T): T | null {
  return useSyncExternalStore<T | null>(
    never,
    () => read(),
    () => null,
  );
}
