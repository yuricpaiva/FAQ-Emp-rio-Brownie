const http = require('http');
const https = require('https');

const CACHE_MS = 10 * 60 * 1000;
const GAP_MS = 1100;

let queue = Promise.resolve();
let lastRequestAt = 0;
const cache = new Map();

function everestConfig() {
  const baseUrl = String(process.env.EVEREST_API_BASE_URL || '').trim();
  const user = String(process.env.EVEREST_API_USER || '').trim();
  const password = String(process.env.EVEREST_API_PASSWORD || '');
  const entity = String(process.env.EVEREST_API_ENTITY || '').trim();
  const company = String(process.env.EVEREST_API_COMPANY || '').trim();
  return {
    configured: Boolean(baseUrl && user && password && entity),
    baseUrl,
    user,
    password,
    entity,
    company,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueue(task) {
  const run = queue.then(async () => {
    const elapsed = Date.now() - lastRequestAt;
    if (elapsed < GAP_MS) await wait(GAP_MS - elapsed);
    lastRequestAt = Date.now();
    return task();
  });
  queue = run.then(() => {}, () => {});
  return run;
}

function cachedGet(path) {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
  return enqueue(async () => {
    const again = cache.get(path);
    if (again && again.expires > Date.now()) return again.value;
    const value = await everestGet(path);
    cache.set(path, { value, expires: Date.now() + CACHE_MS });
    return value;
  });
}

function everestGet(path) {
  const config = everestConfig();
  if (!config.configured) {
    return Promise.reject(Object.assign(new Error('Everest não configurado.'), { statusCode: 503 }));
  }
  const url = new URL(path, config.baseUrl.endsWith('/') ? config.baseUrl : `${config.baseUrl}/`);
  const lib = url.protocol === 'https:' ? https : http;
  const authorization = Buffer.from(`${config.user}:${config.password}`).toString('base64');
  return new Promise((resolve, reject) => {
    const request = lib.request(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${authorization}`,
        'x-Entidade': config.entity,
      },
      timeout: 20000,
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (response.statusCode === 412) {
          reject(Object.assign(new Error('Limite de consultas do Everest atingido.'), { statusCode: 503 }));
          return;
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(Object.assign(new Error('Não foi possível consultar os itens e custos do Everest agora.'), { statusCode: 503 }));
          return;
        }
        if (!text) {
          resolve(null);
          return;
        }
        try {
          resolve(JSON.parse(text));
        } catch (_error) {
          reject(Object.assign(new Error('Não foi possível consultar os itens e custos do Everest agora.'), { statusCode: 503 }));
        }
      });
    });
    request.on('timeout', () => {
      request.destroy();
      reject(Object.assign(new Error('Não foi possível consultar os itens e custos do Everest agora.'), { statusCode: 503 }));
    });
    request.on('error', () => {
      reject(Object.assign(new Error('Não foi possível consultar os itens e custos do Everest agora.'), { statusCode: 503 }));
    });
    request.end();
  });
}

module.exports = {
  cachedGet,
  everestConfig,
  everestGet,
};
