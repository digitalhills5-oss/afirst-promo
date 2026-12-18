const promoMobile = window.matchMedia('(max-width: 800px)');
const promoReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp01 = value => Math.min(1, Math.max(0, value));
const heroSection = document.querySelector('.hero');
const heroLogo = document.querySelector('.hero-logo');
// Вне обрезаемого первого экрана логотип остаётся закреплённым в окне.
document.body.append(heroLogo);
const heroPrivate = document.querySelector('.hero-private');
const heroMenuToggle = document.querySelector('.hero-menu-toggle');

// Видео в неизменённой hero-секции.
const videoDialog = document.querySelector('.video-dialog');
const promoVideo = videoDialog.querySelector('video');
document.querySelector('.hero-tour-button').addEventListener('click', () => {
  videoDialog.showModal();
  promoVideo.play().catch(() => {});
});
videoDialog.addEventListener('close', () => {
  promoVideo.pause();
  promoVideo.currentTime = 0;
});
videoDialog.addEventListener('click', event => {
  if (event.target !== videoDialog) return;
  const bounds = videoDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) videoDialog.close();
});

// Полноэкранное меню и переходы по секциям.
const promoMenu = document.querySelector('.promo-menu');
const horizontalSection = document.querySelector('.promo-horizontal');
const horizontalSticky = document.querySelector('.promo-horizontal-sticky');
const horizontalTrack = document.querySelector('.promo-horizontal-track');
const infraPanel = document.querySelector('.infra-panel');
const infraCards = [...infraPanel.querySelectorAll('.infra-card')];
const locationTransition = document.querySelector('.location-transition');
const locationPanel = document.querySelector('.location-panel');
const locationMapLayer = document.querySelector('.location-map-layer');
const locationClouds = [...document.querySelectorAll('.location-clouds img')];
const locationNearbyTrigger = document.querySelector('.location-nearby-trigger');
const locationRevealItems = [
  { element: document.querySelector('.location-title'), start: .08, end: .58, max: 1 },
  { element: document.querySelector('.location-area'), start: .12, end: .66, max: .96 },
  { element: document.querySelector('.location-accent'), start: .27, end: .78, max: .92 },
  { element: document.querySelector('.location-main-distance'), start: .34, end: .86, max: .96 },
  { element: document.querySelector('.location-facts'), start: .45, end: .94, max: 1 }
];

// Водная рябь jquery.ripples появляется от курсора только при наведении.
// Отключено по запросу: эффект закомментирован, можно вернуть, убрав обёртку комментария.
/*
if (!promoReducedMotion.matches && window.matchMedia('(hover: hover) and (pointer: fine)').matches && window.jQuery?.fn?.ripples) {
  infraCards.forEach(card => {
    const container = card.querySelector('.infra-card-image');
    const image = container.querySelector('img');
    const $container = window.jQuery(container);
    let active = false;
    let lastDrop = 0;
    let stopTimer = 0;

    const drop = event => {
      const now = performance.now();
      if (now - lastDrop < 45) return;
      const bounds = container.getBoundingClientRect();
      lastDrop = now;
      $container.ripples('drop', event.clientX - bounds.left, event.clientY - bounds.top, 12, .012);
    };
    const stop = () => {
      active = false;
      window.clearTimeout(stopTimer);
      stopTimer = window.setTimeout(() => $container.ripples('pause'), 900);
    };

    try {
      $container.ripples({
        imageUrl: image.currentSrc || image.src,
        resolution: 512,
        dropRadius: 12,
        perturbance: .012,
        interactive: false
      });
      $container.ripples('pause');

      container.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        active = true;
        lastDrop = 0;
        window.clearTimeout(stopTimer);
        $container.ripples('play');
        drop(event);
      });
      container.addEventListener('pointermove', event => {
        if (active) drop(event);
      });
      container.addEventListener('pointerleave', stop);
      container.addEventListener('pointercancel', stop);
    } catch {
      // Если WebGL недоступен, остаётся обычная фотография с CSS-hover.
    }
  });
}
*/

const readyRevealCards = [...document.querySelectorAll('.ready-card')];
readyRevealCards.forEach((card, index) => card.style.setProperty('--card-index', index));

function updateReadyCards() {
  const viewportHeight = window.innerHeight;
  readyRevealCards.forEach(card => {
    const bounds = card.getBoundingClientRect();
    const isVisible = !promoReducedMotion.matches && bounds.top < viewportHeight * .9 && bounds.bottom > viewportHeight * .05;
    card.classList.toggle('is-visible', isVisible);
  });
}

function updateInfraDirections() {
  const sceneHeight = horizontalSticky.clientHeight || window.innerHeight;
  infraCards.forEach((card, index) => {
    const fromTop = promoMobile.matches
      ? index % 2 === 0
      : card.offsetTop + card.offsetHeight / 2 < sceneHeight / 2;
    card.dataset.enterDirection = fromTop ? '-1' : '1';
  });
}

const infraFadeObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => entry.target.classList.toggle('is-mobile-visible', entry.isIntersecting));
}, { threshold: .08 });
infraCards.forEach(card => infraFadeObserver.observe(card));
document.body.classList.add('infra-fade-ready');

function updateInfraCards() {
  const mobile = promoMobile.matches;
  if (mobile) {
    infraCards.forEach(card => { card.style.opacity = ''; card.style.transform = ''; });
    return;
  }
  const sectionEntry = mobile
    ? 1
    : clamp01((window.innerHeight - horizontalSection.getBoundingClientRect().top) / (window.innerHeight * .65));
  const panelTop = mobile ? infraPanel.getBoundingClientRect().top : 0;
  infraCards.forEach(card => {
    if (promoReducedMotion.matches) {
      card.style.opacity = '';
      card.style.transform = '';
      return;
    }
    let reveal;
    if (mobile) {
      const top = panelTop + card.offsetTop;
      reveal = clamp01((window.innerHeight - top) / (window.innerHeight * .28));
    } else {
      const left = card.getBoundingClientRect().left;
      const horizontalReveal = clamp01((window.innerWidth - left) / (window.innerWidth * .35));
      reveal = Math.min(sectionEntry, horizontalReveal);
    }
    card.style.opacity = reveal.toFixed(3);
    card.style.transform = '';
  });
}

let horizontalMax = 0;
let horizontalSceneHeight = window.innerHeight;
let locationSlideMax = 0;
let locationHoldMax = 0;

function resetLocationTransition() {
  locationPanel.style.transform = '';
  locationMapLayer.style.opacity = '';
  locationPanel.classList.remove('is-complete');
  locationNearbyTrigger.tabIndex = 0;
  locationRevealItems.forEach(({ element }) => { element.style.opacity = ''; });
  locationClouds.forEach(cloud => { cloud.style.transform = ''; });
}

function updateLocationTransition() {
  if (promoMobile.matches || promoReducedMotion.matches || !locationTransition.classList.contains('is-animated')) {
    resetLocationTransition();
    return;
  }

  const sceneStart = horizontalSection.offsetTop + horizontalMax;
  const progress = clamp01((window.scrollY - sceneStart) / Math.max(locationSlideMax, 1));
  locationPanel.style.transform = `translate3d(${((1 - progress) * 100).toFixed(4)}%, 0, 0)`;
  locationMapLayer.style.opacity = (.12 + .88 * clamp01((progress - .02) / .78)).toFixed(3);

  locationRevealItems.forEach(({ element, start, end, max }) => {
    const reveal = clamp01((progress - start) / (end - start));
    element.style.opacity = (reveal * max).toFixed(3);
  });

  // Облака движутся справа налево только вслед за прокруткой и возвращаются при обратном скролле.
  const cloudProgress = clamp01((window.scrollY - sceneStart - locationSlideMax) / Math.max(locationHoldMax, 1));
  locationClouds.forEach((cloud, index) => {
    const distance = 140 * (.8 + (index % 3) * .2);
    const offset = (1 - cloudProgress * 2) * distance;
    cloud.style.transform = `translate3d(${offset.toFixed(2)}px, 0, 0)`;
  });

  // Кнопка и облака появляются только после полного перекрытия инфраструктуры.
  const complete = progress >= .999;
  locationPanel.classList.toggle('is-complete', complete);
  locationNearbyTrigger.tabIndex = complete ? 0 : -1;
}

function scrollToPromoTarget(selector, behavior = promoReducedMotion.matches ? 'auto' : 'smooth') {
  const target = document.querySelector(selector);
  if (!target) return;
  const top = selector === '#location' && locationTransition.classList.contains('is-animated')
    ? horizontalSection.offsetTop + horizontalMax + locationSlideMax
    : target.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top, behavior });
}

document.querySelector('.promo-burger').addEventListener('click', () => promoMenu.showModal());
heroMenuToggle.addEventListener('click', () => promoMenu.showModal());
document.querySelector('.promo-menu-close').addEventListener('click', () => promoMenu.close());
promoMenu.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    const selector = link.getAttribute('href');
    promoMenu.close();
    window.setTimeout(() => scrollToPromoTarget(selector), 60);
  });
});

// Hero и пять обратимых scroll-шагов секции «Место».
const promoChrome = document.querySelector('.promo-chrome');
const placeSection = document.querySelector('.promo-place');
const placeEffectContainer = document.querySelector('.promo-place-effect');
const placeSecondImage = document.querySelector('.promo-place-image--second');
let placeEffect = null;
let placeEffectSecond = false;

function updateHeroScene() {
  if (promoMobile.matches || promoReducedMotion.matches) {
    heroSection.style.removeProperty('--hero-crop');
    heroSection.style.removeProperty('--hero-lift');
    // «Личный просмотр» фиксирован на 300px скролла, дальше уходит вверх.
    heroPrivate.style.transform = `translate3d(0, ${-Math.max(0, window.scrollY - 300).toFixed(2)}px, 0)`;
    heroMenuToggle.style.transform = '';
    heroMenuToggle.classList.remove('is-hidden');
    return;
  }
  // Сначала уменьшаем закреплённый кадр; затем он уходит естественной прокруткой.
  const shrinkProgress = clamp01(window.scrollY / 160);
  heroSection.style.setProperty('--hero-frame-scale', (1 - shrinkProgress * .08).toFixed(4));
  heroSection.style.removeProperty('--hero-crop');
  heroSection.style.removeProperty('--hero-lift');
  heroPrivate.style.transform = '';
  const releaseOffset = Math.max(0, window.scrollY - 300);
  heroMenuToggle.style.transform = `translate3d(0, ${-releaseOffset.toFixed(2)}px, 0)`;
  heroMenuToggle.classList.toggle('is-hidden', window.scrollY >= placeSection.offsetTop - 80);
}

function initPlaceEffect() {
  if (placeEffect || promoMobile.matches || promoReducedMotion.matches || typeof window.hoverEffect !== 'function') return;
  try {
    placeEffect = new window.hoverEffect({
      parent: placeEffectContainer,
      image1: 'assets/promo-place-first.webp',
      image2: 'assets/promo-place-second.webp',
      displacementImage: 'assets/promo-place-displacement.png',
      imagesRatio: 720 / 1280,
      intensity: .24,
      speedIn: .95,
      speedOut: .85,
      hover: false,
      easing: 'expo.out'
    });
  } catch {
    // При недоступном WebGL остаётся обратимый CSS-crossfade.
    placeEffect = null;
  }
}

function updatePlaceScene() {
  const staticScene = promoMobile.matches || promoReducedMotion.matches;
  if (staticScene) {
    placeSection.style.setProperty('--place-text', 1);
    placeSection.style.setProperty('--place-enter', 1);
    placeSection.style.setProperty('--place-clip', '0%');
    placeSection.style.setProperty('--place-exit', 0);
    placeSecondImage.style.opacity = 0;
    placeSection.classList.remove('is-second-image');
    return;
  }

  const distance = Math.max(placeSection.offsetHeight - window.innerHeight, 1);
  const progress = clamp01((window.scrollY - placeSection.offsetTop) / distance);
  const stage = (start, end) => clamp01((progress - start) / (end - start));
  const entryProgress = clamp01((window.innerHeight - placeSection.getBoundingClientRect().top) / (window.innerHeight * .55));
  // Положение и прозрачность вычисляются из прокрутки, без скачков на границах фаз.
  const enterProgress = Math.max(entryProgress, stage(0, .22));
  const expandProgress = stage(0, .5);
  const imageProgress = stage(.55, .75);
  const captionProgress = stage(.72, .9);
  placeSection.style.setProperty('--place-text', entryProgress.toFixed(4));
  placeSection.style.setProperty('--place-enter', enterProgress.toFixed(4));
  placeSection.style.setProperty('--place-clip', `${(27 * (1 - expandProgress)).toFixed(3)}%`);
  placeSection.style.setProperty('--place-caption-opacity', captionProgress.toFixed(4));
  placeSection.style.setProperty('--place-exit', 0);
  placeSecondImage.style.opacity = imageProgress.toFixed(4);
}

function updateChrome() {
  const chromeVisible = window.scrollY >= placeSection.offsetTop - window.innerHeight * .45;
  promoChrome.classList.toggle('is-visible', chromeVisible);
  heroLogo.classList.toggle('is-clear', window.scrollY >= placeSection.offsetTop);
  const updateContrast = element => {
    const bounds = element.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const onDark = document.elementsFromPoint(x, y).some(candidate => {
      if (candidate.closest('.promo-chrome, .hero-header, .hero-logo, dialog')) return false;
      return Boolean(candidate.closest('[data-contrast="dark"]'));
    });
    element.classList.toggle('on-dark', onDark);
  };
  updateContrast(heroLogo);
  if (!chromeVisible) return;
  updateContrast(document.querySelector('.promo-chrome-logo'));
  updateContrast(document.querySelector('.promo-burger'));
}

// Горизонтальная инфраструктура → расположение, затем вертикальный генплан.
const journalSection = document.querySelector('.promo-journal');
const journalSticky = document.querySelector('.journal-sticky');
const journalTrack = document.querySelector('.journal-track');
const journalProgress = document.querySelector('.journal-progress');
const journalOutput = journalProgress.querySelector('output');
const journalCards = [...journalTrack.querySelectorAll('.journal-card')];

function updateJournalCards() {
  journalCards.forEach(card => {
    // На мобильных и при reduced-motion карточки всегда статичны, без scroll-анимации.
    if (promoReducedMotion.matches || promoMobile.matches) {
      card.style.opacity = '';
      card.style.transform = '';
      return;
    }
    const left = card.getBoundingClientRect().left;
    const reveal = clamp01((window.innerWidth - left) / (window.innerWidth * .3));
    card.style.opacity = reveal.toFixed(3);
    card.style.transform = `translate3d(0, ${((1 - reveal) * 32).toFixed(2)}px, 0)`;
  });
}

let journalMax = 0;
let journalSceneHeight = window.innerHeight;

// Стрелки навигации журнала: на десктопе двигают scroll-сцену, на мобильных — свайп-трек.
const journalPrev = document.querySelector('[data-journal-prev]');
const journalNext = document.querySelector('[data-journal-next]');

function journalStep() {
  const gap = parseFloat(getComputedStyle(journalTrack).columnGap) || 0;
  return (journalCards[0]?.getBoundingClientRect().width || 320) + gap;
}
function journalOffset() {
  if (promoMobile.matches) return journalTrack.scrollLeft;
  return clamp01((window.scrollY - journalSection.offsetTop) / Math.max(journalMax, 1)) * journalMax;
}
function updateJournalNav() {
  const max = promoMobile.matches ? Math.max(0, journalTrack.scrollWidth - journalTrack.clientWidth) : journalMax;
  const offset = journalOffset();
  journalPrev.disabled = offset <= 2;
  journalNext.disabled = offset >= max - 2;
  if (promoMobile.matches) {
    const value = max ? clamp01(offset / max) : 0;
    journalProgress.style.setProperty('--journal-progress', value);
    const articleNumber = Math.min(6, Math.round(value * 5) + 1);
    journalOutput.value = `${String(articleNumber).padStart(2, '0')} / 06`;
  }
}
function goJournal(direction) {
  const step = journalStep();
  if (promoMobile.matches) {
    journalTrack.scrollBy({ left: direction * step, behavior: 'smooth' });
    return;
  }
  const target = Math.min(Math.max(journalOffset() + direction * step, 0), journalMax);
  window.scrollTo({ top: journalSection.offsetTop + target, behavior: 'smooth' });
}
journalPrev.addEventListener('click', () => goJournal(-1));
journalNext.addEventListener('click', () => goJournal(1));

function measurePromoScenes() {
  positionChoicePins();
  const mobile = promoMobile.matches;
  horizontalTrack.style.transform = '';
  journalTrack.style.transform = '';

  const animateLocation = !mobile && !promoReducedMotion.matches;
  locationTransition.classList.toggle('is-animated', animateLocation);

  if (mobile) {
    horizontalSection.style.height = 'auto';
    journalSection.style.height = 'auto';
    horizontalMax = 0;
    locationSlideMax = 0;
    locationHoldMax = 0;
    journalMax = 0;
  } else {
    horizontalSceneHeight = Math.max(window.innerHeight, 640);
    horizontalMax = Math.max(0, horizontalTrack.scrollWidth - window.innerWidth);
    // Два колёсика на смену секций; у облаков отдельная увеличенная scroll-дистанция.
    locationSlideMax = animateLocation ? Math.max(window.innerWidth * .4, 256) : 0;
    locationHoldMax = animateLocation ? Math.max(window.innerHeight, 640) : 0;
    const locationSceneHeight = Math.max(window.innerHeight, 720);

    locationTransition.style.setProperty('--infra-scene', `${horizontalSceneHeight}px`);
    locationTransition.style.setProperty('--location-scene', `${locationSceneHeight}px`);
    locationTransition.style.setProperty('--location-slide', `${locationSlideMax}px`);
    locationTransition.style.setProperty('--location-hold', `${locationHoldMax}px`);
    // После горизонтальной сцены добавляется отдельная дистанция выезда расположения.
    horizontalSection.style.height = `${horizontalSceneHeight + horizontalMax + locationSlideMax}px`;

    journalSceneHeight = Math.max(window.innerHeight, 700);
    journalMax = Math.max(0, journalTrack.scrollWidth - window.innerWidth);
    journalSection.style.height = `${journalSceneHeight + journalMax}px`;
  }
  if (!animateLocation) resetLocationTransition();
  updateInfraDirections();
  schedulePromoUpdate();
}

function updatePromoScenes() {
  updateHeroScene();
  updatePlaceScene();
  updateChrome();
  updateReadyCards();

  const mobile = promoMobile.matches;

  if (mobile) {
    updateInfraCards();
    updateLocationTransition();
    updateJournalCards();
    updateJournalNav();
    return;
  }

  const horizontalProgress = horizontalMax ? clamp01((window.scrollY - horizontalSection.offsetTop) / horizontalMax) : 1;
  horizontalTrack.style.transform = `translate3d(${-horizontalMax * horizontalProgress}px, 0, 0)`;
  updateInfraCards();
  updateLocationTransition();

  const journalValue = journalMax ? clamp01((window.scrollY - journalSection.offsetTop) / journalMax) : 0;
  journalTrack.style.transform = `translate3d(${-journalMax * journalValue}px, 0, 0)`;
  updateJournalCards();
  journalProgress.style.setProperty('--journal-progress', journalValue);
  const articleNumber = Math.min(6, Math.floor(journalValue * 5.999) + 1);
  const output = `${String(articleNumber).padStart(2, '0')} / 06`;
  if (journalOutput.value !== output) journalOutput.value = output;
  updateJournalNav();
}

let promoUpdateQueued = false;
function schedulePromoUpdate() {
  if (promoUpdateQueued) return;
  promoUpdateQueued = true;
  requestAnimationFrame(() => {
    promoUpdateQueued = false;
    updatePromoScenes();
  });
}
window.addEventListener('scroll', schedulePromoUpdate, { passive: true });
journalTrack.addEventListener('scroll', () => {
  if (promoMobile.matches) {
    updateJournalCards();
    updateJournalNav();
  }
}, { passive: true });
window.addEventListener('resize', () => {
  window.clearTimeout(window.__promoResizeTimer);
  window.__promoResizeTimer = window.setTimeout(measurePromoScenes, 120);
});
promoMobile.addEventListener('change', measurePromoScenes);
promoReducedMotion.addEventListener('change', measurePromoScenes);

// Демонстрационные данные карточек объектов.
const objectDialog = document.querySelector('.object-dialog');
const objectTitle = objectDialog.querySelector('#object-title');
const objectPhoto = objectDialog.querySelector('.object-photo');
const objectNumbers = objectDialog.querySelectorAll('.object-numbers strong');
const objectDescription = objectDialog.querySelector('.object-description');
const objectSpecs = objectDialog.querySelectorAll('.object-specs li');
let objectDialogScrollY = 0;
const houseDescriptions = {
  127: 'Одноэтажный дом для семьи: все комнаты на одном уровне, кухня-гостиная со вторым светом выходит на террасу и участок.',
  133: 'Дом с тремя спальнями и двумя санузлами. Фасад из кирпича и штукатурки, большие окна в гостиной.',
  135: 'Дом с тремя спальнями, двумя санузлами и светлой гостиной с выходом во двор.',
  150: 'На первом этаже — кухня-гостиная и спальня, на втором — ещё три спальни.',
  180: 'Три спальни, кабинет и кухня-гостиная со вторым светом. Панорамные окна выходят на собственный участок.'
};
const moneyFormat = new Intl.NumberFormat('ru-RU');

const objectMap = new Map();
const objectStatusLabels = { available: 'в продаже', reserved: 'забронировано', sold: 'продано' };
const choiceTooltip = document.querySelector('.choice-tooltip');

function renderObjectThumbs(object) {
  const container = objectDialog.querySelector('.object-thumbs');
  container.replaceChildren();
  container.hidden = object.photos.length <= 1;
  object.photos.forEach((source, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Фотография ${index + 1}`);
    button.setAttribute('aria-pressed', String(index === 0));
    const image = document.createElement('img');
    image.src = source;
    image.alt = '';
    button.append(image);
    button.addEventListener('click', () => {
      objectPhoto.src = source;
      container.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    });
    container.append(button);
  });
}
function openObject(houseId) {
  const object = objectMap.get(String(houseId).startsWith('house-') ? String(houseId) : `house-${houseId}`);
  if (!object?.filled) return;
  objectTitle.textContent = `Дом ${object.number}`;
  objectNumbers[0].textContent = `${object.area} кв.м`;
  objectNumbers[1].textContent = `${moneyFormat.format(object.price)} рублей`;
  const status = objectDialog.querySelector('.object-status');
  status.textContent = objectStatusLabels[object.status];
  status.dataset.status = object.status;
  const actions = objectDialog.querySelector('.object-actions');
  actions.hidden = object.status === 'reserved' || object.status === 'sold';
  const deal = objectDialog.querySelector('.object-deal');
  const dealParts = [];
  if (object.discount !== null) dealParts.push(`Скидка ${object.discount}%`);
  if (object.oldPrice !== null) dealParts.push(`Старая цена: ${moneyFormat.format(object.oldPrice)} рублей`);
  deal.textContent = dealParts.join(' · ');
  deal.hidden = !dealParts.length;
  objectPhoto.src = object.photos[0];
  objectPhoto.alt = `Фасад дома ${object.number}`;
  renderObjectThumbs(object);
  objectDescription.textContent = object.description;
  [`${object.floors} ${object.floors === 1 ? 'этаж' : 'этажа'}`, `${object.bedrooms} спальни`, `${object.bathrooms} санузла`, `${object.plot} соток участок`].forEach((text, index) => {
    objectSpecs[index].querySelector('span').textContent = text;
  });
  objectDialog.querySelectorAll('[data-contact]').forEach(button => { button.dataset.house = `Дом ${object.number}`; });
  hideChoiceTooltip();
  if (!objectDialog.open) {
    objectDialogScrollY = window.scrollY;
    objectDialog.showModal();
    window.scrollTo({ top: objectDialogScrollY, behavior: 'instant' });
    updatePromoScenes();
  }
}

const choiceSection = document.querySelector('#choice');
const choiceMap = choiceSection.querySelector('.choice-map');
const choicePins = choiceSection.querySelector('.choice-pins');

choiceSection.classList.add('choice-pins-reveal');
const choicePinsObserver = new IntersectionObserver(([entry]) => {
  choiceSection.classList.toggle('is-pins-visible', entry.isIntersecting);
}, { threshold: .18 });
choicePinsObserver.observe(choiceSection);

// Маркеры остальных домов генплана — координаты один в один из макета Figma (110:7405),
// в пикселях исходной карты 1672x940. Всего на плане 107 маркеров: 19 домов + 88 пустых лотов.
const choiceLotDots = [[968.4, 438.7], [912.7, 443.9], [907.6, 519.3], [883.6, 617.0], [992.4, 605.0], [982.1, 514.1], [1066.1, 519.3], [1078.1, 605.0], [1163.8, 593.0], [1128.7, 509.0], [1102.1, 435.3], [1175.8, 429.3], [1199.8, 490.1], [1240.1, 551.8], [1272.6, 599.8], [1402.0, 599.8], [1402.0, 546.7], [1397.8, 490.1], [1373.8, 419.9], [1305.2, 413.0], [1248.6, 417.3], [1454.3, 422.4], [1472.3, 478.1], [1484.3, 524.4], [1492.0, 593.0], [1573.1, 694.4], [1509.7, 698.0], [1446.4, 701.7], [1371.1, 706.1], [1298.4, 710.3], [1230.0, 714.2], [1177.8, 717.2], [1109.3, 721.2], [1049.0, 435.3], [1024.1, 335.0], [1016.4, 281.1], [1078.1, 275.9], [1075.5, 335.0], [1146.7, 351.3], [1218.6, 348.8], [1264.1, 346.2], [1310.3, 346.2], [1281.2, 287.9], [1245.2, 249.4], [1158.7, 249.4], [1146.7, 288.8], [995.0, 190.2], [955.6, 341.0], [899.8, 344.5], [1049.0, 194.5], [1097.0, 195.4], [1143.2, 198.8], [1191.2, 197.1], [1242.6, 193.7], [1358.3, 286.2], [1402.0, 339.3], [1468.0, 343.6], [843.3, 353.0], [897.3, 270.8], [944.4, 273.3], [637.6, 443.9], [631.6, 507.3], [637.6, 565.5], [649.6, 617.0], [801.3, 622.1], [821.9, 569.0], [837.3, 503.8], [549.3, 453.3], [549.3, 538.1], [555.3, 617.0], [449.9, 557.0], [437.9, 635.8], [468.8, 485.9], [243.4, 627.2], [331.7, 622.1], [410.5, 501.3], [343.7, 519.3], [404.5, 729.2], [343.7, 729.2], [270.8, 724.1], [207.4, 717.2], [147.4, 705.2], [90.8, 683.8], [48.0, 654.7], [78.8, 589.5], [153.4, 569.0], [215.1, 557.0], [282.8, 538.1]];
choicePins.querySelectorAll('.choice-pin').forEach(pin => { pin.dataset.object = `house-${pin.dataset.house}`; });
choiceLotDots.forEach(([dotX, dotY], index) => {
  const pin = document.createElement('button');
  pin.type = 'button';
  pin.className = 'choice-pin';
  pin.dataset.object = `lot-${index + 1}`;
  pin.dataset.status = 'empty';
  pin.style.setProperty('--x', `${(dotX / 1672) * 100}%`);
  pin.style.setProperty('--y', `${(dotY / 940) * 100}%`);
  pin.disabled = true;
  pin.setAttribute('aria-label', 'Участок пока не заполнен');
  choicePins.prepend(pin);
});

// Совмещаем систему координат маркеров с фактическим кадрированием object-fit: cover.
function positionChoicePins() {
  const imageWidth = choiceMap.naturalWidth || 1672;
  const imageHeight = choiceMap.naturalHeight || 940;
  const sectionWidth = choiceSection.clientWidth;
  const sectionHeight = choiceSection.clientHeight;
  const scale = Math.max(sectionWidth / imageWidth, sectionHeight / imageHeight);
  const renderedWidth = imageWidth * scale;
  const renderedHeight = imageHeight * scale;
  Object.assign(choicePins.style, {
    width: `${renderedWidth}px`,
    height: `${renderedHeight}px`,
    left: `${(sectionWidth - renderedWidth) / 2}px`,
    top: `${(sectionHeight - renderedHeight) / 2}px`,
    right: 'auto',
    bottom: 'auto'
  });
  // На мобильных изображение занимает ту же область, что и метки, без обрезки object-fit.
  const mapBounds = window.matchMedia('(max-width: 800px)').matches
    ? { width: `${renderedWidth}px`, height: `${renderedHeight}px`, left: `${(sectionWidth - renderedWidth) / 2}px`, top: `${(sectionHeight - renderedHeight) / 2}px`, right: 'auto', bottom: 'auto' }
    : { width: '', height: '', left: '', top: '', right: '', bottom: '' };
  Object.assign(choiceMap.style, mapBounds);
}

function hideChoiceTooltip() {
  choiceTooltip.hidden = true;
  choiceTooltip.setAttribute('aria-hidden', 'true');
}
function showChoiceTooltip(object) {
  if (!object?.filled || objectDialog.open) return;
  choiceTooltip.querySelector('[data-tooltip-title]').textContent = `Дом ${object.number}`;
  const status = choiceTooltip.querySelector('[data-tooltip-status]');
  status.textContent = objectStatusLabels[object.status];
  status.dataset.status = object.status;
  choiceTooltip.querySelector('[data-tooltip-area]').textContent = `${object.area} кв.м`;
  choiceTooltip.querySelector('[data-tooltip-price]').textContent = `${moneyFormat.format(object.price)} рублей`;
  const image = choiceTooltip.querySelector('[data-tooltip-photo]');
  image.src = object.photos[0];
  image.alt = `Фасад дома ${object.number}`;
  const specs = choiceTooltip.querySelector('[data-tooltip-specs]');
  specs.replaceChildren();
  [`${object.floors} этаж`, `${object.bedrooms} спальни`, `${object.bathrooms} санузла`, `${object.plot} соток участок`].forEach(text => {
    const item = document.createElement('li');
    item.textContent = text;
    specs.append(item);
  });
  choiceTooltip.querySelector('[data-tooltip-description]').textContent = object.description;
  choiceTooltip.hidden = false;
  choiceTooltip.setAttribute('aria-hidden', 'false');
  const anchor = choiceSection.querySelector(`[data-object="${object.id}"]`).getBoundingClientRect();
  const bounds = choiceTooltip.getBoundingClientRect();
  let left = anchor.right + 12;
  if (left + bounds.width > window.innerWidth - 12) left = anchor.left - bounds.width - 12;
  left = Math.max(12, Math.min(left, window.innerWidth - bounds.width - 12));
  const top = Math.max(12, Math.min(anchor.top, window.innerHeight - bounds.height - 12));
  choiceTooltip.style.left = `${Math.round(left)}px`;
  choiceTooltip.style.top = `${Math.round(top)}px`;
}
let choiceObjectsLoading = false;
async function requestChoiceObjects(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Objects request failed: ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.objects)) throw new Error('Objects response is invalid');
  return data.objects;
}
async function loadChoiceObjects() {
  if (choiceObjectsLoading) return;
  choiceObjectsLoading = true;
  try {
    let objects;
    try {
      objects = await requestChoiceObjects('/api/objects');
    } catch {
      // Статический хостинг не запускает Node API: используем опубликованный снимок данных.
      objects = await requestChoiceObjects('assets/objects.json');
    }
    objectMap.clear();
    objects.forEach(object => objectMap.set(object.id, object));
    choiceSection.querySelectorAll('.choice-pin').forEach(pin => {
      const object = objectMap.get(pin.dataset.object);
      if (!object) return;
      pin.style.setProperty('--x', `${object.x}%`);
      pin.style.setProperty('--y', `${object.y}%`);
      pin.textContent = object.filled ? String(object.number) : '';
      pin.dataset.status = object.filled ? object.status : 'empty';
      pin.disabled = !object.filled;
      pin.setAttribute('aria-label', object.filled ? `Дом ${object.number}, ${objectStatusLabels[object.status]}` : 'Участок пока не заполнен');
    });
    positionChoicePins();
  } catch (error) {
    console.warn('Не удалось обновить объекты на генплане.', error);
  } finally {
    choiceObjectsLoading = false;
  }
}
document.querySelectorAll('.choice-pin').forEach(pin => {
  pin.addEventListener('click', () => openObject(pin.dataset.object));
  pin.addEventListener('pointerenter', () => showChoiceTooltip(objectMap.get(pin.dataset.object)));
  pin.addEventListener('pointerleave', hideChoiceTooltip);
  pin.addEventListener('focus', () => showChoiceTooltip(objectMap.get(pin.dataset.object)));
  pin.addEventListener('blur', hideChoiceTooltip);
});
window.addEventListener('scroll', hideChoiceTooltip, { passive: true });
window.addEventListener('resize', hideChoiceTooltip);
if ('BroadcastChannel' in window) {
  const objectsChannel = new BroadcastChannel('a-first-objects');
  objectsChannel.addEventListener('message', () => loadChoiceObjects());
}
window.addEventListener('focus', loadChoiceObjects);
window.setInterval(loadChoiceObjects, 30000);
loadChoiceObjects();
objectDialog.querySelector('.object-close').addEventListener('click', () => objectDialog.close());
objectDialog.addEventListener('close', () => {
  window.scrollTo({ top: objectDialogScrollY, behavior: 'instant' });
  updatePromoScenes();
});
objectDialog.addEventListener('click', event => {
  if (event.target === objectDialog) objectDialog.close();
});

// Галерея из 26 рендеров: следующий кадр загружается перед мягким перекрёстным затуханием.
const galleryStage = document.querySelector('.gallery-stage');
const gallerySlideNumbers = Array.from({ length: 28 }, (_, index) => String(index + 1).padStart(2, '0'))
  .filter(number => !['03', '04'].includes(number));
const gallerySlides = gallerySlideNumbers.map(number => ({
  src: `assets/gallery-interior${number}.webp`,
  srcset: `assets/gallery-interior${number}-960.webp 960w, assets/gallery-interior${number}.webp 1800w`,
  alt: `Интерьер дома А‑Первый, кадр ${Number(number)}`
}));
const galleryCounter = document.querySelector('.gallery-counter');
const galleryPrev = document.querySelector('[data-gallery-prev]');
const galleryNext = document.querySelector('[data-gallery-next]');
let galleryCurrentImage = galleryStage.querySelector('.gallery-image.is-active');
let galleryNextImage = galleryCurrentImage.cloneNode(false);
galleryNextImage.classList.remove('is-active');
galleryNextImage.alt = '';
galleryNextImage.setAttribute('aria-hidden', 'true');
galleryStage.append(galleryNextImage);
let galleryIndex = 0;
let galleryLoadId = 0;
let galleryPointerStart = null;

function showGallerySlide(nextIndex) {
  const index = (nextIndex + gallerySlides.length) % gallerySlides.length;
  if (index === galleryIndex) return;
  galleryIndex = index;
  const activeSlide = gallerySlides[galleryIndex];
  const loadId = ++galleryLoadId;
  galleryCounter.value = `${String(galleryIndex + 1).padStart(2, '0')} / ${String(gallerySlides.length).padStart(2, '0')}`;
  galleryStage.setAttribute('aria-label', `Интерьеры домов, слайд ${galleryIndex + 1} из ${gallerySlides.length}`);
  const preload = new Image();
  preload.srcset = activeSlide.srcset;
  preload.sizes = galleryCurrentImage.sizes;
  preload.src = activeSlide.src;
  preload.onload = () => {
    if (loadId !== galleryLoadId) return;
    galleryNextImage.srcset = activeSlide.srcset;
    galleryNextImage.src = activeSlide.src;
    galleryNextImage.alt = activeSlide.alt;
    galleryNextImage.removeAttribute('aria-hidden');
    galleryCurrentImage.setAttribute('aria-hidden', 'true');
    galleryNextImage.classList.add('is-active');
    galleryCurrentImage.classList.remove('is-active');
    [galleryCurrentImage, galleryNextImage] = [galleryNextImage, galleryCurrentImage];
  };
}

// Автопрокрутка только на видимой галерее; ручное управление сбрасывает таймер.
let galleryAutoplayTimer = 0;
let galleryAutoplayPaused = false;
let galleryInView = false;

function stopGalleryAutoplay() {
  window.clearInterval(galleryAutoplayTimer);
  galleryAutoplayTimer = 0;
}

function startGalleryAutoplay() {
  if (galleryAutoplayTimer || galleryAutoplayPaused || !galleryInView || document.hidden || promoReducedMotion.matches) return;
  galleryAutoplayTimer = window.setInterval(() => showGallerySlide(galleryIndex + 1), 5000);
}

function restartGalleryAutoplay() {
  stopGalleryAutoplay();
  startGalleryAutoplay();
}

function showGalleryManualSlide(direction) {
  showGallerySlide(galleryIndex + direction);
  restartGalleryAutoplay();
}

galleryPrev.addEventListener('click', () => showGalleryManualSlide(-1));
galleryNext.addEventListener('click', () => showGalleryManualSlide(1));
galleryStage.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  showGalleryManualSlide(event.key === 'ArrowRight' ? 1 : -1);
});
galleryStage.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  galleryPointerStart = { id: event.pointerId, x: event.clientX };
});
galleryStage.addEventListener('pointerup', event => {
  if (!galleryPointerStart || galleryPointerStart.id !== event.pointerId) return;
  const distance = event.clientX - galleryPointerStart.x;
  galleryPointerStart = null;
  if (Math.abs(distance) >= 45) showGalleryManualSlide(distance < 0 ? 1 : -1);
});
galleryStage.addEventListener('pointercancel', () => { galleryPointerStart = null; });
galleryStage.addEventListener('pointerenter', () => {
  galleryAutoplayPaused = true;
  stopGalleryAutoplay();
});
galleryStage.addEventListener('pointerleave', () => {
  galleryAutoplayPaused = false;
  startGalleryAutoplay();
});
galleryStage.addEventListener('focusin', () => {
  galleryAutoplayPaused = true;
  stopGalleryAutoplay();
});
galleryStage.addEventListener('focusout', event => {
  if (event.relatedTarget && galleryStage.contains(event.relatedTarget)) return;
  galleryAutoplayPaused = false;
  startGalleryAutoplay();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopGalleryAutoplay();
  else startGalleryAutoplay();
});
const galleryAutoplayObserver = new IntersectionObserver(entries => {
  galleryInView = entries[0].isIntersecting;
  if (galleryInView) startGalleryAutoplay();
  else stopGalleryAutoplay();
}, { threshold: .25 });
galleryAutoplayObserver.observe(galleryStage);

// Фотографии готовых домов: три кадра в каждой карточке, без автопрокрутки.
document.querySelectorAll('.ready-card:not(.ready-banner)').forEach(card => {
  const title = card.querySelector('.ready-info h3');
  const price = card.querySelector('.ready-price');
  const model = title.textContent.match(/\d+/)?.[0];
  const stage = card.querySelector('.ready-photo');
  const firstImage = stage.querySelector('img');
  const images = [firstImage];
  firstImage.classList.add('ready-slide', 'is-active');
  firstImage.alt = `Дом ${model} м², фотография 1`;

  for (let index = 1; index < 3; index += 1) {
    const image = document.createElement('img');
    image.className = 'ready-slide';
    image.src = `assets/ready-house-${model}-${index + 1}.webp`;
    image.alt = `Дом ${model} м², фотография ${index + 1}`;
    image.width = 640;
    image.height = 478;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.setAttribute('aria-hidden', 'true');
    images.push(image);
    stage.append(image);
  }

  const controls = document.createElement('div');
  controls.className = 'ready-slider-controls';
  controls.innerHTML = images.map((image, index) => `
    <button type="button" class="ready-slider-dot${index === 0 ? ' is-active' : ''}" data-ready-slide="${index}" aria-label="Фотография ${index + 1} дома ${model} м²" aria-pressed="${index === 0}"><span aria-hidden="true"></span></button>`).join('');
  stage.append(controls);
  const overlay = document.createElement('div');
  overlay.className = 'ready-photo-overlay';
  overlay.append(title, price);
  stage.append(overlay);
  stage.tabIndex = 0;
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-roledescription', 'карусель');
  stage.setAttribute('aria-label', `Фотографии дома ${model} м², слайд 1 из 3`);

  let activeIndex = 0;
  let pointerStart = null;
  const showSlide = nextIndex => {
    activeIndex = (nextIndex + images.length) % images.length;
    images.forEach((image, index) => {
      const active = index === activeIndex;
      image.classList.toggle('is-active', active);
      if (active) image.removeAttribute('aria-hidden');
      else image.setAttribute('aria-hidden', 'true');
    });
    controls.querySelectorAll('[data-ready-slide]').forEach((button, index) => {
      const active = index === activeIndex;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    stage.setAttribute('aria-label', `Фотографии дома ${model} м², слайд ${activeIndex + 1} из 3`);
  };

  controls.querySelectorAll('[data-ready-slide]').forEach(button => {
    button.addEventListener('click', () => showSlide(Number(button.dataset.readySlide)));
  });
  stage.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showSlide(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
  });
  stage.addEventListener('pointerdown', event => {
    if (event.target.closest('button') || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointerStart = { id: event.pointerId, x: event.clientX };
  });
  stage.addEventListener('pointerup', event => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const distance = event.clientX - pointerStart.x;
    pointerStart = null;
    if (Math.abs(distance) >= 40) showSlide(activeIndex + (distance < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { pointerStart = null; });
});

// Открытая форма в секции «Заявка»: живая валидация и заявка в WhatsApp.
const requestForm = document.querySelector('.request-form');
const requestName = requestForm.elements.name;
const requestPhone = requestForm.elements.phone;
const requestDate = requestForm.elements.date;
const requestTime = requestForm.elements.time;
const requestLink = requestForm.querySelector('.request-whatsapp');
const requestNow = new Date();
requestNow.setMinutes(requestNow.getMinutes() - requestNow.getTimezoneOffset());
const requestToday = requestNow.toISOString().slice(0, 10);
requestDate.min = requestToday;
let requestSubmitted = false;

function showRequestError(field, message) {
  field.setAttribute('aria-invalid', String(Boolean(message)));
  document.getElementById(field.getAttribute('aria-describedby')).textContent = message;
}
function validateRequestField(field) {
  const value = field.value.trim();
  let error = '';
  if (field === requestName) {
    if (value.length < 2 || !/\p{L}/u.test(value)) error = 'Введите имя (не менее 2 букв).';
  } else if (field === requestPhone) {
    const digits = value.replace(/\D/g, '');
    if (!/^\+?[\d\s().-]+$/.test(value) || digits.length < 10 || digits.length > 15) error = 'Введите номер телефона из 10–15 цифр.';
  } else if (field === requestDate) {
    if (!value) error = 'Выберите дату просмотра.';
    else if (value < requestToday) error = 'Дата не может быть в прошлом.';
  } else if (field === requestTime) {
    if (!value) error = 'Выберите время просмотра.';
    else if (value < '09:00' || value > '20:00') error = 'Выберите время с 09:00 до 20:00.';
  }
  showRequestError(field, error);
  return error;
}
const requestFields = [requestName, requestPhone, requestDate, requestTime];
requestForm.addEventListener('input', event => {
  if (!requestFields.includes(event.target)) return;
  requestLink.hidden = true;
  requestLink.removeAttribute('href');
  if (event.target.value.trim() || requestSubmitted || event.target.getAttribute('aria-invalid') === 'true') validateRequestField(event.target);
  else showRequestError(event.target, '');
});
requestForm.addEventListener('focusout', event => {
  if (requestFields.includes(event.target)) validateRequestField(event.target);
});
requestForm.addEventListener('submit', event => {
  event.preventDefault();
  requestSubmitted = true;
  const errors = requestFields.map(validateRequestField);
  const firstError = errors.findIndex(Boolean);
  if (firstError !== -1) {
    requestFields[firstError].focus();
    return;
  }
  const date = new Date(`${requestDate.value}T00:00:00`).toLocaleDateString('ru-RU');
  const lines = [
    'Здравствуйте! Записаться на приватный просмотр.',
    `Имя: ${requestName.value.trim()}`,
    `Телефон: ${requestPhone.value.trim()}`,
    `Дата просмотра: ${date}`,
    `Время просмотра: ${requestTime.value}`
  ];
  requestLink.href = `https://wa.me/79647272848?text=${encodeURIComponent(lines.join('\n'))}`;
  requestLink.hidden = false;
  requestLink.focus();
});

// Живая валидация и подготовка заявки в WhatsApp.
const contactDialog = document.querySelector('.contact-dialog');
const contactHouse = contactDialog.querySelector('.contact-house');
const contactCall = contactDialog.querySelector('.contact-call');
const bookingForm = contactDialog.querySelector('.booking-form');
const bookingName = bookingForm.elements.name;
const bookingPhone = bookingForm.elements.phone;
const bookingConsent = bookingForm.elements.consent;
const bookingDate = bookingForm.elements.date;
const bookingTime = bookingForm.elements.time;
const bookingLink = contactDialog.querySelector('.booking-whatsapp');
const localNow = new Date();
localNow.setMinutes(localNow.getMinutes() - localNow.getTimezoneOffset());
const today = localNow.toISOString().slice(0, 10);
bookingDate.min = today;
let bookingSubmitted = false;

function showBookingError(field, message) {
  field.setAttribute('aria-invalid', String(Boolean(message)));
  const errorId = field.getAttribute('aria-describedby');
  if (errorId) document.getElementById(errorId).textContent = message;
}

function validateBookingField(field) {
  const value = field.value.trim();
  let error = '';
  if (field === bookingName) {
    if (value.length < 2 || !/\p{L}/u.test(value)) error = 'Введите имя (не менее 2 букв).';
  } else if (field === bookingPhone) {
    const digits = value.replace(/\D/g, '');
    if (!/^\+?[\d\s().-]+$/.test(value) || digits.length < 10 || digits.length > 15) error = 'Введите номер телефона из 10–15 цифр.';
  } else if (field === bookingDate && !field.closest('[hidden]')) {
    if (!value) error = 'Выберите дату просмотра.';
    else if (value < today) error = 'Дата не может быть в прошлом.';
  } else if (field === bookingTime && !field.closest('[hidden]')) {
    if (!value) error = 'Выберите время просмотра.';
    else if (value < '09:00' || value > '20:00') error = 'Выберите время с 09:00 до 20:00.';
  } else if (field === bookingConsent && !field.checked) {
    error = 'Подтвердите согласие на обработку персональных данных.';
  }
  showBookingError(field, error);
  return error;
}

function resetBookingFeedback() {
  [bookingName, bookingPhone, bookingConsent, bookingDate, bookingTime].forEach(field => showBookingError(field, ''));
  bookingLink.hidden = true;
  bookingLink.removeAttribute('href');
  bookingSubmitted = false;
}

function openContact(trigger) {
  const title = trigger.dataset.contact;
  const isViewing = title === 'Записать на просмотр' || title === 'Записаться на онлайн-показ';
  contactDialog.querySelector('#contact-title').textContent = title === 'Подобрать дом'
    ? 'Подобрать дом в коттеджном посёлке А‑Первый'
    : title;
  contactHouse.textContent = trigger.dataset.house || '';
  contactHouse.hidden = !trigger.dataset.house;
  contactCall.hidden = true;
  bookingForm.hidden = false;
  bookingForm.reset();
  resetBookingFeedback();
  contactDialog.querySelectorAll('.booking-date, .booking-time').forEach(field => { field.hidden = !isViewing; });
  bookingDate.required = isViewing;
  bookingTime.required = isViewing;
  if (!contactDialog.open) contactDialog.showModal();
  bookingName.focus();
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-contact]');
  if (!trigger) return;
  openContact(trigger);
});

bookingForm.addEventListener('input', event => {
  if (![bookingName, bookingPhone, bookingConsent, bookingDate, bookingTime].includes(event.target)) return;
  bookingLink.hidden = true;
  bookingLink.removeAttribute('href');
  if (event.target.value.trim() || bookingSubmitted || event.target.getAttribute('aria-invalid') === 'true') validateBookingField(event.target);
  else showBookingError(event.target, '');
});
bookingForm.addEventListener('focusout', event => {
  if ([bookingName, bookingPhone, bookingConsent, bookingDate, bookingTime].includes(event.target)) validateBookingField(event.target);
});
bookingForm.addEventListener('submit', event => {
  event.preventDefault();
  bookingSubmitted = true;
  const fields = [bookingName, bookingPhone, bookingConsent];
  if (!bookingDate.closest('[hidden]')) fields.push(bookingDate, bookingTime);
  const errors = fields.map(validateBookingField);
  const firstError = errors.findIndex(Boolean);
  if (firstError !== -1) {
    fields[firstError].focus();
    return;
  }

  const title = contactDialog.querySelector('#contact-title').textContent;
  const lines = [
    `Здравствуйте! ${title}.`,
    contactHouse.textContent,
    `Имя: ${bookingName.value.trim()}`,
    `Телефон: ${bookingPhone.value.trim()}`
  ];
  if (!bookingDate.closest('[hidden]')) {
    const date = new Date(`${bookingDate.value}T00:00:00`).toLocaleDateString('ru-RU');
    lines.push(`Дата просмотра: ${date}`, `Время просмотра: ${bookingTime.value}`);
  }
  const waHref = `https://wa.me/79647272848?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
  bookingLink.href = waHref;
  window.open(waHref, '_blank', 'noopener');
  window.location.assign('thanks.html');
});
contactDialog.addEventListener('click', event => {
  if (event.target !== contactDialog) return;
  const bounds = contactDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) contactDialog.close();
});

// Плюсы на доме переключают описание архитектурных особенностей.
const houseFeatureButtons = [...document.querySelectorAll('.house-hotspot')];
const houseFeatureTitle = document.querySelector('[data-house-feature-title]');
const houseFeatureText = document.querySelector('[data-house-feature-text]');
const houseFeatures = {
  heating: {
    title: 'Тёплый водяной пол',
    text: 'По всему первому этажу, водяной подогрев лестницы и санузла второго этажа. Зимой тепло — летом прохладно!'
  },
  windows: {
    title: 'Панорамное остекление',
    text: 'Большие окна наполняют гостиную естественным светом и открывают вид на собственный участок.'
  },
  facade: {
    title: 'Кирпичный фасад',
    text: 'Тёмный кирпич подчёркивает лаконичную архитектуру дома и гармонично сочетается с панорамным остеклением.'
  },
  foundation: {
    title: 'Свайный фундамент',
    text: 'Свайное основание формирует надёжную опору дома и позволяет сохранить естественный рельеф участка.'
  }
};
houseFeatureButtons.forEach(button => {
  button.addEventListener('click', () => {
    const feature = houseFeatures[button.dataset.houseFeature];
    if (!feature) return;
    houseFeatureButtons.forEach(item => {
      const active = item === button;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    houseFeatureTitle.textContent = feature.title;
    houseFeatureText.textContent = feature.text;
  });
});

// Каскадное появление секции при входе в область просмотра и при обратном скролле.
const aboutHouseSection = document.querySelector('.about-house');
if (!promoReducedMotion.matches) {
  document.body.classList.add('house-reveal-ready');
  const aboutHouseObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-house-visible', entry.isIntersecting));
  }, { threshold: .14, rootMargin: '0px 0px -6% 0px' });
  aboutHouseObserver.observe(aboutHouseSection);
}

// Пошаговое появление текста по словам; класс снимается при обратном скролле.
if (!promoReducedMotion.matches) {
  document.querySelectorAll('[data-reveal]').forEach(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.textContent.trim()) nodes.push(walker.currentNode);
    let wordIndex = 0;
    nodes.forEach(node => {
      const fragment = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          fragment.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement('span');
          span.className = 'reveal-word';
          span.style.setProperty('--word-index', Math.min(wordIndex++, 24));
          span.textContent = part;
          fragment.appendChild(span);
        }
      });
      node.replaceWith(fragment);
    });
  });
  document.body.classList.add('reveal-ready');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-visible', entry.isIntersecting));
  }, { threshold: .08, rootMargin: '0px 0px -7% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(element => revealObserver.observe(element));
}

// Параллакс промо-баннера: изображение движется вниз с небольшим запасом масштаба.
const paralaxImages = document.getElementsByClassName('paralax');
if (!promoReducedMotion.matches && paralaxImages.length && typeof simpleParallax === 'function') {
  new simpleParallax(paralaxImages, {
    delay: .1,
    orientation: 'down',
    scale: 1.15
  });
}

// Первичная инициализация после загрузки размеров изображений и шрифтов.
measurePromoScenes();
window.addEventListener('load', measurePromoScenes, { once: true });
if (document.fonts?.ready) document.fonts.ready.then(measurePromoScenes);


// Слайд-панель «Что есть рядом?»: данные и расчёт расстояний как на index.html.
const nearbyTrigger = document.querySelector('.location-nearby-trigger');
const nearbyPanel = document.querySelector('.nearby-panel');
const nearbyBackdrop = document.querySelector('.nearby-backdrop');
const nearbyClose = document.querySelector('.nearby-close');
const nearbyTabs = [...document.querySelectorAll('[data-nearby-tab]')];
const nearbyResults = document.querySelector('.nearby-results');
const nearbyShopRadiusKm = 5;
const nearbyCategoryNames = {
  shop: 'Магазины',
  pharmacy: 'Аптеки',
  hospital: 'Здравоохранение',
  kinder: 'Детские сады',
  school: 'Школы',
  zoo: 'Природа и парки',
  alpaca: 'Природа и парки',
  horse: 'Конные клубы',
  ski: 'Активный отдых',
  food: 'Рестораны',
  kart: 'Активный отдых'
};
let nearbyActiveGroup = 'social';
let nearbyCloseTimer = 0;

function nearbyDistance(point) {
  const [lon1, lat1] = infrastructureLocation;
  const [lon2, lat2] = point.coordinates;
  const radians = value => value * Math.PI / 180;
  const x = radians(lon2 - lon1) * Math.cos(radians((lat1 + lat2) / 2));
  const y = radians(lat2 - lat1);
  const straightKm = Math.sqrt(x * x + y * y) * 6371;
  const roadKm = straightKm * 1.25;
  const minutes = Math.max(5, Math.round((roadKm / 35 * 60) / 5) * 5);
  return { km: roadKm < 10 ? roadKm.toFixed(1) : String(Math.round(roadKm)), minutes, straightKm };
}

function nearbyPointData(group) {
  return infrastructurePoints[group].map(point => ({ ...point, ...nearbyDistance(point) }))
    .filter(point => point.category !== 'shop' || point.straightKm <= nearbyShopRadiusKm);
}

function nearbyPointIcon(category) {
  const icon = document.createElement('span');
  icon.className = 'nearby-point-icon';
  icon.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `assets/infrastructure-icons.svg#${category}`);
  svg.append(use);
  icon.append(svg);
  return icon;
}

function renderNearby() {
  const points = nearbyPointData(nearbyActiveGroup);
  const groups = new Map();
  points.forEach(point => {
    const categoryName = nearbyCategoryNames[point.category];
    if (!groups.has(categoryName)) groups.set(categoryName, []);
    groups.get(categoryName).push(point);
  });
  nearbyResults.replaceChildren();

  if (!groups.size) {
    const empty = document.createElement('p');
    empty.className = 'nearby-empty';
    empty.textContent = 'В выбранном радиусе объекты не найдены.';
    nearbyResults.append(empty);
    return;
  }

  groups.forEach((categoryPoints, categoryName) => {
    const section = document.createElement('section');
    section.className = 'nearby-group';
    const heading = document.createElement('h3');
    heading.textContent = categoryName;
    const list = document.createElement('ul');
    list.className = 'nearby-list';

    categoryPoints.forEach(point => {
      const item = document.createElement('li');
      item.className = 'nearby-point';
      const name = document.createElement('span');
      name.className = 'nearby-point-name';
      name.textContent = point.name;
      const meta = document.createElement('span');
      meta.className = 'nearby-point-meta';
      meta.textContent = `${point.km} км | ${point.minutes} мин`;
      item.append(nearbyPointIcon(point.category), name, meta);
      list.append(item);
    });
    section.append(heading, list);
    nearbyResults.append(section);
  });
}

function selectNearbyTab(button, moveFocus = false) {
  nearbyActiveGroup = button.dataset.nearbyTab;
  nearbyTabs.forEach(tab => {
    const active = tab === button;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  nearbyResults.setAttribute('aria-labelledby', button.id);
  renderNearby();
  nearbyResults.scrollTop = 0;
  if (moveFocus) button.focus();
}

function openNearbyPanel() {
  window.clearTimeout(nearbyCloseTimer);
  nearbyPanel.hidden = false;
  nearbyBackdrop.hidden = false;
  nearbyTrigger.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => nearbyPanel.classList.add('is-open'));
  nearbyClose.focus();
}

function closeNearbyPanel() {
  nearbyPanel.classList.remove('is-open');
  nearbyBackdrop.hidden = true;
  nearbyTrigger.setAttribute('aria-expanded', 'false');
  nearbyCloseTimer = window.setTimeout(() => {
    nearbyPanel.hidden = true;
    nearbyTrigger.focus();
  }, promoReducedMotion.matches ? 0 : 280);
}

nearbyTrigger.addEventListener('click', openNearbyPanel);
nearbyClose.addEventListener('click', closeNearbyPanel);
nearbyBackdrop.addEventListener('click', closeNearbyPanel);
nearbyTabs.forEach(button => button.addEventListener('click', () => selectNearbyTab(button)));
document.querySelector('.nearby-tabs').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const current = nearbyTabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? nearbyTabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + nearbyTabs.length) % nearbyTabs.length;
  selectNearbyTab(nearbyTabs[next], true);
});
nearbyPanel.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = [nearbyClose, ...nearbyTabs.filter(tab => tab.tabIndex === 0)];
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !nearbyPanel.hidden) closeNearbyPanel();
});
renderNearby();

// На телефоне карта и слой меток перемещаются и масштабируются синхронно.
(() => {
  const mobile = window.matchMedia('(max-width: 800px)');
  const controls = document.createElement('div');
  controls.className = 'choice-controls';
  controls.innerHTML = '<span class="choice-drag-hint" aria-hidden="true">↔</span><button type="button" data-zoom="out" aria-label="Уменьшить карту">−</button><button type="button" data-zoom="in" aria-label="Увеличить карту">+</button>';
  choiceSection.append(controls);
  let zoom = 1, offset = 0, startX = 0, startOffset = 0, dragging = false, moved = false, pointerId = null;
  const render = () => {
    if (!mobile.matches) { choiceMap.style.transform = ''; choicePins.style.transform = ''; return; }
    const width = parseFloat(choicePins.style.width) || choiceSection.clientWidth;
    const limit = Math.max(0, (width * zoom - choiceSection.clientWidth) / 2);
    offset = Math.max(-limit, Math.min(limit, offset));
    const transform = `translateX(${offset}px) scale(${zoom})`;
    choiceMap.style.transform = transform;
    choicePins.style.transform = transform;
    controls.querySelector('[data-zoom="out"]').disabled = zoom <= 1;
    controls.querySelector('[data-zoom="in"]').disabled = zoom >= 2;
  };
  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    zoom = Math.max(1, Math.min(2, zoom + (button.dataset.zoom === 'in' ? .25 : -.25)));
    render();
  });
  choiceMap.addEventListener('dragstart', event => event.preventDefault());
  choiceSection.addEventListener('pointerdown', event => {
    if (!mobile.matches || event.button !== 0 || event.target.closest('.choice-controls')) return;
    dragging = true; moved = false; pointerId = event.pointerId;
    startX = event.clientX; startOffset = offset;
  });
  choiceSection.addEventListener('pointermove', event => {
    if (!dragging || event.pointerId !== pointerId) return;
    const delta = event.clientX - startX;
    if (!moved && Math.abs(delta) < 6) return;
    if (!moved) { moved = true; choiceSection.setPointerCapture(event.pointerId); }
    offset = startOffset + delta;
    render();
  });
  ['pointerup', 'pointercancel'].forEach(type => choiceSection.addEventListener(type, event => {
    if (event.pointerId === pointerId) { dragging = false; pointerId = null; }
  }));
  choiceSection.addEventListener('click', event => {
    if (moved) { event.preventDefault(); event.stopPropagation(); moved = false; }
  }, true);
  window.addEventListener('resize', render);
  render();
})();

// Предложение показывается один раз в браузере посетителя.
(() => {
  const dialog = document.querySelector('.offer-dialog');
  const form = dialog.querySelector('.offer-form');
  const fields = [form.elements.name, form.elements.phone, form.elements.consent];
  const link = dialog.querySelector('.offer-whatsapp');
  const key = 'afirst-year-end-offer-shown';
  let shown = false, pending = false;
  try { shown = localStorage.getItem(key) === '1'; } catch { /* Хранилище может быть отключено. */ }
  function show() {
    if (shown) return;
    if (document.querySelector('dialog[open]')) { pending = true; return; }
    dialog.showModal();
    shown = true; pending = false;
    try { localStorage.setItem(key, '1'); } catch { /* В этой вкладке повторного показа не будет. */ }
  }
  window.setTimeout(show, 15000);
  document.addEventListener('mouseout', event => {
    if (event.clientY <= 0 && !event.relatedTarget) show();
  });
  document.addEventListener('close', event => {
    if (pending && event.target !== dialog) window.setTimeout(show, 0);
  }, true);
  dialog.querySelector('.offer-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  function validate(field) {
    const value = field.value.trim();
    let error = '';
    if (field === fields[0] && (value.length < 2 || !/\p{L}/u.test(value))) error = 'Введите имя (не менее 2 букв).';
    if (field === fields[1] && (!/^\+?[\d\s().-]+$/.test(value) || value.replace(/\D/g, '').length < 10 || value.replace(/\D/g, '').length > 15)) error = 'Введите номер телефона из 10–15 цифр.';
    if (field === fields[2] && !field.checked) error = 'Подтвердите согласие на обработку персональных данных.';
    field.setAttribute('aria-invalid', String(Boolean(error)));
    document.getElementById(field.getAttribute('aria-describedby')).textContent = error;
    return error;
  }
  form.addEventListener('input', event => {
    if (!fields.includes(event.target)) return;
    link.hidden = true;
    if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const errors = fields.map(validate), first = errors.findIndex(Boolean);
    if (first !== -1) { fields[first].focus(); return; }
    const message = `Здравствуйте! Хочу узнать условия акции «Выгода до 1 200 000 ₽ до конца года».\nИмя: ${fields[0].value.trim()}\nТелефон: ${fields[1].value.trim()}`;
    link.href = `https://wa.me/79647272848?text=${encodeURIComponent(message)}`;
    link.hidden = false;
    link.focus();
  });
})();
