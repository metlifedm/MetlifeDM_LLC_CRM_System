# Security policy

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability. Send a private report to the MetlifeDM
system owner with the affected route or component, reproduction steps, impact, and any relevant
request ID. Do not include production credentials, personal data, access tokens, or downloaded
documents in the report.

The owner should acknowledge a report within two business days, triage severity, preserve relevant
audit logs, and coordinate remediation before public disclosure. Rotate exposed secrets and revoke
affected sessions immediately when compromise is possible.

## Supported version

Only the currently deployed release is supported. Production deployments should use immutable image
tags or Git commit SHA tags, apply high-severity dependency updates promptly, and run the CI and
CodeQL workflows before promotion.

## Security baseline

- TLS terminates at a trusted edge proxy; the application never serves production traffic directly.
- MongoDB Atlas network access is limited to deployment egress addresses and a least-privilege user.
- Secrets are supplied at runtime by the deployment platform and never built into images.
- Refresh cookies are `HttpOnly`, `Secure`, scoped to authentication routes, and rotated after use.
- Access tokens remain in browser memory and backend authorization is applied to every resource.
- Audit logs, reverse-proxy logs, and application logs are retained according to company policy.
- Restore procedures are exercised regularly; a backup is not considered valid until restored.
