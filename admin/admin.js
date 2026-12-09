const loginView = document.querySelector('#login-view');
const workspace = document.querySelector('#workspace');
const loginForm = document.querySelector('#login-form');
const loginError = document.querySelector('#login-error');
const pinsContainer = document.querySelector('#admin-map-pins');
const tooltip = document.querySelector('#admin-tooltip');
const editor = document.querySelector('#object-editor');
const objectForm = document.querySelector('#object-form');
const editorError = document.querySelector('#editor-error');
const photoInput = document.querySelector('#photo-input');
const photoList = document.querySelector('#photo-list');
const photoError = document.querySelector('#photo-error');
const clearButton = document.querySelector('#editor-clear');
const saveButton = document.querySelector('#save-object');
const moneyFormat = new Intl.NumberFormat('ru-RU');
const statusLabels = { available: 'в продаже', reserved: 'забронировано', sold: 'продано' };
const integerFields = ['number', 'price', 'floors', 'bedrooms', 'bathrooms'];
const numberFields = ['area', 'plot'];
const optionalNumberFields = ['discount', 'oldPrice'];
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('a-first-objects') : null;
let objects = [];
let activeId = null;
let photos = [];
let toastTimer;

async function api(url, options = {}) {
  const response = await fetch(url, {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Не удалось выполнить запрос.');
    error.status = response.status;
    error.fields = data.fields || [];
    throw error;
  }
  return data;
}
function notify(message) {
  const toast = document.querySelector('#admin-toast');
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = window.setTimeout(() => { toast.hidden = true; }, 3500);
}
function showLogin(message = '') {
  editor.close();
  workspace.hidden = true;
  loginView.hidden = false;
  loginError.textContent = message;
  loginError.hidden = !message;
  loginForm.elements.password.value = '';
}
function renderPins() {
  pinsContainer.replaceChildren();
  for (const object of objects) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'admin-pin';
    pin.style.setProperty('--x', `${object.x}%`);
    pin.style.setProperty('--y', `${object.y}%`);
    pin.dataset.id = object.id;
    pin.dataset.status = object.filled ? object.status : 'empty';
    pin.textContent = object.filled ? String(object.number) : '';
    pin.setAttribute('aria-label', object.filled ? `Дом ${object.number}, ${statusLabels[object.status]}. Редактировать` : `Пустая метка${object.number ? ` ${object.number}` : ''}. Заполнить`);
    pin.addEventListener('pointerenter', () => showTooltip(object, pin));
    pin.addEventListener('pointerleave', hideTooltip);
    pin.addEventListener('focus', () => showTooltip(object, pin));
    pin.addEventListener('blur', hideTooltip);
    pin.addEventListener('click', () => openEditor(object.id));
    pinsContainer.append(pin);
  }
  document.querySelector('#filled-count').textContent = objects.filter(object => object.filled).length;
  document.querySelector('#total-count').textContent = objects.length;
}
function hideTooltip() {
  tooltip.hidden = true;
}
function showTooltip(object, pin) {
  if (!object.filled) return hideTooltip();
  tooltip.querySelector('[data-tooltip-title]').textContent = `Дом ${object.number}`;
  const status = tooltip.querySelector('[data-tooltip-status]');
  status.textContent = statusLabels[object.status];
  status.dataset.status = object.status;
  tooltip.querySelector('[data-tooltip-area]').textContent = `${object.area} кв.м`;
  tooltip.querySelector('[data-tooltip-price]').textContent = `${moneyFormat.format(object.price)} рублей`;
  const image = tooltip.querySelector('[data-tooltip-photo]');
  image.src = object.photos[0];
  image.alt = `Фасад дома ${object.number}`;
  const specs = tooltip.querySelector('[data-tooltip-specs]');
  specs.replaceChildren();
  [`${object.floors} этаж`, `${object.bedrooms} спальни`, `${object.bathrooms} санузла`, `${object.plot} соток участок`].forEach(text => {
    const item = document.createElement('li');
    item.textContent = text;
    specs.append(item);
  });
  tooltip.querySelector('[data-tooltip-description]').textContent = object.description;
  tooltip.hidden = false;
  const anchor = pin.getBoundingClientRect();
  const bounds = tooltip.getBoundingClientRect();
  let left = anchor.right + 12;
  if (left + bounds.width > window.innerWidth - 12) left = anchor.left - bounds.width - 12;
  left = Math.max(12, Math.min(left, window.innerWidth - bounds.width - 12));
  const top = Math.max(12, Math.min(anchor.top, window.innerHeight - bounds.height - 12));
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}
function clearValidation() {
  editorError.hidden = true;
  photoError.hidden = true;
  objectForm.querySelectorAll('[aria-invalid]').forEach(field => field.removeAttribute('aria-invalid'));
}
function openEditor(id) {
  const object = objects.find(item => item.id === id);
  if (!object) return;
  activeId = id;
  objectForm.reset();
  clearValidation();
  for (const field of [...integerFields, ...numberFields, ...optionalNumberFields]) {
    objectForm.elements[field].value = object[field] ?? (field === 'number' ? object.number : '');
  }
  objectForm.elements.status.value = object.status;
  objectForm.elements.description.value = object.description || '';
  photos = [...(object.photos || [])];
  renderPhotos();
  clearButton.hidden = !object.filled;
  document.querySelector('#editor-title').textContent = object.filled ? `Дом ${object.number}` : `Новый объект${object.number ? ` ${object.number}` : ''}`;
  hideTooltip();
  editor.showModal();
  requestAnimationFrame(() => objectForm.elements.number.focus());
}
function renderPhotos() {
  photoList.replaceChildren();
  photos.forEach((source, index) => {
    const item = document.createElement('div');
    item.className = 'photo-item';
    const image = document.createElement('img');
    image.src = source;
    image.alt = `Фотография ${index + 1}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'photo-remove';
    remove.setAttribute('aria-label', `Удалить фотографию ${index + 1}`);
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      photos.splice(index, 1);
      renderPhotos();
    });
    item.append(image, remove);
    photoList.append(item);
  });
}
function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function validateForm() {
  clearValidation();
  const invalid = [];
  for (const field of [...integerFields, ...numberFields]) {
    const input = objectForm.elements[field];
    const value = Number(input.value.replace(',', '.'));
    if (!input.value.trim() || !Number.isFinite(value) || value <= 0 || (integerFields.includes(field) && !Number.isInteger(value))) invalid.push(field);
  }
  for (const field of optionalNumberFields) {
    const input = objectForm.elements[field];
    if (!input.value.trim()) continue;
    const value = Number(input.value.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0 || (field === 'oldPrice' && !Number.isInteger(value))) invalid.push(field);
  }
  if (!objectForm.elements.description.value.trim()) invalid.push('description');
  if (!photos.length) invalid.push('photos');
  invalid.forEach(field => {
    if (field === 'photos') {
      photoError.textContent = 'Добавьте хотя бы одну фотографию.';
      photoError.hidden = false;
    } else {
      objectForm.elements[field].setAttribute('aria-invalid', 'true');
    }
  });
  if (invalid.length) {
    editorError.textContent = 'Заполните все обязательные поля. Ошибки отмечены красной рамкой.';
    editorError.hidden = false;
    const first = invalid.find(field => field !== 'photos');
    if (first) objectForm.elements[first].focus();
    return false;
  }
  return true;
}
function formData() {
  const data = { status: objectForm.elements.status.value, description: objectForm.elements.description.value.trim(), photos };
  for (const field of [...integerFields, ...numberFields, ...optionalNumberFields]) {
    const value = objectForm.elements[field].value.trim();
    data[field] = value ? Number(value.replace(',', '.')) : null;
  }
  return data;
}
function replaceObject(updated) {
  const index = objects.findIndex(item => item.id === updated.id);
  if (index !== -1) objects[index] = updated;
  renderPins();
  channel?.postMessage('objects-updated');
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  loginError.hidden = true;
  const button = loginForm.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    await api('/api/admin/login', { method: 'POST', body: { login: loginForm.elements.login.value.trim(), password: loginForm.elements.password.value } });
    const data = await api('/api/admin/objects');
    objects = data.objects;
    loginView.hidden = true;
    workspace.hidden = false;
    renderPins();
    document.querySelector('#map-loading').hidden = true;
  } catch (error) {
    loginError.textContent = error.message;
    loginError.hidden = false;
  } finally {
    button.disabled = false;
  }
});
document.querySelector('.password-toggle').addEventListener('click', event => {
  const input = loginForm.elements.password;
  const visible = input.type === 'text';
  input.type = visible ? 'password' : 'text';
  event.currentTarget.textContent = visible ? 'Показать' : 'Скрыть';
  event.currentTarget.setAttribute('aria-pressed', String(!visible));
});
document.querySelector('#logout-button').addEventListener('click', async () => {
  try { await api('/api/admin/logout', { method: 'POST' }); } catch { /* Локальный выход выполняется в любом случае. */ }
  showLogin();
});
document.querySelector('#editor-close').addEventListener('click', () => editor.close());
editor.addEventListener('click', event => { if (event.target === editor) editor.close(); });
objectForm.addEventListener('input', event => {
  const field = event.target;
  if (field.dataset.numeric) {
    if (field.dataset.numeric === 'integer') field.value = field.value.replace(/\D/g, '');
    else field.value = field.value.replace(/,/g, '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
  }
  field.removeAttribute('aria-invalid');
  editorError.hidden = true;
});
objectForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!activeId || !validateForm()) return;
  saveButton.disabled = true;
  saveButton.textContent = 'Сохраняем…';
  try {
    const data = await api(`/api/admin/objects/${activeId}`, { method: 'PUT', body: formData() });
    replaceObject(data.object);
    editor.close();
    notify(`Дом ${data.object.number} сохранён. Данные обновлены на сайте.`);
  } catch (error) {
    if (error.status === 401) return showLogin('Сессия истекла. Войдите снова.');
    (error.fields || []).forEach(field => {
      if (field === 'photos') {
        photoError.textContent = error.message;
        photoError.hidden = false;
      } else if (objectForm.elements[field]) objectForm.elements[field].setAttribute('aria-invalid', 'true');
    });
    editorError.textContent = error.message;
    editorError.hidden = false;
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = 'Сохранить';
  }
});
clearButton.addEventListener('click', async () => {
  if (!activeId || !window.confirm('Очистить все данные этого объекта? Метка станет пустой.')) return;
  try {
    const data = await api(`/api/admin/objects/${activeId}`, { method: 'DELETE' });
    replaceObject(data.object);
    editor.close();
    notify('Данные объекта очищены.');
  } catch (error) {
    editorError.textContent = error.message;
    editorError.hidden = false;
  }
});
photoInput.addEventListener('change', async () => {
  photoError.hidden = true;
  const files = [...photoInput.files];
  photoInput.value = '';
  const allowed = files.slice(0, Math.max(0, 10 - photos.length));
  const valid = allowed.filter(file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 1_000_000);
  if (files.length !== allowed.length || valid.length !== allowed.length) {
    photoError.textContent = 'Проверьте количество, формат и размер фотографий (до 1 МБ).';
    photoError.hidden = false;
  }
  if (!valid.length) return;
  try {
    photos.push(...await Promise.all(valid.map(readFile)));
    renderPhotos();
  } catch {
    photoError.textContent = 'Не удалось прочитать фотографии.';
    photoError.hidden = false;
  }
});
window.addEventListener('resize', hideTooltip);
window.addEventListener('scroll', hideTooltip, { passive: true, capture: true });

(async function init() {
  try {
    await api('/api/admin/session');
    const data = await api('/api/admin/objects');
    objects = data.objects;
    loginView.hidden = true;
    workspace.hidden = false;
    renderPins();
  } catch (error) {
    if (error.status !== 401) {
      loginError.textContent = error.message;
      loginError.hidden = false;
    }
    loginView.hidden = false;
    workspace.hidden = true;
  } finally {
    document.querySelector('#map-loading').hidden = true;
  }
})();
