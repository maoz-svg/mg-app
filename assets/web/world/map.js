/* =========================================================
   MAOZ GROUP - the markets map of the app's main screen (three.js)
   The website's own map (maoz-g.com, "השווקים שלנו"; its world/map.js), brought into the app as it stands there once
   the page has settled: NASA / Sentinel-2 daylight imagery of the region in the site's quiet green grade, with Israel,
   Greece and Portugal lifted off it as panes cut to their borders, on soft shadows, edged in gold light.

   What differs from the site's file, and why:
   - nothing is read from the network: three.js is the app's own copy and the three outlines come from
     borders.json (scripts/build-world-borders.mjs), where the site asks a CDN for both;
   - the site's scroll story is not here (the night map, the sunrise, the climb out of the film, the dive into a
     city): the app opens on the settled map, so only the daylight layers and two camera moves remain - the wide
     view, and a push in over a country when it is chosen;
   - the mask that says where a country's ground is, for picking, is a small one (512 px), and the shadow is drawn
     small too: both are soft or coarse by nature, and at full size they held ~100 MB.
   ========================================================= */
import * as THREE from '../vendor/three.module.js';

const here = (f) => new URL('./' + f, import.meta.url).href;

// the imagery's lon/lat boxes (the site's textures.json)
const META = {
  base: { src: 'base-day.jpg', lonMin: -30, lonMax: 62, latMin: 8, latMax: 66 },
  emed: { src: 'emed-day.jpg', lonMin: 19, lonMax: 48, latMin: 23, latMax: 44 },
  // the desktop app's ground instead of `emed`: the same detail (114 px a degree) over the WHOLE Mediterranean, so a
  // 4K screen is not shown Italy, Spain and the ground around Portugal stretched to twice their size
  // (scripts/build-world-med-texture.py; the box is the picture's own pixel grid, hence the odd decimals)
  med: { src: 'med-day.jpg', lonMin: -20.00391, lonMax: 51.99609, latMin: 24.00293, latMax: 55.00195 },
  outer: { src: 'outer-day.jpg', lonMin: -66, lonMax: 102, latMin: -40, latMax: 86 },
  caps: {
    il: { src: 'cap-il.jpg', lonMin: 31.5, lonMax: 38.25, latMin: 27.0, latMax: 36.0, size: [1536, 2048] },
    gr: { src: 'cap-gr.jpg', lonMin: 18.0, lonMax: 31.5, latMin: 33.75, latMax: 42.75, size: [3072, 2048] },
    pt: { src: 'cap-pt.jpg', lonMin: -11.25, lonMax: -4.5, latMin: 36.0, latMax: 42.75, size: [1536, 1536] },
  },
};
export const MARKETS = ['il', 'gr', 'pt'];

const LON0 = 14, LAT0 = 38;
const KX = Math.cos((LAT0 * Math.PI) / 180);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const project = ([lon, lat]) => [(lon - LON0) * KX, lat - LAT0];

// a plane laid over a lon/lat box, so an equirectangular raster lines up with the projection
function boxPlane(b) {
  const [x0, y0] = project([b.lonMin, b.latMin]);
  const [x1, y1] = project([b.lonMax, b.latMax]);
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return g;
}

// the site's luxury grade: far quieter colour, deeper tones, shadows leaning to the brand's deep green and the
// light a touch warm (in linear light). uLuxe 1 is the full grade the map rests in.
const LUXE = `
  uniform float uLuxe;
  vec3 luxe(vec3 c, float k) {
    float l = dot(c, vec3(.2126, .7152, .0722));
    vec3 g = mix(vec3(l), c, 1. - .58 * k);
    g *= 1. - .55 * k;
    g /= 1. + g * 2.4 * k;
    g += vec3(.0015, .011, .007) * (1. - smoothstep(0., .16, l)) * k;
    g *= mix(vec3(1.), vec3(1.04, 1., .88), k * smoothstep(.06, .45, l));
    return g;
  }`;

// a ground layer: the daylight imagery under the grade; optional feathered alpha for the sharper patch
function groundMaterial(day, luxe, alpha) {
  return new THREE.ShaderMaterial({
    transparent: !!alpha,
    uniforms: { uDay: { value: day }, uAlpha: { value: alpha || null }, uLuxe: luxe },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D uDay${alpha ? ', uAlpha' : ''}; varying vec2 vUv;
      ${LUXE}
      void main(){
        vec3 c = luxe(texture2D(uDay, vUv).rgb, uLuxe);
        gl_FragColor = vec4(c, ${alpha ? 'texture2D(uAlpha, vUv).g' : '1.'});
        #include <colorspace_fragment>
      }`,
  });
}

// the same grade on a plain textured material (the surround, the market panes); `strength` lets the three
// markets keep more of their colour, so they glow out of the quiet map
function luxeBasic(mat, luxe, strength = 1) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLuxe = luxe;
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `${LUXE}\nvoid main() {`)
      .replace('#include <opaque_fragment>', `outgoingLight = luxe(outgoingLight, uLuxe * ${strength.toFixed(2)});\n#include <opaque_fragment>`);
  };
  return mat;
}

// soft-edged alpha so the sharper patch blends into the base without a seam
function featherTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const e = Math.min(x, y, 255 - x, 255 - y) / 255;
      const a = Math.round(255 * clamp(e / .08, 0, 1));
      img.data.set([a, a, a, 255], (y * 256 + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(236,206,140,.85)');
  r.addColorStop(.4, 'rgba(200,167,102,.32)');
  r.addColorStop(1, 'rgba(200,167,102,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a country's outline filled white on a canvas laid over its cap's lon/lat box
function maskCanvas(polys, c, w) {
  const h = Math.round((w * c.size[1]) / c.size[0]);
  const dLon = c.lonMax - c.lonMin, dLat = c.latMax - c.latMin;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  for (const poly of polys) {
    for (const ring of poly) {
      ring.forEach(([lon, lat], i) => {
        const x = ((lon - c.lonMin) / dLon) * w, y = ((c.latMax - lat) / dLat) * h;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.closePath();
    }
  }
  g.fill('evenodd');
  return cv;
}

export async function createMap(canvas, { onHover = () => {}, onSelect = () => {}, onFrame = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  // How many of the screen's own pixels the map is drawn in. In a browser (the web edition - phones, tablets) it is
  // the site's rule: at most 2 to a CSS pixel. The desktop app draws EVERY pixel of the screen, up to a full 4K
  // picture (his ask, 2026-12-07: sharp on the big screens too) - a 4K TV that Windows scales by 3 was drawn at 2 and
  // stretched. `pixelRatio` is set in resize(), where the size is known; `ratioCap` only ever comes down (slow PC).
  const desktopApp = /Electron/i.test(navigator.userAgent);
  const PIXEL_BUDGET = 3840 * 2160 * 1.08;
  let ratioCap = desktopApp ? 4 : 2;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, ratioCap);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor('#011410');

  // Two scenes: the ground (sea, surround, region, the sharp patch) and what stands on it (the three markets). The
  // ground only changes when the camera moves, so it is drawn ONCE into a picture of its own and every frame after
  // that is that picture plus the markets - see paint(). On an integrated graphics card the four full-screen layers
  // took 17-25 ms a frame at 3440 x 1440 (measured on his PC, 2026-12-07) and a 4K screen has 1.7 times the pixels.
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#011410', 140, 420);
  const ground = new THREE.Scene();
  ground.fog = scene.fog;
  const camera = new THREE.PerspectiveCamera(32, 1, .02, 800);
  camera.up.set(0, 1, 0);

  let groundKey = '';   // the view and size the ground's kept picture was drawn for ('' = draw it again)
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  // a phone gets the half-size imagery (the site's rule): its memory is what a pinch on a big layer runs out of
  // (judged by the SCREEN when the window has no size yet: the app builds this map while its frame is still 0 x 0,
  // and for the map's first day every PC was handed the phone's imagery because of it - found 2026-12-07)
  const side = Math.min(window.innerWidth || screen.width, window.innerHeight || screen.height);
  const small = renderer.capabilities.maxTextureSize < 8192 || side < 700;
  const tex = async (src) => {
    const t = await loader.loadAsync(here('textures/' + src));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const mobileSrc = (s) => (small ? s.replace('.jpg', '-m.jpg') : s);
  // the sharper ground over the base: the whole Mediterranean in the desktop app (an 8192 px picture, ~150 MB on
  // the graphics card - not for a tablet's browser), the site's eastern patch everywhere else
  const sharp = desktopApp && !small && renderer.capabilities.maxTextureSize >= 8192 ? META.med : META.emed;

  // for the checks (scripts read it over CDP): which ground this PC was given, and the window it was decided in
  canvas.dataset.ground = (sharp === META.med ? sharp.src : mobileSrc(sharp.src)) + ' @ ' + window.innerWidth + 'x' + window.innerHeight + ' max ' + renderer.capabilities.maxTextureSize;

  const [borders, baseTex, emedTex] = await Promise.all([
    fetch(here('borders.json')).then((r) => r.json()),
    tex(mobileSrc(META.base.src)),
    tex(sharp === META.med ? sharp.src : mobileSrc(sharp.src)),
  ]);

  // every layer is flat, so draw them strictly in order instead of trusting the depth buffer
  const flat = (mesh, order) => { mesh.renderOrder = order; mesh.material.depthTest = false; mesh.material.depthWrite = false; return mesh; };
  const luxe = { value: 1 };
  ground.add(flat(new THREE.Mesh(boxPlane(META.base), groundMaterial(baseTex, luxe)), 1));
  const feather = featherTexture();
  ground.add(flat(new THREE.Mesh(boxPlane(sharp), groundMaterial(emedTex, luxe, feather)), 2));
  // beyond the imagery: the same deep sea, fading into the fog
  ground.add(flat(new THREE.Mesh(new THREE.PlaneGeometry(900, 700), new THREE.MeshBasicMaterial({ color: '#0a1f22' })), 0));
  // a wide, softer surround, so a tall or very wide screen never looks past the edge of the region
  tex(META.outer.src).then((t) => {
    ground.add(flat(new THREE.Mesh(boxPlane(META.outer), luxeBasic(new THREE.MeshBasicMaterial({ map: t, fog: false }), luxe)), .5));
    groundKey = '';
    dirty = true;
  }).catch(() => { /* the map stands without it */ });

  // the three markets: a pane of imagery cut to the exact border (a rasterised mask), lifted off the map on a
  // soft shadow, edged in gold light
  const glowMap = glowTexture();
  const markets = {};
  await Promise.all(MARKETS.map(async (code) => {
    const polys = borders[code];
    const c = META.caps[code];
    if (!polys || !c) return;

    const mw = Math.min(2048, c.size[0]);
    const maskTex = new THREE.CanvasTexture(maskCanvas(polys, c, mw));
    // where the country's own ground is, for picking: coarse is enough
    const pick = maskCanvas(polys, c, 512);
    const pickData = pick.getContext('2d').getImageData(0, 0, pick.width, pick.height).data;

    // soft shadow under the pane (blurred, so a quarter of the size shows the same)
    const sw = Math.round(mw / 4);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = sw;
    shadowCanvas.height = Math.round((sw * c.size[1]) / c.size[0]);
    const sg = shadowCanvas.getContext('2d');
    sg.filter = `blur(${Math.max(2, Math.round(sw / 90))}px)`;
    sg.drawImage(pick, 0, 0, shadowCanvas.width, shadowCanvas.height);

    const geo = boxPlane(c);
    const cap = luxeBasic(new THREE.MeshBasicMaterial({ map: await tex(c.src), alphaMap: maskTex, transparent: true, opacity: 0, depthWrite: false }), luxe, .38);
    const mesh = new THREE.Mesh(geo, cap);
    mesh.userData = { code, pickData, pw: pick.width, ph: pick.height };
    const shadow = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#000', alphaMap: new THREE.CanvasTexture(shadowCanvas), transparent: true, opacity: 0, depthWrite: false }));

    // a hairline of gold light along the border (rings with a handful of points are specks)
    const rimPts = [];
    for (const poly of polys) {
      for (const ring of poly) {
        if (ring.length < 6) continue;
        for (let i = 0; i < ring.length - 1; i++) rimPts.push(...project(ring[i]), 0, ...project(ring[i + 1]), 0);
      }
    }
    const rimGeo = new THREE.BufferGeometry();
    rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPts, 3));
    rimGeo.computeBoundingBox();
    const bb = rimGeo.boundingBox;
    const rim = new THREE.LineSegments(rimGeo, new THREE.LineBasicMaterial({ color: '#f0d9a2', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));

    const center = new THREE.Vector3((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, 0);
    const size = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(size * 2.2, size * 2.2, 1);
    glow.position.copy(center).setZ(.002);
    shadow.position.set(size * .02, -size * .03, .003);

    scene.add(flat(glow, 3), flat(shadow, 4), flat(mesh, 5), flat(rim, 6));
    const top = new THREE.Vector3(center.x, bb.max.y, 0);
    const corners = [[bb.min.x, bb.min.y], [bb.max.x, bb.min.y], [bb.min.x, bb.max.y], [bb.max.x, bb.max.y]];
    markets[code] = { mesh, cap, shadow, rim, glow, center, top, size, corners, hover: 0 };
  }));

  /* ---------- camera views ---------- */
  const bounds = new THREE.Box3();
  Object.values(markets).forEach((k) => bounds.expandByObject(k.rim));
  const wideCenter = bounds.getCenter(new THREE.Vector3());
  const wideSize = bounds.getSize(new THREE.Vector3());
  const tanHalf = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function wideView() {
    const portrait = camera.aspect < .85;
    const t = tanHalf();
    const halfW = wideSize.x / 2 + (portrait ? 4 : 3.5), halfH = wideSize.y / 2 + 5;
    const d = Math.max(halfH / t, halfW / (t * camera.aspect)) * (portrait ? 1.08 : 1.2);
    // aim a little north of the markets so they sit low and the title has the sky to itself
    return { x: wideCenter.x, y: wideCenter.y + (portrait ? 1.5 : 3.2), dist: d, tilt: .42 };
  }
  function overView(code) {
    const k = markets[code];
    return { x: k.center.x, y: k.center.y, dist: k.size * 2.6, tilt: .3 };
  }
  function mix(a, b, t) {
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)), tilt: lerp(a.tilt, b.tilt, t) };
  }
  let viewKey = '';
  function applyView(v) {
    camera.position.set(v.x, v.y - v.dist * Math.sin(v.tilt), v.dist * Math.cos(v.tilt));
    camera.lookAt(v.x, v.y, 0);
    viewKey = v.x + ',' + v.y + ',' + v.dist + ',' + v.tilt;
  }

  /* ---------- the picture ---------- */
  // The ground's own picture: as large as the canvas, in half-float because a render target holds LINEAR light and
  // this map is dark - eight bits of linear light band in the shadows. Where the graphics card cannot render to
  // such a target, the ground is simply drawn every frame as before.
  const groundRT = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float')
    ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    : null;
  const blit = new THREE.Scene();
  const blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  if (groundRT) blit.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: groundRT.texture, depthTest: false, depthWrite: false, fog: false, toneMapped: false })));
  const bufferSize = new THREE.Vector2();
  function paint() {
    if (groundRT) {
      renderer.getDrawingBufferSize(bufferSize);
      const key = viewKey + ',' + camera.aspect + ',' + bufferSize.x + 'x' + bufferSize.y;
      if (key !== groundKey) {
        groundKey = key;
        if (groundRT.width !== bufferSize.x || groundRT.height !== bufferSize.y) groundRT.setSize(bufferSize.x, bufferSize.y);
        renderer.setRenderTarget(groundRT);
        renderer.render(ground, camera);
        renderer.setRenderTarget(null);
      }
      renderer.render(blit, blitCamera);
    } else {
      renderer.render(ground, camera);
    }
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
  }

  /* ---------- state ---------- */
  let rise = 0;          // 0: the countries lie in the map; 1: lifted, lit and edged (the page eases it in)
  let interactive = false;
  let hovered = null;
  let flight = null;
  let override = null;   // the view a flight has reached, held until reset()
  let running = false;
  let dirty = true;      // something changed that the picture does not show yet
  const clock = new THREE.Clock();
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const currentView = () => override || wideView();

  // wide -> over the country. The page fades its words meanwhile; the shell's veil closes over the end.
  function flyOver(code, ms) {
    return new Promise((resolve) => {
      if (!markets[code]) { resolve(); return; }
      const from = currentView(), to = overView(code);
      flight = { dur: reduced() ? 300 : (ms ?? 1500), t0: performance.now(), at: (t) => mix(from, to, ease(t)), done: resolve };
    });
  }
  function reset() { flight = null; override = null; dirty = true; }

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const meshes = Object.values(markets).map((k) => k.mesh);
  const corner = new THREE.Vector3();
  // a market's footprint on screen: its outline's bounding box, projected (the camera is tilted)
  function screenBox(k) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of k.corners) {
      corner.set(x, y, k.mesh.position.z).project(camera);
      const sx = (corner.x * .5 + .5) * canvas.clientWidth, sy = (-corner.y * .5 + .5) * canvas.clientHeight;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
      y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
  }
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    // a hit right on a country's own ground always wins (the panes are rectangles: check the mask)
    for (const hit of ray.intersectObjects(meshes, false)) {
      const { pickData, pw, ph, code } = hit.object.userData;
      const x = clamp(Math.floor(hit.uv.x * pw), 0, pw - 1), y = clamp(Math.floor((1 - hit.uv.y) * ph), 0, ph - 1);
      if (pickData[(y * pw + x) * 4 + 3] > 127) return code;
    }
    // otherwise be forgiving: anywhere over a country's footprint or just around it counts, and every target
    // is at least ~100 px across (Israel is only a few pixels wide on the full map)
    const px = ev.clientX - r.left, py = ev.clientY - r.top;
    const touch = ev.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches;
    const pad = touch ? 34 : 26, least = touch ? 64 : 56;
    let best = null, bestD = 1;
    for (const [code, k] of Object.entries(markets)) {
      const b = screenBox(k);
      const d = Math.max(Math.abs(px - b.cx) / Math.max(b.hw + pad, least), Math.abs(py - b.cy) / Math.max(b.hh + pad, least));
      if (d <= bestD) { best = code; bestD = d; }
    }
    return best;
  }
  function setHover(code) {
    if (code === hovered) return;
    hovered = code;
    canvas.style.cursor = code ? 'pointer' : '';
    onHover(code);
  }
  canvas.addEventListener('pointermove', (ev) => { if (interactive && !flight && ev.pointerType === 'mouse') setHover(pick(ev)); });
  canvas.addEventListener('pointerleave', () => setHover(null));
  canvas.addEventListener('click', (ev) => {
    if (!interactive || flight) return;
    const code = pick(ev);
    if (code) onSelect(code);
  });

  /* ---------- loop ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    pixelRatio = Math.min(window.devicePixelRatio || 1, ratioCap, desktopApp ? Math.sqrt(PIXEL_BUDGET / (w * h)) : ratioCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  }

  const tmp = new THREE.Vector3();
  // where a country's name stands: above the top of its outline
  function screenOf(code) {
    const k = markets[code];
    if (!k) return null;
    tmp.copy(k.top).setZ(k.mesh.position.z + .02).project(camera);
    return { x: (tmp.x * .5 + .5) * canvas.clientWidth, y: (-tmp.y * .5 + .5) * canvas.clientHeight };
  }

  // A PC that draws this slowly (no graphics acceleration) gets fewer pixels - carefully, because the sharpness is the
  // point of this screen (his ask, 2026-12-07) and the first version of this rule cost it on his own fast PC: for some
  // twenty seconds after the app opens, the 3D city map warming up in the background holds the graphics card and every
  // screen runs at 10-20 frames a second; the rule read that as a slow PC and left the map at one pixel per CSS pixel
  // (2150 px across a 3440 px screen) until the app was closed. So now:
  //   - a window is 90 frames or 4 seconds, judged by its MEDIAN frame (a stall or a screenshot is not slowness);
  //   - only four slow windows running - some 16 seconds under ~33 frames a second - take pixels away, and then a
  //     third each way, not everything at once;
  //   - and once, when two windows have run well at the lower setting, the pixels are given back and judged again:
  //     a busy start heals within seconds, a PC that is really slow settles low after one more try.
  const slowT = [];
  let slowWindows = 0, fastWindows = 0, windowT0 = 0, tuned = false, giveBack = null;
  function judge(raw, now) {
    if (!slowT.length) windowT0 = now;
    slowT.push(raw);
    if (slowT.length < 90 && (now - windowT0 < 4 || slowT.length < 8)) return;
    const slow = slowT.sort((x, y) => x - y)[slowT.length >> 1] > .030;
    slowT.length = 0;
    if (slow && pixelRatio > 1) {
      fastWindows = 0;
      if (++slowWindows < 4) return;
      slowWindows = 0;
      if (giveBack === null) giveBack = ratioCap;             // the one second chance
      ratioCap = Math.max(1, pixelRatio / 1.5);
      resize();
    } else if (!slow && giveBack) {
      slowWindows = 0;
      if (++fastWindows < 2) return;
      fastWindows = 0;
      ratioCap = giveBack; giveBack = 0;                      // 0: the chance is spent
      resize();
    } else if (!slow) tuned = true;
    else { slowWindows = 0; tuned = !giveBack; }             // slow at one pixel per CSS pixel: nothing left to take; done, unless the second chance is still owed
  }

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const raw = clock.getDelta();
    const dt = Math.min(.05, raw);
    const time = clock.elapsedTime;

    if (!tuned && raw < 1) judge(raw, time);

    if (flight) {
      const t = clamp((performance.now() - flight.t0) / flight.dur, 0, 1);
      override = flight.at(t);
      if (t >= 1) { const done = flight.done; flight = null; done(); }
    }
    applyView(currentView());

    for (const [code, k] of Object.entries(markets)) {
      k.hover += ((code === hovered ? 1 : 0) - k.hover) * Math.min(1, dt * 7);
      const lift = rise * (.03 + k.hover * .06) * k.size * .12;
      k.mesh.position.z = .004 + lift;
      k.rim.position.z = k.mesh.position.z + .001;
      k.rim.material.opacity = rise * (.7 + k.hover * .3 + Math.sin(time * 1.4 + k.size) * .08);
      k.shadow.material.opacity = rise * (.36 + k.hover * .18);
      k.shadow.position.set(k.size * (.012 + lift * .6), -k.size * (.018 + lift * .9), .003);
      k.cap.opacity = rise;
      k.cap.color.setScalar(1.1 + k.hover * .14);
      k.glow.material.opacity = rise * (.38 + k.hover * .4);
    }
    onFrame(dt);
    paint();
    dirty = false;
  }

  return {
    has: (code) => !!markets[code],
    setRise(v) { rise = clamp(v, 0, 1); },
    setInteractive(v) { interactive = v; if (!v) setHover(null); },
    setHover,
    flyOver,
    reset,
    screenOf,
    resize,
    start() { if (!running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } },
    stop() { running = false; },
    get running() { return running; },
    // upload every texture and compile every shader ahead of time (while the page is still hidden), so the
    // map's first visible frame never stalls
    warm() {
      for (const sc of [ground, scene]) {
        sc.traverse((o) => {
          const m = o.material;
          if (!m) return;
          for (const t of [m.map, m.alphaMap, m.uniforms?.uDay?.value, m.uniforms?.uAlpha?.value]) {
            if (t?.isTexture) renderer.initTexture(t);
          }
        });
        renderer.compile(sc, camera);
      }
      applyView(currentView());
      paint();
    },
    // one picture right now, outside the loop (the first frame under the shell's veil)
    draw() { applyView(currentView()); paint(); dirty = false; },
  };
}
