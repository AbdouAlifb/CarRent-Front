export function getStoredToken(): string | null {
  return localStorage.getItem('jwt_token'); // SINGLE SOURCE OF TRUTH
}

export function decodeJwt<T = any>(token: string): T | null {
  try {
    const [, payload] = token.split('.');
    return JSON.parse(atob(payload)) as T;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const decoded = decodeJwt<{ exp?: number }>(token);
  if (!decoded?.exp) return true;
  const nowSec = Math.floor(Date.now() / 1000);
  return decoded.exp <= nowSec;
}
