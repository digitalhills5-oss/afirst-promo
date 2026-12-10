// Local site server with a same-origin admin API and JSON persistence.
// node server.js [--host <host>] [--port <port>] [--strictPort]
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const dataDir = path.join(root, 'data');
const objectsFile = path.join(dataDir, 'objects.json');
const publicObjectsFile = path.join(root, 'assets', 'objects.json');
const seedFile = path.join(dataDir, 'objects.seed.json');
const authFile = path.join(dataDir, 'admin-auth.json');
const args = process.argv.slice(2);
function argValue(name, fallback) {
  const index = args.indexOf(name);
  return index !== -1 && args[index + 1] ? args[index + 1] : fallback;
}
const host = argValue('--host', 'localhost');
const requestedPort = Number(argValue('--port', process.env.PORT || 7100));
const SESSION_COOKIE = 'ap_admin_session';
const SESSION_TTL = 8 * 60 * 60 * 1000;
const sessions = new Map();
const loginAttempts = new Map();

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', 'utf8');
  fs.renameSync(temporary, file);
}
if (!fs.existsSync(authFile)) {
  console.error('Admin authentication is not configured. Create data/admin-auth.json first.');
  process.exit(1);
}
if (!fs.existsSync(objectsFile)) writeJsonAtomic(objectsFile, readJson(seedFile));
const adminAuth = readJson(authFile);
let objects = readJson(objectsFile);
function persistObjects() {
  writeJsonAtomic(objectsFile, objects);
  writeJsonAtomic(publicObjectsFile, { objects });
}
persistObjects();
const seedById = new Map(readJson(seedFile).map(item => [item.id, item]));

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8'
};
const statusLabels = { available: 'в продаже', reserved: 'забронировано', sold: 'продано' };
const requiredIntegerFields = ['number', 'price', 'floors', 'bedrooms', 'bathrooms'];
const requiredNumberFields = ['area', 'plot'];

function send(res, status, body, type = 'text/plain; charset=utf-8', extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders
  });
  res.end(body);
}
function sendJson(res, status, payload, extraHeaders = {}) {
  send(res, status, JSON.stringify(payload), 'application/json; charset=utf-8', {
    'Cache-Control': 'no-store', ...extraHeaders
  });
}
function readBody(req, limit = 16 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        const error = new Error('Превышен допустимый размер данных.');
        error.status = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        const error = new Error('Некорректный JSON.');
        error.status = 400;
        reject(error);
      }
    });
    req.on('error', reject);
  });
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf('=');
    return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
  }));
}
function currentSession(req) {
  const token = cookies(req)[SESSION_COOKIE];
  const session = token && sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_TTL;
  return session;
}
function sessionCookie(token, req) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL / 1000}${secure}`;
}
function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function validOrigin(req) {
  if (!req.headers.origin) return true;
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}
function validateObject(input) {
  const errors = [];
  const result = {};
  for (const field of [...requiredIntegerFields, ...requiredNumberFields]) {
    const value = Number(input[field]);
    if (input[field] === null || input[field] === '' || !Number.isFinite(value) || value <= 0 || (requiredIntegerFields.includes(field) && !Number.isInteger(value))) {
      errors.push(field);
    } else {
      result[field] = value;
    }
  }
  for (const field of ['discount', 'oldPrice']) {
    if (input[field] === null || input[field] === '' || input[field] === undefined) {
      result[field] = null;
      continue;
    }
    const value = Number(input[field]);
    if (!Number.isFinite(value) || value < 0 || (field === 'oldPrice' && !Number.isInteger(value))) errors.push(field);
    else result[field] = value;
  }
  if (!Object.hasOwn(statusLabels, input.status)) errors.push('status');
  else result.status = input.status;
  result.description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!result.description || result.description.length > 5000) errors.push('description');
  if (!Array.isArray(input.photos) || input.photos.length < 1 || input.photos.length > 10) {
    errors.push('photos');
    result.photos = [];
  } else {
    result.photos = input.photos;
    for (const photo of result.photos) {
      if (typeof photo !== 'string') { errors.push('photos'); break; }
      if (/^assets\/[a-zA-Z0-9._/-]+$/.test(photo) && !photo.includes('..')) continue;
      const match = /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(photo);
      if (!match || Buffer.from(match[2], 'base64').length > 1_000_000) { errors.push('photos'); break; }
    }
  }
  return { errors: [...new Set(errors)], result };
}
async function handleApi(req, res, pathname) {
  if (pathname === '/api/health' && req.method === 'GET') return sendJson(res, 200, { ok: true });
  if (pathname === '/api/objects' && req.method === 'GET') return sendJson(res, 200, { objects });
  if (!validOrigin(req)) return sendJson(res, 403, { error: 'Запрос отклонён.' });

  if (pathname === '/api/admin/login' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || 'local';
    const attempt = loginAttempts.get(ip);
    if (attempt && attempt.resetAt > Date.now() && attempt.count >= 10) return sendJson(res, 429, { error: 'Слишком много попыток. Повторите позже.' });
    const body = await readBody(req, 32 * 1024);
    const passwordHash = crypto.scryptSync(String(body.password || ''), adminAuth.salt, 64).toString('hex');
    const valid = safeEqual(body.login, adminAuth.login) && safeEqual(passwordHash, adminAuth.passwordHash);
    if (!valid) {
      const current = attempt && attempt.resetAt > Date.now() ? attempt : { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
      current.count += 1;
      loginAttempts.set(ip, current);
      return sendJson(res, 401, { error: 'Неверный логин или пароль.' });
    }
    loginAttempts.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { login: adminAuth.login, expiresAt: Date.now() + SESSION_TTL });
    return sendJson(res, 200, { user: { login: adminAuth.login } }, { 'Set-Cookie': sessionCookie(token, req) });
  }

  const session = currentSession(req);
  if (!session) return sendJson(res, 401, { error: 'Требуется вход в панель управления.' });
  if (pathname === '/api/admin/session' && req.method === 'GET') return sendJson(res, 200, { user: { login: session.login } });
  if (pathname === '/api/admin/logout' && req.method === 'POST') {
    const token = cookies(req)[SESSION_COOKIE];
    sessions.delete(token);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` });
  }
  if (pathname === '/api/admin/objects' && req.method === 'GET') return sendJson(res, 200, { objects });

  const match = /^\/api\/admin\/objects\/((?:house|lot)-\d+)$/.exec(pathname);
  if (!match || !seedById.has(match[1])) return sendJson(res, 404, { error: 'Объект не найден.' });
  const id = match[1];
  const index = objects.findIndex(item => item.id === id);
  if (req.method === 'DELETE') {
    objects[index] = { ...seedById.get(id), updatedAt: new Date().toISOString() };
    persistObjects();
    return sendJson(res, 200, { object: objects[index] });
  }
  if (req.method === 'PUT') {
    const body = await readBody(req);
    const { errors, result } = validateObject(body);
    const duplicate = objects.some(item => item.id !== id && item.filled && item.number === result.number);
    if (duplicate) errors.push('number');
    if (errors.length) return sendJson(res, 400, { error: duplicate ? 'Дом с таким номером уже существует.' : 'Заполните все обязательные поля корректно.', fields: [...new Set(errors)] });
    objects[index] = {
      ...seedById.get(id), ...result, id, x: seedById.get(id).x, y: seedById.get(id).y,
      filled: true, updatedAt: new Date().toISOString()
    };
    persistObjects();
    return sendJson(res, 200, { object: objects[index] });
  }
  return sendJson(res, 405, { error: 'Метод не поддерживается.' });
}

const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    if (pathname.startsWith('/data/') || pathname === '/data' || pathname.split('/').some(part => part.startsWith('.'))) return send(res, 403, 'Forbidden');
    const publicPath = pathname === '/' ? '/promo.html' : pathname === '/admin' ? '/admin/index.html'
      : (pathname === '/promo' || pathname === '/promo/') ? '/promo.html'
        : pathname;
    const file = path.resolve(root, `.${publicPath.endsWith('/') ? `${publicPath}index.html` : publicPath}`);
    if (file !== root && !file.startsWith(root + path.sep)) return send(res, 403, 'Forbidden');
    fs.readFile(file, (error, data) => {
      if (error) return send(res, 404, 'Not found');
      send(res, 200, data, types[path.extname(file).toLowerCase()] || 'application/octet-stream');
    });
  } catch (error) {
    if (!res.headersSent) sendJson(res, error.status || 500, { error: error.status ? error.message : 'Ошибка сервера.' });
  }
});

function listen(port, attempt = 0) {
  server.once('error', error => {
    if (error.code === 'EADDRINUSE' && !args.includes('--strictPort') && attempt < 20) listen(port + 1, attempt + 1);
    else { console.error(error.message); process.exit(1); }
  });
  server.listen(port, host, () => console.log(`A-Perviy site: http://${host}:${port}/`));
}
listen(requestedPort);
