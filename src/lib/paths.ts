/** Pages that need a session. */
export const APP_PATHS = ["/dashboard", "/account"];

/** Where to go after signing in. Only our own pages, so a crafted link cannot redirect elsewhere. */
export function safeNext(next: string | string[] | undefined): string {
  return APP_PATHS.find((path) => path === next) ?? "/dashboard";
}
