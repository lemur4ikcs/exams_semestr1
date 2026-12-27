export function welcomeSeenKey(pathname: string): string {
  const lane = pathname.split('/').includes('dev') ? 'dev' : 'main';
  return `exams_semestr1.${lane}.welcome.seen.v1`;
}

export function shouldShowWelcome(state: {
  seen: boolean;
  authResolved: boolean;
  accountEmail: string | null;
}): boolean {
  return state.authResolved && !state.seen && !state.accountEmail;
}
