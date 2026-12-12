# Production deployment

## Architecture

The production package contains two non-root containers:

1. `crm` serves the compiled React application from Nginx and proxies `/api` and `/socket.io`.
2. `api` runs the Node.js service and connects directly to MongoDB Atlas, Cloudinary, and Brevo.

Only the CRM container is published to the host loopback interface. A managed load balancer,
Cloudflare tunnel, or host reverse proxy must terminate TLS for `crm.metlifedm.com` and forward to
`127.0.0.1:8080`. Do not expose the API container or MongoDB publicly.

## Prerequisites

- Docker Engine with Compose v2
- DNS for `crm.metlifedm.com`
- TLS certificate managed by the edge proxy
- MongoDB Atlas replica-set cluster with backups and point-in-time recovery where available
- Cloudinary credentials for the Document Vault
- Brevo credentials for password recovery and optional notification email

## First deployment

1. Copy `deploy/server.env.example` to a secret location outside the repository, fill every required
   secret, and restrict file permissions to the deployment account.
2. Generate three different random values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and
   `INITIAL_CEO_SETUP_KEY`.
3. Allow only the deployment server's egress address in Atlas Network Access and create a database
   user restricted to the CRM database.
4. Set the deployment shell variables:

   ```bash
   export CRM_PUBLIC_URL=https://crm.metlifedm.com
   export SERVER_ENV_FILE=/secure/metlifedm/server.env
   export CRM_HTTP_PORT=8080
   export TRUST_PROXY_HOPS=2
   ```

5. Build and start the services:

   ```bash
   docker compose build --pull
   docker compose up -d
   docker compose ps
   curl --fail http://127.0.0.1:8080/healthz
   curl --fail http://127.0.0.1:8080/api/v1/health
   ```

6. Configure the edge proxy to forward HTTPS and WebSocket traffic and preserve `Host`,
   `X-Forwarded-For`, and `X-Forwarded-Proto` headers.
7. Create the initial CEO through the one-time bootstrap endpoint, then remove the setup key from
   day-to-day operator access and restart the API with the retained secret stored in the secret
   manager.

Production configuration deliberately fails to start when HTTPS cookies, trusted proxy handling,
allowed browser origins, or non-placeholder secrets are misconfigured.

`TRUST_PROXY_HOPS=2` matches the documented edge-proxy -> CRM Nginx -> API path. Change it only when
the real proxy path differs; an incorrect value can break client-IP rate limiting or trust spoofed
forwarding headers.

## Release images

Tags matching `v*` publish API and CRM images to GitHub Container Registry with both version and
immutable commit-SHA tags. To deploy published images, set `API_IMAGE` and `CRM_IMAGE` to SHA-tagged
image names, authenticate the host to GHCR, and run:

```bash
docker compose pull
docker compose up -d --no-build
```

Deploy by SHA, verify readiness, and only then update the human-readable release tag.

## Rollback

Keep the previous image SHAs. Set `API_IMAGE` and `CRM_IMAGE` back to the last known-good pair and
run `docker compose up -d --no-build`. Application releases must remain backward-compatible with the
current database. Any future data migration requires a separately reviewed backup and rollback plan.

## Backup and recovery

- Enable Atlas scheduled snapshots and point-in-time recovery appropriate to the selected tier.
- Test restoration into an isolated cluster on a recurring schedule.
- Record recovery time and recovery point objectives and alert when backups or restore drills fail.
- Cloudinary retention and backup policies must match company document-retention requirements.
- Never consider container images or application logs to be database backups.

## Operations

- Monitor `/api/v1/health` for readiness and `/api/v1/health/live` for process liveness.
- Alert on repeated 401/403/429 responses, account lockouts, refresh-token reuse, 5xx responses,
  database disconnects, and container restarts.
- Correlate edge and application logs with `X-Request-Id`; logs redact cookies and authorization.
- Rotate JWT, Atlas, Cloudinary, and Brevo credentials through a planned session-revocation window.
- Run `docker compose logs --since 15m api crm` during incident triage without exporting personal
  data to unsecured systems.
