import { jwtDecode } from 'jwt-decode';

type JwtPayload = { exp?: number };

export const getTokenExpiry = (token: string): number | null => {
  try {
    const decoded = jwtDecode<JwtPayload>(token);
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null;
  } catch { return null; }
};

export const isTokenExpired = (token: string): boolean => {
  const expiry = getTokenExpiry(token);
  return !expiry || Date.now() >= expiry;
};
