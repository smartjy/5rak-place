'use strict';

// Each scene decodes its own sheets. Keep the shared oasis set and at most
// one later illustrated area. The offline build supplies the same asset keys.
const bg = Object.create(null);
const images = new Map();
const cutouts = new WeakMap();
const fieldAssets = () => [
  region().image,
  region().sheet,
  'rewards',
  'oasis-relics',
  'quicksand',
];
const sharedAssets = ['oasis-party', 'oasis-equipment'];

function prepareFrame(image, box, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(2 * width);
  canvas.height = Math.ceil(2 * height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, ...box, 0, 0, canvas.width, canvas.height);
  cutouts.set(box, canvas);
}

function prepareSheet(name, image) {
  switch (name) {
    case 'rewards':
      for (const [box, width, height] of rewardFrames) prepareFrame(image, box, width, height);
      break;
    case 'quicksand':
      for (const box of pitFrames) prepareFrame(image, box, PIT_WIDTH, PIT_HEIGHT);
      break;
    case 'oasis-bestiary':
    case 'canyon-beasts':
    case 'ruins-beasts':
    case 'temple-beasts':
      for (const [kind, frames] of Object.entries(desertFrames[name])) {
        for (const frame of frames) {
          const { w, h } = monsterSize(kind, frame);
          prepareFrame(image, frame, w, h);
        }
      }
      break;
    case 'oasis-party':
      for (const poses of oasisHeroes)
        for (const box of poses) prepareFrame(image, box, (55 * box[2]) / box[3], 55);
      break;
    case 'oasis-equipment':
      oasisGear.forEach((box, i) =>
        prepareFrame(image, box, gearLengths[i], (gearLengths[i] * box[3]) / box[2]),
      );
      break;
    case 'oasis-relics':
      for (const box of oasisLedges) prepareFrame(image, box, 149, 23);
      prepareFrame(image, oasisGate, 80, 87);
      break;
  }
}

function drawCutout(box, x, y, w, h) {
  g.drawImage(cutouts.get(box), x, y, w, h);
}

function loadImage(name) {
  if (images.has(name)) return images.get(name);
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  img.src = window.WAN_ART?.[name] || 'art/' + name + '.webp?v=20261226';
  const ready = img
    .decode()
    .then(() => {
      if (images.get(name) !== ready) return;
      prepareSheet(name, img);
      bg[name] = img;
      if (name === 'oasis-panorama') bg.desert = img;
    })
    .catch((error) => {
      if (images.get(name) === ready) images.delete(name);
      throw error;
    });
  images.set(name, ready);
  return ready;
}

function warm(names) {
  for (const name of names) loadImage(name).catch(() => {}); // Visible scenes retry and report failures.
}

let activeKey = '',
  readyToPlay = false,
  loadingTimer;
let panorama,
  panRange = 0,
  lastPan = NaN;
function setPanorama(img) {
  const width =
    scene !== 'hill' ? W : Math.max(W, Math.round((H * img.naturalWidth) / img.naturalHeight));
  panorama = img;
  panRange = ((width - W) / width) * 100;
  lastPan = NaN;
  img.style.width = (width / W) * 100 + '%';
  $('scenery').replaceChildren(img);
  positionPanorama();
}
function positionPanorama() {
  if (lastPan === cam || !panorama) return;
  lastPan = cam;
  panorama.style.transform = 'translate3d(' + (-cam / (FIELD - W)) * panRange + '%,0,0)';
}

function syncScene() {
  const key = scene + '-' + profile.stage;
  if (key === activeKey) return;
  activeKey = key;
  readyToPlay = false;
  window.FiveRak?.play?.pause(true);
  clearTimeout(loadingTimer);
  $('loading').hidden = true;
  const area = region();
  const theme = scene === 'hill' ? area.image : 'oasis-' + scene;
  const required = [
    ...sharedAssets,
    ...(scene === 'lobby' ? [theme] : scene === 'gate' ? [theme, area.sheet] : fieldAssets()),
  ];
  for (const other of desertStages) {
    if (other === area) continue;
    for (const old of [other.image, other.sheet]) {
      images.delete(old);
      delete bg[old];
    }
  }
  const finish = () => {
    if (key !== activeKey) return;
    clearTimeout(loadingTimer);
    $('loading').hidden = true;
    setPanorama(bg[theme]);
    readyToPlay = true;
    window.FiveRak?.play?.pause(!!modal);
    resetTiming();
    wake();
    if (scene === 'lobby' && profile.hero >= 0) warm(fieldAssets());
  };
  if (required.every((name) => bg[name])) {
    finish();
    return;
  }
  loadingTimer = setTimeout(() => {
    $('loadingText').textContent = '풍경을 불러오는 중…';
    $('retry').hidden = true;
    $('loading').hidden = false;
  }, 150);
  Promise.all(required.map(loadImage))
    .then(finish)
    .catch((error) => {
      if (key !== activeKey) return;
      clearTimeout(loadingTimer);
      $('loadingText').textContent = '그림을 불러오지 못했어요.';
      $('retry').hidden = false;
      $('loading').hidden = false;
      console.error(error);
    });
}
document.getElementById('retry').onclick = () => {
  activeKey = '';
  syncScene();
};

// Use CSS pixels and screen density, not the largest sheet's resolution.
// One-way changes during combat avoid oscillating allocations on slow devices.
let viewWidth = 960,
  cropX = 0,
  renderScale = 1,
  slowFrames = 0,
  trackedFrames = 0;
function fitSurface() {
  const cssWidth = cv.getBoundingClientRect().width;
  if (!cssWidth) return;
  const density = (cssWidth * (window.devicePixelRatio || 1)) / W;
  viewWidth = Math.min(W, (W * $('stage').clientWidth) / cssWidth);
  renderScale = Math.min(2, Math.max(1, Math.ceil(density * 4) / 4));

  slowFrames = trackedFrames = 0;
  wake();
}
function tuneResolution(ms) {
  if (modal || scene === 'lobby' || renderScale <= 1 || !region().image || ms <= 0 || ms > 125) return;
  if (ms > 24) slowFrames++;
  if (++trackedFrames < 60) return;
  if (slowFrames >= 20) renderScale = Math.max(1, renderScale - 0.25);
  slowFrames = trackedFrames = 0;
}
function beginPaint() {
  const scale = renderScale;
  if (cv.width !== W * scale) {
    cv.width = W * scale;
    cv.height = H * scale;
  }
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, W, H);
  g.imageSmoothingEnabled = true;
  // The atlas was already resampled once at high quality.
  g.imageSmoothingQuality = 'low';
  positionPanorama();
  // Frame more of the path ahead on narrow screens without changing physics.
  const anchor = scene === 'hill' && viewWidth < 460 ? 0.4 : 0.5;
  const nextX = Math.max(0, Math.min(W - viewWidth, player.x - cam - viewWidth * anchor));
  if (cropX !== nextX) {
    cropX = nextX;
    $('world').style.transform = cropX ? 'translate3d(' + (-cropX / W) * 100 + '%,0,0)' : '';
  }
}

let lastTime = null,
  pendingFrame = 0;
function resetTiming() {
  lastTime = null;
}
function wake() {
  if (!pendingFrame && !document.hidden) {
    if (lastTime === null) lastTime = performance.now();
    pendingFrame = requestAnimationFrame(frame);
  }
}
function frame(now) {
  pendingFrame = 0;
  if (document.hidden || !readyToPlay) {
    resetTiming();
    return;
  }
  const elapsed = lastTime === null ? 0 : Math.max(0, now - lastTime);
  lastTime = now;
  tuneResolution(elapsed);
  // Break occasional long frames into small collision steps. Don't advance
  // gameplay while the game is hidden, behind a panel, or decoding a scene.
  if (!modal) {
    const seconds = Math.min(elapsed / 1000, 0.1);
    const count = Math.ceil(seconds * 60);
    for (let i = 0; i < count && !modal && readyToPlay; i++) step(seconds / count);
    updateHUD();
  }
  if (!readyToPlay) return;
  draw();
  if (
    !modal &&
    (scene !== 'lobby' ||
      keys.size ||
      jump ||
      !player.ground ||
      player.swing > 0 ||
      player.inv > 0 ||
      player.cool > 0 ||
      toastTime > 0 ||
      effects.length)
  ) {
    wake();
  } else resetTiming();
}
