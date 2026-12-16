const PROVISIONING_BASE = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai';
export async function metaApiRequest(path, options = {}) {
  const token = process.env.METAAPI_API_TOKEN;
  if (!token) throw new Error('MetaApi is not configured. Add METAAPI_API_TOKEN in Vercel project environment variables.');
  const response = await fetch(PROVISIONING_BASE + path, { ...options, cache: 'no-store', headers: { 'auth-token': token, Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const raw = await response.text(); let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = { message: raw }; }
  if (!response.ok) throw new Error(data?.message || data?.details || 'MetaApi request failed (' + response.status + ')');
  return data;
}
