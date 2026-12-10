const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const login = process.env.ADMIN_LOGIN;
const password = process.env.ADMIN_PASSWORD;
if (!login || !password || password.length < 12) {
  console.error('Укажите ADMIN_LOGIN и ADMIN_PASSWORD (не менее 12 символов).');
  process.exit(1);
}
const target = path.join(__dirname, '..', 'data', 'admin-auth.json');
const salt = crypto.randomBytes(32).toString('hex');
const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
try {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify({ login, salt, passwordHash }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Учётная запись создана в data/admin-auth.json.');
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Учётная запись уже существует; файл не изменён.' : error.message);
  process.exit(1);
}
