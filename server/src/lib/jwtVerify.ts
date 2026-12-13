import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let cachedJwksUrl = '';

function getSupabaseJwks() {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  if (!supabaseUrl) return null;
  const jwksUri = `${supabaseUrl}/auth/v1/.well-known/jwks.json`;
  if (!cachedJwks || cachedJwksUrl !== jwksUri) {
    cachedJwksUrl = jwksUri;
    cachedJwks = createRemoteJWKSet(new URL(jwksUri), {
      cooldownDuration: 6 * 60 * 60 * 1000, // 6h key cache
      cacheMaxAge: 6 * 60 * 60 * 1000,
    });
  }
  return cachedJwks;
}

/**
 * Verifies Supabase JWT locally without network roundtrips on every cold auth miss.
 * Supports asymmetric ES256/RS256 via cached Supabase JWKS and legacy HS256 JWT_SECRET.
 */
export async function verifySupabaseJwtLocally(
  token: string,
  algHint?: string
): Promise<JWTPayload | null> {
  // 1. Try symmetric HS256 if secret exists and token uses HS*
  const jwtSecret = process.env.JWT_SECRET;
  if (jwtSecret && (!algHint || algHint.startsWith('HS'))) {
    try {
      const secretKey = new TextEncoder().encode(jwtSecret);
      const { payload } = await jwtVerify(token, secretKey, {
        algorithms: ['HS256'],
      });
      return payload;
    } catch {
      // Fall through to JWKS check cleanly
    }
  }

  // 2. Try Supabase asymmetric JWKS (ES256 / RS256)
  const jwks = getSupabaseJwks();
  if (jwks) {
    try {
      const { payload } = await jwtVerify(token, jwks, {
        algorithms: ['ES256', 'RS256'],
      });
      return payload;
    } catch {
      return null;
    }
  }

  return null;
}
