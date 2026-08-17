# cm-backend

Lab-Commit backend API. Connects to a private RDS PostgreSQL instance and
serves the result of a `SELECT` query over HTTP. Not exposed outside the
cluster — the frontend calls it over its internal Kubernetes Service DNS
name.

## Endpoints

- `GET /api/value` — runs `SELECT nextval('demo_value_seq') AS value`
  (creating the sequence on first startup) and returns
  `{"value": <int>, "version": "<APP_VERSION>", "timestamp": "<ISO8601>"}`.
- `GET /healthz` — liveness probe, always `200 ok`.
- `GET /readyz` — readiness probe, `200 ready` only if `SELECT 1` succeeds
  against the database.

## Configuration (environment variables)

| Variable      | Default      | Notes                                    |
|---------------|--------------|-------------------------------------------|
| `PORT`        | `8080`       | HTTP listen port                          |
| `APP_VERSION` | `v1.0.0`     | Echoed back in `/api/value`               |
| `DB_HOST`     | —            | RDS endpoint (required)                   |
| `DB_PORT`     | `5432`       |                                            |
| `DB_NAME`     | `labcommit`  |                                            |
| `DB_USER`     | —            | required                                  |
| `DB_PASSWORD` | —            | required, inject via a Kubernetes Secret  |
| `DB_SSL`      | `true`       | set to `false` to disable TLS to RDS      |

## Local development

```bash
npm install
DB_HOST=localhost DB_USER=postgres DB_PASSWORD=postgres npm start
```

## Build image

```bash
docker build -t cm-backend:local .
```
