# Cloudflare data service (Workers KV)

The operator CSV is stored in a **private Workers KV namespace** and served by one Cloudflare
Worker. Clients must send the shared bearer token; there is no public bucket or index page.

KV was chosen instead of R2 because R2 activation requires a card or PayPal even on the free tier.
Workers KV is free without a payment method and fits this workload: one small CSV, a few hundred
reads per month. Limits: 100,000 reads/day, 1,000 writes/day, 1 GB storage.

## Security properties

- The KV namespace has no public URL. Only the Worker can read it.
- The Worker serves exactly two paths: `/directory.csv` (token required) and `/setup` (public HTML
  that contains no secret).
- A 256-bit random token is compared in constant time. Requests without it get `401`.
- Only `GET` and `HEAD` are accepted on the data path.
- Responses use `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`.
- The setup page uses a nonce-based CSP and reads the configuration fragment locally; the fragment
  is never sent to Cloudflare.
- The Worker logs nothing about tokens or payloads.
- The token lives only in a Cloudflare secret and in the configuration link. It is never in Git,
  the APK, or an environment file.

## Layout

```
cloudflare/
  worker.js        Worker source (serves CSV + setup page)
  worker.test.ts   Auth/path/security tests
  wrangler.toml    KV binding and Worker name (no secrets)
```

## Prerequisites

- A free Cloudflare account.
- Node.js 20+ for Wrangler.
- The private CSV and token, kept **outside this repository**, e.g.
  `/home/<you>/ap2-private-data/{directory.csv,worker-token.txt}`.

## Deploy (CLI)

Run from the repository root.

```bash
npx --yes wrangler@latest login
```

Approve the Cloudflare OAuth page in your browser.

```bash
# 1. Create the private namespace and note its id
npx --yes wrangler@latest kv namespace create AP2_DATA

# 2. Put the id into cloudflare/wrangler.toml
#    [[kv_namespaces]]
#    binding = "AP2_DATA"
#    id = "<id from step 1>"

# 3. Deploy the Worker
npx --yes wrangler@latest deploy --config cloudflare/wrangler.toml

# 4. Store the token as an encrypted Worker secret
head -c -1 /path/to/worker-token.txt | npx --yes wrangler@latest secret put AP2_TOKEN --config cloudflare/wrangler.toml

# 5. Upload the CSV under the fixed key
npx --yes wrangler@latest kv key put directory.csv \
  --path /path/to/directory.csv \
  --binding AP2_DATA \
  --config cloudflare/wrangler.toml
```

Wrangler prints the Worker URL, for example
`https://ap2-directory-data.<account-subdomain>.workers.dev`. The data endpoint is that URL plus
`/directory.csv`.

If the account has no `workers.dev` subdomain yet, Wrangler or the dashboard asks you to choose one.
A custom domain is not required.

## Create the token and configuration links

Generate the token once and keep it out of Git:

```bash
openssl rand -hex 32 > /path/to/worker-token.txt
chmod 600 /path/to/worker-token.txt
```

Build the link with the helper (writes 0600 file):

```bash
node scripts/make-config-link.mjs \
  --endpoint https://ap2-directory-data.<account-subdomain>.workers.dev/directory.csv \
  --token-file /path/to/worker-token.txt \
  --label "AP2 Directory" \
  --out /path/to/config-links.txt
```

The file contains:

- `https://…/setup#<base64url>` — shareable in WhatsApp; opens a page with an “Open in AP2
  Directory” button.
- `ap2directory://configure#<base64url>` — direct app link.

Send the HTTPS link privately to each authorised operator. Do not post it in a group where
non-operators can see it.

## Verify

```bash
# No token → 401
curl -i https://<worker>/directory.csv

# Wrong token → 401
curl -i -H "Authorization: Bearer wrong" https://<worker>/directory.csv

# Correct token → 200 text/csv
curl -i -H "Authorization: Bearer $(cat /path/to/worker-token.txt)" \
  https://<worker>/directory.csv | head
```

Then apply the link in the app (Data → Remote data source) and press **Download / update data**.

## Updating the data

Replace the KV value under the same key; no Worker redeploy, APK build, or new link is needed:

```bash
npx --yes wrangler@latest kv key put directory.csv \
  --path /path/to/new-directory.csv \
  --binding AP2_DATA \
  --config cloudflare/wrangler.toml
```

Tell users to open **Data → Download / update data**. The app does not poll automatically.

## Token rotation

If a link leaks:

```bash
NEW_TOKEN=$(openssl rand -hex 32)
printf '%s' "$NEW_TOKEN" | npx --yes wrangler@latest secret put AP2_TOKEN --config cloudflare/wrangler.toml
printf '%s' "$NEW_TOKEN" > /path/to/worker-token.txt
node scripts/make-config-link.mjs --endpoint … --token-file … --out /path/to/config-links.txt
```

Distribute the new link. Old links stop working immediately after the secret update. KV data stays
in place.

## Removing access / takedown

- Delete the KV key: `wrangler kv key delete directory.csv --binding AP2_DATA --config …` (the
  Worker then returns 404).
- Rotate or delete the Worker secret, or delete the Worker and namespace.
- Update `src/data/compliance.json` if publication is withdrawn.

## Cost and limits

- Workers free plan: 100,000 requests/day.
- KV free plan: 100,000 reads/day, 1,000 writes/day, 1 GB storage.
- No R2 subscription, no card, no egress fees.
- The CSV is currently ~14 KB; normal use is far below every limit.

If the dataset ever grows or reads approach the free limit, the same Worker can be switched to a
private R2 bucket binding (`AP2_BUCKET`) by changing the `get` call and `wrangler.toml`.
