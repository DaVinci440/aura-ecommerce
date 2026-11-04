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
