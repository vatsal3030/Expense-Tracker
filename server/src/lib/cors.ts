export function resolveCorsOrigin(): boolean | string | string[] {
  const rawOrigins = (process.env.CLIENT_URL || 'http://localhost:3000').trim();
  if (rawOrigins === '*') {
    return true;
  }
  if (rawOrigins.includes(',')) {
    const list = rawOrigins
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return list.length > 0 ? list : 'http://localhost:3000';
  }
  return rawOrigins;
}
