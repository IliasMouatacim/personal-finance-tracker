/** Pages that need a session. */
export const APP_PATHS = ['/dashboard', '/transactions', '/budgets', '/settings'];

/** Where to go after signing in. Only our own pages, so a crafted link cannot redirect elsewhere. */
export function safeNext(next: string | null): string {
  return next && APP_PATHS.includes(next) ? next : '/dashboard';
}
