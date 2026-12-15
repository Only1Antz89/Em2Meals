export const accountCalls: string[] = [];
export function accountsReady() { return true; }
export async function provisionAccount(email: string) { accountCalls.push(`provision:${email}`); return "created" as const; }
export async function sendSetupOrReset(email: string) { accountCalls.push(`mail:${email}`); }
export async function revokeAccountSessions(email: string) { accountCalls.push(`revoke:${email}`); }
export async function accountMetadata() { return { emailVerified: false }; }
