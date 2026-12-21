const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const {
  createValidationToken,
  getEffectiveConfiguration,
  testDwConnection,
  updateEnvContents,
  verifyValidationToken,
} = require('../services/databaseConnectionSettings');

const dwConfig = {
  host: 'localhost',
  port: 5437,
  database: 'brownie_3s',
  user: 'admin',
  password: 'secret',
  ssl: true,
};

test('connection settings never expose the configured password', () => {
  const original = process.env.DW_DB_PASSWORD;
  process.env.DW_DB_PASSWORD = 'must-not-leak';
  try {
    const configuration = getEffectiveConfiguration('dw');
    assert.equal(configuration.passwordConfigured, true);
    assert.equal(Object.hasOwn(configuration, 'password'), false);
    assert.equal(JSON.stringify(configuration).includes('must-not-leak'), false);
  } finally {
    if (original === undefined) delete process.env.DW_DB_PASSWORD;
    else process.env.DW_DB_PASSWORD = original;
  }
});

test('validation token is bound to the user and exact configuration', () => {
  const token = createValidationToken('dw', dwConfig, 17);
  assert.equal(verifyValidationToken(token, 'dw', dwConfig, 17), true);
  assert.equal(verifyValidationToken(token, 'dw', { ...dwConfig, port: 5438 }, 17), false);
  assert.equal(verifyValidationToken(token, 'dw', dwConfig, 18), false);
});

test('env updater preserves unrelated keys and replaces only selected values', () => {
  const original = 'PORT=4000\nDW_DB_HOST="old"\nJWT_SECRET="keep-me"\n';
  const updated = updateEnvContents(original, { DW_DB_HOST: 'new-host', DW_DB_PORT: '5437' });
  assert.match(updated, /^PORT=4000/m);
  assert.match(updated, /^JWT_SECRET="keep-me"/m);
  assert.match(updated, /^DW_DB_HOST="new-host"/m);
  assert.match(updated, /^DW_DB_PORT="5437"/m);
  assert.equal(updated.includes('DW_DB_HOST="old"'), false);
});

test('DW test validates tables and returns safe availability metadata', async () => {
  let ended = false;
  let receivedPoolConfig;
  const fakePool = {
    async query(sql) {
      if (sql.includes('ORDER BY data_movimento')) return { rows: [{ latest_date: '2026-07-15' }] };
      if (sql.includes('COUNT(*)')) return { rows: [{ today_count: 12 }] };
      return { rows: [{ ok: 1 }] };
    },
    async end() { ended = true; },
  };
  const result = await testDwConnection(dwConfig, (poolConfig) => {
    receivedPoolConfig = poolConfig;
    return fakePool;
  });
  assert.equal(result.success, true);
  assert.equal(result.todayCount, 12);
  assert.equal(result.logs.length, 4);
  assert.equal(ended, true);
  assert.deepEqual(receivedPoolConfig.ssl, { rejectUnauthorized: false });
});

test('DW settings enable SSL by default and sanitize encryption errors', async () => {
  const previous = process.env.DW_DB_SSL;
  delete process.env.DW_DB_SSL;
  try {
    assert.equal(getEffectiveConfiguration('dw').ssl, true);
  } finally {
    if (previous === undefined) delete process.env.DW_DB_SSL;
    else process.env.DW_DB_SSL = previous;
  }

  const fakePool = {
    async query() {
      throw Object.assign(new Error('no pg_hba.conf entry for host, no encryption'), { code: '28000' });
    },
    async end() {},
  };
  const result = await testDwConnection(dwConfig, () => fakePool);
  assert.equal(result.success, false);
  assert.equal(result.error.code, '28000');
  assert.match(result.error.message, /exige uma conexao SSL/i);
  assert.equal(JSON.stringify(result).includes('pg_hba.conf'), false);
});

test('DW test sanitizes authentication failures', async () => {
  const fakePool = {
    async query() { throw Object.assign(new Error('raw password detail'), { code: '28P01' }); },
    async end() {},
  };
  const result = await testDwConnection(dwConfig, () => fakePool);
  assert.equal(result.success, false);
  assert.equal(result.error.code, '28P01');
  assert.equal(JSON.stringify(result).includes('raw password detail'), false);
});
