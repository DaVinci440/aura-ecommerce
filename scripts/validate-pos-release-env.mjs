const apiUrl = process.env.POS_RELEASE_API_BASE_URL;
const supabaseKey = process.env.POS_RELEASE_SUPABASE_PUBLISHABLE_KEY;

function fail(message) {
  console.error(`POS release configuration error: ${message}`);
  process.exit(1);
}

let parsedApiUrl;
try {
  parsedApiUrl = new URL(apiUrl || '');
} catch {
  fail('provide a valid public API URL.');
}
if (parsedApiUrl.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(parsedApiUrl.hostname)) {
  fail('the production API URL must use HTTPS and cannot point to localhost.');
}
if (parsedApiUrl.username || parsedApiUrl.password || parsedApiUrl.search || parsedApiUrl.hash) {
  fail('the API URL must be an origin or path without credentials, query parameters, or fragments.');
}

const apiBaseUrl = apiUrl.replace(/\/+$/, '');
const healthUrl = `${apiBaseUrl}/api/health`;
let healthResponse;
try {
  healthResponse = await fetch(healthUrl, { signal: AbortSignal.timeout(10_000) });
} catch {
  fail(`could not reach ${healthUrl}; enter the deployed Aura API URL, not the storefront or localhost.`);
}
let health;
try {
  health = await healthResponse.json();
} catch {
  fail(`${healthUrl} did not return the Aura API health response.`);
}
if (!healthResponse.ok || health?.status !== 'ok' || health?.service !== 'Modest and Stylish by Ohemaaba API') {
  fail(`${healthUrl} did not identify itself as the Aura API (HTTP ${healthResponse.status}).`);
}
console.log(`Verified deployed Aura API: ${apiBaseUrl}`);

const isPublishableKey = typeof supabaseKey === 'string' && (
  supabaseKey.startsWith('sb_publishable_')
  || (() => {
    try {
      const payload = JSON.parse(Buffer.from(supabaseKey.split('.')[1], 'base64url').toString());
      return payload.role === 'anon';
    } catch {
      return false;
    }
  })()
);
if (!isPublishableKey || supabaseKey.startsWith('sb_secret_')) {
  fail('provide this project’s Supabase publishable (anon) key; never use a service-role or secret key.');
}

console.log('POS release configuration is valid.');
