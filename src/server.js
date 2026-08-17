const express = require('express');
const { Pool } = require('pg');

const PORT = process.env.PORT || 8080;
const APP_VERSION = process.env.APP_VERSION || 'v1.0.0';

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'labcommit',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // RDS terminates TLS with an AWS-issued CA that isn't in the container's trust
  // store by default; verifying against it is out of scope for this lab, so we
  // keep the connection encrypted but skip chain verification.
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: 5,
});

// The EKS pod, the VPC route to RDS, and RDS itself can each take a few
// seconds to become reachable after a fresh deploy, so retry with backoff
// instead of crash-looping on the first failed connection.
async function initDb(retries = 10, delayMs = 3000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query("CREATE SEQUENCE IF NOT EXISTS demo_value_seq START 1");
      console.log('Database initialized');
      return;
    } catch (err) {
      console.error(`DB init attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

const app = express();

app.get('/healthz', (_req, res) => {
  res.status(200).send('ok');
});

app.get('/readyz', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).send('ready');
  } catch (err) {
    res.status(503).send('not ready');
  }
});

// nextval() is a SELECT expression, so this satisfies "execute a SELECT
// query" while also giving the frontend a value that visibly changes on
// every poll, which is otherwise hard to demonstrate with a static row.
app.get('/api/value', async (_req, res) => {
  try {
    const result = await pool.query("SELECT nextval('demo_value_seq') AS value");
    const value = Number(result.rows[0].value);
    res.json({ value, version: APP_VERSION, timestamp: new Date().toISOString() });
  } catch (err) {
    console.error('Query failed:', err.message);
    res.status(500).json({ error: 'query_failed' });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`cm-backend listening on :${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to initialize database, exiting:', err.message);
    process.exit(1);
  });
