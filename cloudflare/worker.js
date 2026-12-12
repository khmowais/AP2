/**
 * AP2 Directory data Worker.
 *
 * Serves one private CSV from a Workers KV namespace to clients that present
 * the shared bearer token. Nothing else is exposed:
 *   - only GET/HEAD on /directory.csv,
 *   - no bucket listing, no other object keys,
 *   - the token is compared in constant time and never logged,
 *   - the bucket stays private; there is no public R2 URL.
 *
 * The setup page at /setup is public and contains no secret. It reads the
 * configuration fragment in the browser and offers an "open in app" link; the
 * fragment is never sent to this Worker.
 */

const CSV_KEY = 'directory.csv';
const CONFIG_PATH = '/setup';
const DATA_PATH = '/directory.csv';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname === CONFIG_PATH) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, {
          status: 405,
          headers: { ...securityHeaders(), Allow: 'GET, HEAD, OPTIONS' },
        });
      }
      return setupPage(request.method === 'HEAD');
    }

    if (url.pathname !== DATA_PATH) {
      return textResponse('Not found', 404);
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, {
        status: 405,
        headers: { ...securityHeaders(), Allow: 'GET, HEAD, OPTIONS' },
      });
    }

    const header = request.headers.get('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    if (!env.AP2_TOKEN || !timingSafeEqual(token, env.AP2_TOKEN)) {
      return textResponse('Unauthorized', 401);
    }

    const csv = await env.AP2_DATA.get(CSV_KEY, { type: 'arrayBuffer' });
    if (!csv) {
      return textResponse('No data has been published yet', 404);
    }

    const headers = new Headers(securityHeaders());
    headers.set('Content-Type', 'text/csv; charset=utf-8');
    headers.set('Content-Disposition', 'attachment; filename="ap2-directory.csv"');
    headers.set('Cache-Control', 'no-store, max-age=0');
    headers.set('Content-Length', String(csv.byteLength));

    return new Response(request.method === 'HEAD' ? null : csv, { headers });
  },
};

function timingSafeEqual(left, right) {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);

  if (leftBytes.length === 0 || leftBytes.length !== rightBytes.length) {
    return false;
  }

  let difference = 0;
  for (let index = 0; index < leftBytes.length; index += 1) {
    difference |= leftBytes[index] ^ rightBytes[index];
  }
  return difference === 0;
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization',
    'Access-Control-Max-Age': '600',
  };
}

function securityHeaders() {
  return {
    ...corsHeaders(),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Cross-Origin-Resource-Policy': 'same-origin',
  };
}

function textResponse(body, status) {
  return new Response(body, {
    status,
    headers: { ...securityHeaders(), 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setupPage(headOnly = false) {
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const brand = 'AP2 Directory';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<title>${brand} setup</title>
<style nonce="${escapeHtml(nonce)}">
  :root { color-scheme: light dark; }
  body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 0;
         background: #f6f4ee; color: #1b211d; }
  main { max-width: 520px; margin: 0 auto; padding: 32px 20px 48px; }
  h1 { font-family: ui-serif, Georgia, serif; font-size: 28px; margin: 0 0 8px; }
  p { line-height: 1.5; color: #4d5751; }
  .card { background: #fff; border: 1px solid #d8d2c5; border-radius: 12px; padding: 20px;
          margin-top: 20px; }
  a.button, button { display: block; width: 100%; box-sizing: border-box; text-align: center;
    padding: 13px 16px; margin-top: 10px; border-radius: 8px; font-size: 15px; font-weight: 600;
    text-decoration: none; cursor: pointer; border: 1px solid #0c5c45; }
  a.button { background: #0c5c45; color: #fff; }
  button { background: transparent; color: #0c5c45; }
  .hint { font-size: 13px; color: #69736d; margin-top: 14px; }
  .warn { background: #fff0cc; border: 1px solid #e6c877; color: #7a5300; border-radius: 8px;
          padding: 12px 14px; font-size: 13px; margin-top: 18px; }
</style>
</head>
<body>
<main>
  <h1>${brand} data source</h1>
  <p>This link contains the private access token for the operator directory. Do not forward it.</p>
  <div class="card">
    <a class="button" id="open" href="ap2directory://configure">Open in ${brand}</a>
    <button id="copy" type="button">Copy configuration link</button>
    <p class="hint" id="status">If the app does not open, copy the link and paste it in
      Data → Remote data source → Paste link.</p>
  </div>
  <div class="warn">Anyone with this link can download the directory. Treat it like a password.
    Ask for a new link if it is shared accidentally.</div>
</main>
<script nonce="${escapeHtml(nonce)}">
  (function () {
    var fragment = window.location.hash || '';
    var open = document.getElementById('open');
    var copy = document.getElementById('copy');
    var status = document.getElementById('status');
    if (fragment.length > 1) {
      open.href = 'ap2directory://configure' + fragment;
    }
    copy.addEventListener('click', function () {
      var text = 'ap2directory://configure' + fragment;
      if (!fragment.length) { text = window.location.href; }
      navigator.clipboard.writeText(text).then(function () {
        status.textContent = 'Copied. Paste it into the app if it did not open automatically.';
      }).catch(function () {
        status.textContent = 'Copy failed. Select the address bar and copy the full link.';
      });
    });
  })();
</script>
</body>
</html>`;

  return new Response(headOnly ? null : html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    },
  });
}
