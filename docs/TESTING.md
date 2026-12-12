# Automated testing

## Local quality gate

Run from the repository root:

```bash
npm ci
npm run check
npm run test:coverage
npm run security:audit
```

`npm run check` runs ESLint, formatting verification, backend tests, and the production frontend
build. The coverage gate targets authentication, permission, scoped-access, and request-security
modules and requires at least 85% line coverage, 75% branch coverage, and 85% function coverage.

The API integration tests start an ephemeral HTTP listener without connecting to production or
development MongoDB. They validate security headers, request correlation, origin enforcement,
unsafe object-key rejection, malformed JSON handling, validation contracts, 404 behavior, and
authentication boundaries on finance, document, and reporting routes.

## Continuous integration

Every push and pull request to `main` runs the complete quality gate, coverage thresholds,
dependency audit, and production container builds. CodeQL runs for pushes, pull requests, and every
Monday. Dependabot checks npm, Docker, and GitHub Actions dependencies weekly.

Database-backed end-to-end tests must use an isolated disposable replica set because invoice
payments, lead conversion, and leave approval rely on MongoDB transactions. Never point automated
tests at a production or shared development database.
