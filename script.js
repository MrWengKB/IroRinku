(() => {
  'use strict';

  // =========================================================================
  // 1. Constants & Palette (10 Colors per GDD)
  // =========================================================================
  const COLOR_MAP = {
    red:    { hex: '#E63946', label: 'Red' },
    orange: { hex: '#F77F00', label: 'Orange' },
    yellow: { hex: '#FCBF49', label: 'Yellow' },
    green:  { hex: '#2A9D8F', label: 'Green' },
    blue:   { hex: '#3A86FF', label: 'Blue' },
    violet: { hex: '#8338EC', label: 'Violet' },
    black:  { hex: '#212529', label: 'Black' },
    white:  { hex: '#F8F9FA', label: 'White' },
    pink:   { hex: '#FF5D8F', label: 'Pink' },
    teal:   { hex: '#00B4D8', label: 'Teal' }
  };

  const COLORS = Object.keys(COLOR_MAP);

  const TILE_WIDTH = 50;
  const TILE_LENGTH = 125; // 2.5:1 ratio (> 2 * width)
  const HALF_W = TILE_WIDTH / 2;
  const HALF_L = TILE_LENGTH / 2;
  const CORNER_RADIUS = 10;
  const SNAP_RADIUS = 26;
  const DRAG_THRESHOLD = 6;
  const TRAY_BOTTOM_OFFSET = 132; // Screen px above bottom edge for the deal tray

  const STORAGE_KEYS = {
    level: 'irorinku_level',
    theme: 'irorinku_theme',
    sound: 'irorinku_sound'
  };

  // =========================================================================
  // 2. Web Audio Synthesizer (Zero External Assets)
  // =========================================================================
  class SoundFX {
    constructor() {
      this.enabled = localStorage.getItem(STORAGE_KEYS.sound) !== 'false';
      this.ctx = null;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playDeal() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.055);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    playPickup() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    playRotate() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.04);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playSnap(chainSize) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const clack = ctx.createOscillator();
      const clackGain = ctx.createGain();
      clack.type = 'triangle';
      clack.frequency.setValueAtTime(160, now);
      clack.frequency.exponentialRampToValueAtTime(75, now + 0.04);
      clackGain.gain.setValueAtTime(0.14, now);
      clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      clack.connect(clackGain).connect(ctx.destination);
      clack.start(now);
      clack.stop(now + 0.055);

      const pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00];
      const noteFreq = pentatonic[Math.min(Math.max(0, chainSize - 2), pentatonic.length - 1)];
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(noteFreq, now + 0.01);
      chimeGain.gain.setValueAtTime(0.11, now + 0.01);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      chime.connect(chimeGain).connect(ctx.destination);
      chime.start(now + 0.01);
      chime.stop(now + 0.26);
    }

    playDelink() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.08);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    }

    playWin() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    }
  }

  // =========================================================================
  // 3. Geometry Helpers
  // =========================================================================
  function dirVector(rotation) {
    switch (((rotation % 360) + 360) % 360) {
      case 0:   return { x: 1, y: 0 };
      case 90:  return { x: 0, y: 1 };
      case 180: return { x: -1, y: 0 };
      case 270: return { x: 0, y: -1 };
      default:  return { x: 1, y: 0 };
    }
  }

  function tileHalfExtents(rotation) {
    const horizontal = rotation === 0 || rotation === 180;
    return {
      hx: horizontal ? HALF_L : HALF_W,
      hy: horizontal ? HALF_W : HALF_L
    };
  }

  function tileBounds(tile, offsetX = 0, offsetY = 0) {
    const { hx, hy } = tileHalfExtents(tile.rotation);
    return {
      minX: tile.x + offsetX - hx,
      maxX: tile.x + offsetX + hx,
      minY: tile.y + offsetY - hy,
      maxY: tile.y + offsetY + hy
    };
  }

  function boundsOverlap(a, b, margin = 0) {
    return (
      a.minX < b.maxX - margin &&
      a.maxX > b.minX + margin &&
      a.minY < b.maxY - margin &&
      a.maxY > b.minY + margin
    );
  }

  function pointInTile(wx, wy, tile) {
    const { hx, hy } = tileHalfExtents(tile.rotation);
    return Math.abs(wx - tile.x) <= hx && Math.abs(wy - tile.y) <= hy;
  }

  function getEndAnchor(tile, end) {
    const d = dirVector(tile.rotation);
    const sign = end === 'tail' ? 1 : -1;
    const nx = d.x * sign;
    const ny = d.y * sign;
    return {
      tile,
      end,
      color: end === 'head' ? tile.headColor : tile.tailColor,
      nx,
      ny,
      tipX: tile.x + nx * HALF_L,
      tipY: tile.y + ny * HALF_L,
      squareX: tile.x + nx * (HALF_L - HALF_W),
      squareY: tile.y + ny * (HALF_L - HALF_W)
    };
  }

  // =========================================================================
  // 4. Cached Rendering Sprites (Zero Per-Frame shadowBlur!)
  // =========================================================================
  function drawRoundedHalf(c, x, y, w, h, radii) {
    const [tl, tr, br, bl] = radii;
    c.beginPath();
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y);
    if (tr) c.quadraticCurveTo(x + w, y, x + w, y + tr);
    c.lineTo(x + w, y + h - br);
    if (br) c.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    c.lineTo(x + bl, y + h);
    if (bl) c.quadraticCurveTo(x, y + h, x, y + h - bl);
    c.lineTo(x, y + tl);
    if (tl) c.quadraticCurveTo(x, y, x + tl, y);
    c.closePath();
  }

  function createShadowSprite(blur, offsetY, color) {
    const pad = Math.ceil(blur * 2 + Math.abs(offsetY) + 6);
    const scale = 2;
    const w = TILE_LENGTH + pad * 2;
    const h = TILE_WIDTH + pad * 2;
    const off = document.createElement('canvas');
    off.width = w * scale;
    off.height = h * scale;
    const octx = off.getContext('2d');
    octx.scale(scale, scale);
    octx.translate(w / 2, h / 2);
    octx.shadowColor = color;
    octx.shadowBlur = blur;
    octx.shadowOffsetX = 0;
    octx.shadowOffsetY = offsetY;
    octx.fillStyle = color;
    drawRoundedHalf(octx, -HALF_L, -HALF_W, TILE_LENGTH, TILE_WIDTH, [CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS]);
    octx.fill();
    return { canvas: off, w, h };
  }

  const shadowSprites = {
    lightRest: createShadowSprite(8, 3, 'rgba(20, 24, 34, 0.20)'),
    lightLift: createShadowSprite(20, 10, 'rgba(20, 24, 34, 0.28)'),
    darkRest:  createShadowSprite(9, 4, 'rgba(0, 0, 0, 0.45)'),
    darkLift:  createShadowSprite(22, 11, 'rgba(0, 0, 0, 0.58)')
  };

  // =========================================================================
  // 5. Game State & DOM References
  // =========================================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // Cached matte highlight gradient (reused for every tile)
  const tileHighlightGrad = ctx.createLinearGradient(0, -HALF_W, 0, HALF_W);
  tileHighlightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  tileHighlightGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.0)');
  tileHighlightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');

  const els = {
    levelLabel: document.getElementById('level-label'),
    remainingPill: document.getElementById('remaining-pill'),
    btnPrevLevel: document.getElementById('btn-prev-level'),
    btnNextLevel: document.getElementById('btn-next-level'),
    btnSound: document.getElementById('btn-sound'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),
    btnTheme: document.getElementById('btn-theme'),
    iconThemeDark: document.getElementById('icon-theme-dark'),
    iconThemeLight: document.getElementById('icon-theme-light'),
    btnHelp: document.getElementById('btn-help'),
    btnGiveUp: document.getElementById('btn-give-up'),
    delinkBanner: document.getElementById('delink-banner'),
    solutionBanner: document.getElementById('solution-banner'),
    btnSolutionRetry: document.getElementById('btn-solution-retry'),
    btnSolutionNext: document.getElementById('btn-solution-next'),
    btnDeal: document.getElementById('btn-deal'),
    dealLabel: document.getElementById('deal-label'),
    btnDelink: document.getElementById('btn-delink'),
    btnRotate: document.getElementById('btn-rotate'),
    btnUndo: document.getElementById('btn-undo'),
    btnReset: document.getElementById('btn-reset'),
    btnCenter: document.getElementById('btn-center'),
    modalWin: document.getElementById('modal-win'),
    winTitle: document.getElementById('win-title'),
    winSubtitle: document.getElementById('win-subtitle'),
    btnWinAdmire: document.getElementById('btn-win-admire'),
    btnWinNext: document.getElementById('btn-win-next'),
    modalGiveUp: document.getElementById('modal-giveup'),
    giveUpTitle: document.getElementById('giveup-title'),
    btnRevealSolution: document.getElementById('btn-reveal-solution'),
    btnGiveUpReset: document.getElementById('btn-giveup-reset'),
    btnGiveUpCancel: document.getElementById('btn-giveup-cancel'),
    modalHelp: document.getElementById('modal-help'),
    btnHelpClose: document.getElementById('btn-help-close')
  };

  const sound = new SoundFX();

  const state = {
    level: Math.max(1, parseInt(localStorage.getItem(STORAGE_KEYS.level) || '1', 10) || 1),
    totalTiles: 4,
    deck: [],          // Remaining undealt tile specs [{ id, headColor, tailColor }]
    tiles: [],         // Dealt tiles currently on canvas
    solutionOrder: [], // Full valid chain [{ id, headColor, tailColor }]
    nextZ: 1,
    nextStringNum: 1,
    selectedStringId: null,
    selectedTileId: null,
    delinkMode: false,
    xKeyHeld: false,
    spaceHeld: false,
    levelSolved: false,
    solutionRevealed: false,
    undoStack: [],

    cam: {
      x: 0,
      y: 0,
      zoom: 1,
      targetX: 0,
      targetY: 0,
      targetZoom: 1,
      animating: false
    },

    pointers: new Map(),
    drag: null,
    pinch: null,
    snapPreview: null,

    particles: [],
    animations: new Map(),
    viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 },
    rafId: null
  };

  // =========================================================================
  // 6. On-Demand 60fps Render Scheduler (0% CPU when idle!)
  // =========================================================================
  function requestRender() {
    if (state.rafId === null) {
      state.rafId = requestAnimationFrame(render);
    }
  }

  function needsContinuousRender() {
    return (
      state.cam.animating ||
      state.animations.size > 0 ||
      state.particles.length > 0 ||
      state.snapPreview !== null
    );
  }

  // =========================================================================
  // 7. Coordinate Transforms & Camera
  // =========================================================================
  function screenToWorld(sx, sy) {
    return {
      x: (sx - state.cam.x) / state.cam.zoom,
      y: (sy - state.cam.y) / state.cam.zoom
    };
  }

  function getTrayWorldPos() {
    return screenToWorld(state.viewport.w / 2, state.viewport.h - TRAY_BOTTOM_OFFSET);
  }

  function isTrayOccupied() {
    const pos = getTrayWorldPos();
    const trayBox = {
      minX: pos.x - HALF_L * 0.85,
      maxX: pos.x + HALF_L * 0.85,
      minY: pos.y - HALF_W * 1.15,
      maxY: pos.y + HALF_W * 1.15
    };
    for (const t of state.tiles) {
      if (boundsOverlap(tileBounds(t), trayBox, 0)) {
        return true;
      }
    }
    return false;
  }

  function resetCameraImmediate() {
    state.cam.zoom = 1;
    state.cam.x = state.viewport.w / 2;
    state.cam.y = state.viewport.h / 2;
    state.cam.targetX = state.cam.x;
    state.cam.targetY = state.cam.y;
    state.cam.targetZoom = 1;
    state.cam.animating = false;
  }

  function centerCameraSmooth() {
    if (state.tiles.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const t of state.tiles) {
      const b = tileBounds(t);
      if (b.minX < minX) minX = b.minX;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    const padX = 80;
    const padY = 140;
    const bw = Math.max(200, maxX - minX + padX * 2);
    const bh = Math.max(200, maxY - minY + padY * 2);
    const fitZoom = Math.min(1.15, Math.max(0.4, Math.min(state.viewport.w / bw, state.viewport.h / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    state.cam.targetZoom = fitZoom;
    state.cam.targetX = state.viewport.w / 2 - cx * fitZoom;
    state.cam.targetY = state.viewport.h / 2 - cy * fitZoom;
    state.cam.animating = true;
    requestRender();
  }

  // =========================================================================
  // 8. Level Generation & One-by-One Tile Dealing
  // =========================================================================
  function generateLevel(levelNum) {
    state.level = Math.max(1, levelNum);
    localStorage.setItem(STORAGE_KEYS.level, String(state.level));

    const tileCount = state.level + 3; // Level N -> N + 3 tiles
    state.totalTiles = tileCount;
    const paletteCount = Math.min(COLORS.length, Math.max(4, Math.min(10, 3 + Math.ceil(state.level * 1.1))));

    const shuffledColors = [...COLORS].sort(() => Math.random() - 0.5);
    const activeColors = shuffledColors.slice(0, paletteCount);

    // Build a guaranteed valid non-branching chain of tileCount dual-color tiles
    const nodeColors = [];
    for (let i = 0; i <= tileCount; i++) {
      let c;
      let attempts = 0;
      do {
        c = activeColors[Math.floor(Math.random() * activeColors.length)];
        attempts++;
      } while (i > 0 && c === nodeColors[i - 1] && attempts < 20);
      nodeColors.push(c);
    }

    const solutionOrder = [];
    for (let i = 0; i < tileCount; i++) {
      solutionOrder.push({
        id: `t${i + 1}`,
        headColor: nodeColors[i],
        tailColor: nodeColors[i + 1]
      });
    }

    state.solutionOrder = solutionOrder;
    startDeck(solutionOrder);
  }

  function startDeck(solutionOrder) {
    resetCameraImmediate();
    state.tiles = [];
    state.undoStack = [];
    state.nextZ = 1;
    state.nextStringNum = 1;
    state.selectedStringId = null;
    state.selectedTileId = null;
    state.levelSolved = false;
    state.solutionRevealed = false;
    state.snapPreview = null;
    state.animations.clear();
    state.particles = [];

    hideModal(els.modalWin);
    hideModal(els.modalGiveUp);
    els.solutionBanner.classList.add('hidden');
    setDelinkMode(false);

    // Shuffle tile order and randomly flip ends into the draw deck
    const shuffled = [...solutionOrder].sort(() => Math.random() - 0.5);
    state.deck = shuffled.map(spec => {
      const flip = Math.random() < 0.5;
      return {
        id: spec.id,
        headColor: flip ? spec.tailColor : spec.headColor,
        tailColor: flip ? spec.headColor : spec.tailColor
      };
    });

    // Deal the very first tile onto the staging tray
    dealNextTile({ recordUndo: false, silent: true });
    updateHUD();
    requestRender();
  }

  function dealNextTile({ recordUndo = true, silent = false } = {}) {
    if (state.deck.length === 0 || state.solutionRevealed) return null;

    const snap = recordUndo ? captureSnapshot() : null;
    const spec = state.deck.shift();
    const pos = getTrayWorldPos();

    // If the tray already has a tile sitting on it, offset slightly so it doesn't stack invisibly
    let spawnX = Math.round(pos.x);
    let spawnY = Math.round(pos.y);
    if (isTrayOccupied()) {
      const step = 18;
      let tries = 0;
      while (tries < 8) {
        const angle = (tries * Math.PI) / 4;
        const candX = Math.round(pos.x + Math.cos(angle) * (step * (tries + 1)));
        const candY = Math.round(pos.y - Math.abs(Math.sin(angle)) * (step * (tries + 1)) - 12);
        const testTile = { x: candX, y: candY, rotation: 0 };
        const overlaps = state.tiles.some(t => boundsOverlap(tileBounds(t), tileBounds(testTile), 8));
        if (!overlaps) {
          spawnX = candX;
          spawnY = candY;
          break;
        }
        tries++;
      }
    }

    const tile = {
      id: spec.id,
      headColor: spec.headColor,
      tailColor: spec.tailColor,
      x: spawnX,
      y: spawnY,
      rotation: 0, // Clean horizontal presentation in the tray; player rotates 90° as needed
      zIndex: state.nextZ++,
      width: TILE_WIDTH,
      length: TILE_LENGTH,
      stringId: `s${state.nextStringNum++}`,
      headLinkId: null,
      tailLinkId: null
    };

    state.tiles.push(tile);
    state.selectedStringId = tile.stringId;
    state.selectedTileId = tile.id;
    triggerTileAnim(tile.id, { scale: 1.12, flash: 0.45 });

    if (recordUndo && snap) pushUndo(snap);
    if (!silent) sound.playDeal();
    updateHUD();
    requestRender();
    return tile;
  }

  function autoDealIfTrayClear() {
    if (state.deck.length > 0 && !state.solutionRevealed && !isTrayOccupied()) {
      dealNextTile({ recordUndo: false, silent: false });
    }
  }

  // =========================================================================
  // 9. Tile / String Graph Utilities & Undo
  // =========================================================================
  function getTileById(id) {
    return state.tiles.find(t => t.id === id) || null;
  }

  function getStringTiles(stringId) {
    return state.tiles.filter(t => t.stringId === stringId);
  }

  function raiseStringToTop(stringId) {
    const group = getStringTiles(stringId).sort((a, b) => a.zIndex - b.zIndex);
    for (const t of group) {
      t.zIndex = state.nextZ++;
    }
  }

  function captureSnapshot() {
    return {
      deck: state.deck.map(d => ({ ...d })),
      tiles: state.tiles.map(t => ({
        id: t.id,
        headColor: t.headColor,
        tailColor: t.tailColor,
        x: t.x,
        y: t.y,
        rotation: t.rotation,
        zIndex: t.zIndex,
        width: t.width,
        length: t.length,
        stringId: t.stringId,
        headLinkId: t.headLinkId,
        tailLinkId: t.tailLinkId
      }))
    };
  }

  function pushUndo(snapshot) {
    if (!snapshot) return;
    state.undoStack.push(snapshot);
    if (state.undoStack.length > 60) state.undoStack.shift();
    updateHUD();
  }

  function performUndo() {
    if (state.undoStack.length === 0) return;
    const snap = state.undoStack.pop();
    state.deck = snap.deck.map(d => ({ ...d }));
    state.tiles = snap.tiles.map(t => ({ ...t }));
    state.levelSolved = false;
    state.solutionRevealed = false;
    els.solutionBanner.classList.add('hidden');
    hideModal(els.modalWin);
    sound.playRotate();
    updateHUD();
    requestRender();
  }

  // =========================================================================
  // 10. Rotation (Strict 90° Increments)
  // =========================================================================
  function rotateString(stringId, pivotTile = null) {
    const group = getStringTiles(stringId);
    if (group.length === 0) return;

    const snap = captureSnapshot();
    let px, py;
    if (pivotTile) {
      px = pivotTile.x;
      py = pivotTile.y;
    } else {
      px = group.reduce((s, t) => s + t.x, 0) / group.length;
      py = group.reduce((s, t) => s + t.y, 0) / group.length;
    }

    for (const t of group) {
      const dx = t.x - px;
      const dy = t.y - py;
      t.x = px - dy;
      t.y = py + dx;
      t.rotation = (t.rotation + 90) % 360;
      triggerTileAnim(t.id, { scale: 1.06 });
    }

    raiseStringToTop(stringId);
    pushUndo(snap);
    sound.playRotate();
    updateHUD();
    requestRender();
  }

  // =========================================================================
  // 11. Magnetic Snap Detection (Non-Branching: Straight + 90° L-Corners)
  // =========================================================================
  function findBestSnap(draggedStringId) {
    const draggedTiles = getStringTiles(draggedStringId);
    if (draggedTiles.length === 0) return null;

    const draggedAnchors = [];
    for (const t of draggedTiles) {
      if (t.headLinkId === null) draggedAnchors.push(getEndAnchor(t, 'head'));
      if (t.tailLinkId === null) draggedAnchors.push(getEndAnchor(t, 'tail'));
    }
    if (draggedAnchors.length === 0) return null;

    const targetAnchors = [];
    for (const t of state.tiles) {
      if (t.stringId === draggedStringId) continue;
      if (t.headLinkId === null) targetAnchors.push(getEndAnchor(t, 'head'));
      if (t.tailLinkId === null) targetAnchors.push(getEndAnchor(t, 'tail'));
    }

    let best = null;
    let bestDist = SNAP_RADIUS;

    for (const src of draggedAnchors) {
      for (const dst of targetAnchors) {
        if (src.color !== dst.color) continue;

        const dot = src.nx * dst.nx + src.ny * dst.ny;
        if (dot === 1) continue; // Same-direction parallel side-by-side disallowed

        const candidates = [];
        if (dot === -1) {
          candidates.push({
            dx: dst.tipX - src.tipX,
            dy: dst.tipY - src.tipY,
            glowX: dst.tipX,
            glowY: dst.tipY
          });
        } else if (dot === 0) {
          // 90° L-corner flush snap (Config A & B)
          const ax = dst.squareX - src.nx * HALF_W;
          const ay = dst.squareY - src.ny * HALF_W;
          candidates.push({
            dx: ax - src.tipX,
            dy: ay - src.tipY,
            glowX: ax,
            glowY: ay
          });

          const bx = src.squareX - dst.nx * HALF_W;
          const by = src.squareY - dst.ny * HALF_W;
          candidates.push({
            dx: dst.tipX - bx,
            dy: dst.tipY - by,
            glowX: dst.tipX,
            glowY: dst.tipY
          });
        }

        for (const c of candidates) {
          const dist = Math.hypot(c.dx, c.dy);
          if (dist < bestDist) {
            const targetStringTiles = getStringTiles(dst.tile.stringId);
            if (!wouldStringsOverlap(draggedTiles, c.dx, c.dy, targetStringTiles)) {
              bestDist = dist;
              best = {
                sourceAnchor: src,
                targetAnchor: dst,
                dx: c.dx,
                dy: c.dy,
                glowX: c.glowX,
                glowY: c.glowY
              };
            }
          }
        }
      }
    }

    return best;
  }

  function wouldStringsOverlap(movingTiles, dx, dy, stationaryTiles) {
    for (const m of movingTiles) {
      const mb = tileBounds(m, dx, dy);
      for (const s of stationaryTiles) {
        const sb = tileBounds(s);
        if (boundsOverlap(mb, sb, 2)) {
          return true;
        }
      }
    }
    return false;
  }

  function applySnap(snap) {
    const srcTile = snap.sourceAnchor.tile;
    const dstTile = snap.targetAnchor.tile;
    const draggedGroup = getStringTiles(srcTile.stringId);

    for (const t of draggedGroup) {
      t.x += snap.dx;
      t.y += snap.dy;
    }

    if (snap.sourceAnchor.end === 'head') {
      srcTile.headLinkId = dstTile.id;
    } else {
      srcTile.tailLinkId = dstTile.id;
    }

    if (snap.targetAnchor.end === 'head') {
      dstTile.headLinkId = srcTile.id;
    } else {
      dstTile.tailLinkId = srcTile.id;
    }

    const mergedId = dstTile.stringId;
    for (const t of draggedGroup) {
      t.stringId = mergedId;
    }
    state.selectedStringId = mergedId;
    raiseStringToTop(mergedId);

    const mergedGroup = getStringTiles(mergedId);
    for (const t of mergedGroup) {
      triggerTileAnim(t.id, { scale: 1.07, flash: 1 });
    }
    spawnSnapParticles(snap.glowX, snap.glowY, COLOR_MAP[snap.sourceAnchor.color].hex);
    sound.playSnap(mergedGroup.length);
    if (navigator.vibrate) navigator.vibrate(12);

    checkWinCondition();
    updateHUD();
    requestRender();
  }

  // =========================================================================
  // 12. De-Link & Graph Component Splitting
  // =========================================================================
  function delinkTile(tile) {
    if (tile.headLinkId === null && tile.tailLinkId === null) return false;

    const snap = captureSnapshot();
    const affectedStringId = tile.stringId;
    const neighbors = [];

    if (tile.headLinkId !== null) {
      const n = getTileById(tile.headLinkId);
      if (n) {
        neighbors.push(n);
        if (n.headLinkId === tile.id) n.headLinkId = null;
        if (n.tailLinkId === tile.id) n.tailLinkId = null;
      }
      tile.headLinkId = null;
    }

    if (tile.tailLinkId !== null) {
      const n = getTileById(tile.tailLinkId);
      if (n) {
        neighbors.push(n);
        if (n.headLinkId === tile.id) n.headLinkId = null;
        if (n.tailLinkId === tile.id) n.tailLinkId = null;
      }
      tile.tailLinkId = null;
    }

    if (neighbors.length > 0) {
      let ax = 0, ay = 0;
      for (const n of neighbors) {
        ax += n.x;
        ay += n.y;
      }
      ax /= neighbors.length;
      ay /= neighbors.length;
      let vx = tile.x - ax;
      let vy = tile.y - ay;
      const len = Math.hypot(vx, vy) || 1;
      vx /= len;
      vy /= len;
      tile.x += Math.round(vx * 14);
      tile.y += Math.round(vy * 14);
    }

    const componentTiles = state.tiles.filter(t => t.stringId === affectedStringId);
    const visited = new Set();
    for (const start of componentTiles) {
      if (visited.has(start.id)) continue;
      const newStringId = `s${state.nextStringNum++}`;
      const queue = [start];
      visited.add(start.id);
      while (queue.length > 0) {
        const curr = queue.shift();
        curr.stringId = newStringId;
        for (const nextId of [curr.headLinkId, curr.tailLinkId]) {
          if (nextId && !visited.has(nextId)) {
            const nextTile = getTileById(nextId);
            if (nextTile) {
              visited.add(nextTile.id);
              queue.push(nextTile);
            }
          }
        }
      }
    }

    state.selectedStringId = tile.stringId;
    state.selectedTileId = tile.id;
    raiseStringToTop(tile.stringId);
    triggerTileAnim(tile.id, { scale: 1.12 });
    spawnSnapParticles(tile.x, tile.y, '#E63946', 8);

    state.levelSolved = false;
    pushUndo(snap);
    sound.playDelink();
    if (navigator.vibrate) navigator.vibrate(10);
    updateHUD();
    requestRender();
    return true;
  }

  // =========================================================================
  // 13. Win Check & Solution Reveal
  // =========================================================================
  function getDistinctStringCount() {
    const set = new Set();
    for (const t of state.tiles) set.add(t.stringId);
    return set.size;
  }

  function checkWinCondition() {
    if (state.levelSolved || state.solutionRevealed) return;
    if (
      state.deck.length === 0 &&
      state.tiles.length === state.totalTiles &&
      getDistinctStringCount() === 1
    ) {
      state.levelSolved = true;
      setDelinkMode(false);
      sound.playWin();
      spawnConfetti();
      els.winTitle.textContent = `Level ${state.level} Complete!`;
      els.winSubtitle.textContent = `All ${state.totalTiles} tiles linked into one continuous chain.`;
      setTimeout(() => {
        if (state.levelSolved) showModal(els.modalWin);
      }, 420);
    }
  }

  function revealSolution() {
    hideModal(els.modalGiveUp);
    setDelinkMode(false);
    state.solutionRevealed = true;
    state.levelSolved = false;
    state.undoStack = [];
    state.snapPreview = null;
    state.deck = [];

    const order = state.solutionOrder;
    const count = order.length;
    const perRow = Math.max(3, Math.min(6, Math.ceil(Math.sqrt(count * 1.4))));
    const mergedId = `s${state.nextStringNum++}`;

    // Rebuild all tiles from solutionOrder (including any that were still in the deck)
    state.tiles = [];
    let dir = 1;
    let rowCount = 0;
    let prevTile = null;

    for (let i = 0; i < count; i++) {
      const spec = order[i];
      const tile = {
        id: spec.id,
        headColor: spec.headColor,
        tailColor: spec.tailColor,
        x: 0,
        y: 0,
        rotation: 0,
        zIndex: state.nextZ++,
        width: TILE_WIDTH,
        length: TILE_LENGTH,
        stringId: mergedId,
        headLinkId: null,
        tailLinkId: null
      };

      if (i === 0) {
        tile.rotation = 0;
        tile.x = 0;
        tile.y = 0;
        rowCount = 1;
      } else if (rowCount >= perRow) {
        tile.rotation = 90;
        const prevTail = getEndAnchor(prevTile, 'tail');
        tile.x = prevTail.squareX;
        tile.y = prevTail.squareY + HALF_W + HALF_L;
        dir = -dir;
        rowCount = 0;
      } else if (prevTile.rotation === 90) {
        tile.rotation = dir === 1 ? 0 : 180;
        const prevTail = getEndAnchor(prevTile, 'tail');
        tile.x = prevTail.squareX + dir * (HALF_W + HALF_L);
        tile.y = prevTail.squareY;
        rowCount = 1;
      } else {
        tile.rotation = dir === 1 ? 0 : 180;
        const prevTail = getEndAnchor(prevTile, 'tail');
        tile.x = prevTail.tipX + dir * HALF_L;
        tile.y = prevTail.tipY;
        rowCount++;
      }

      if (prevTile) {
        prevTile.tailLinkId = tile.id;
        tile.headLinkId = prevTile.id;
      }

      state.tiles.push(tile);
      prevTile = tile;
      triggerTileAnim(tile.id, { scale: 1.06, flash: 0.8 });
    }

    els.solutionBanner.classList.remove('hidden');
    centerCameraSmooth();
    sound.playSnap(count);
    updateHUD();
    requestRender();
  }

  // =========================================================================
  // 14. Visual Effects (Animations & Particles)
  // =========================================================================
  function triggerTileAnim(tileId, props) {
    const existing = state.animations.get(tileId) || { scale: 1, flash: 0 };
    state.animations.set(tileId, { ...existing, ...props });
    requestRender();
  }

  function spawnSnapParticles(wx, wy, colorHex, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 1.8 + Math.random() * 3.0;
      state.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3.2,
        color: colorHex,
        life: 1,
        decay: 0.036 + Math.random() * 0.02
      });
    }
    requestRender();
  }

  function spawnConfetti() {
    const cx = state.tiles.reduce((s, t) => s + t.x, 0) / (state.tiles.length || 1);
    const cy = state.tiles.reduce((s, t) => s + t.y, 0) / (state.tiles.length || 1);
    for (let i = 0; i < 36; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6.0;
      const cKey = COLORS[Math.floor(Math.random() * COLORS.length)];
      state.particles.push({
        x: cx + (Math.random() - 0.5) * 140,
        y: cy + (Math.random() - 0.5) * 80,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 4 + Math.random() * 4.2,
        color: COLOR_MAP[cKey].hex,
        life: 1,
        decay: 0.016 + Math.random() * 0.012
      });
    }
    requestRender();
  }

  // =========================================================================
  // 15. Pointer, Touch & Keyboard Input
  // =========================================================================
  function isDelinkActive() {
    return state.delinkMode || state.xKeyHeld;
  }

  function setDelinkMode(active) {
    state.delinkMode = active;
    els.btnDelink.classList.toggle('active', active);
    els.btnDelink.setAttribute('aria-pressed', String(active));
    els.delinkBanner.classList.toggle('hidden', !active);
    canvas.classList.toggle('delink-mode', isDelinkActive());
    requestRender();
  }

  function hitTestTopTile(wx, wy) {
    let best = null;
    for (const t of state.tiles) {
      if (pointInTile(wx, wy, t)) {
        if (!best || t.zIndex > best.zIndex) best = t;
      }
    }
    return best;
  }

  function onPointerDown(e) {
    if (e.button === 2) return;
    canvas.setPointerCapture(e.pointerId);
    state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.cam.animating = false;

    if (state.pointers.size === 2) {
      state.drag = null;
      state.snapPreview = null;
      const pts = [...state.pointers.values()];
      state.pinch = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2
      };
      requestRender();
      return;
    }

    const w = screenToWorld(e.clientX, e.clientY);

    if (e.button === 1 || state.spaceHeld) {
      state.drag = {
        mode: 'pan',
        pointerId: e.pointerId,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        lastScreenX: e.clientX,
        lastScreenY: e.clientY,
        moved: false
      };
      canvas.classList.add('dragging');
      return;
    }

    const hit = hitTestTopTile(w.x, w.y);

    if (hit) {
      if (isDelinkActive()) {
        delinkTile(hit);
        return;
      }

      const preSnapshot = captureSnapshot();
      state.selectedStringId = hit.stringId;
      state.selectedTileId = hit.id;
      raiseStringToTop(hit.stringId);
      sound.playPickup();

      state.drag = {
        mode: 'tile',
        pointerId: e.pointerId,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        lastWorldX: w.x,
        lastWorldY: w.y,
        moved: false,
        tileId: hit.id,
        stringId: hit.stringId,
        preSnapshot
      };
      canvas.classList.add('dragging');
      requestRender();
    } else {
      state.drag = {
        mode: 'pan',
        pointerId: e.pointerId,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        lastScreenX: e.clientX,
        lastScreenY: e.clientY,
        moved: false
      };
      canvas.classList.add('dragging');
    }
  }

  function onPointerMove(e) {
    if (!state.pointers.has(e.pointerId)) return;
    state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (state.pointers.size === 2 && state.pinch) {
      const pts = [...state.pointers.values()];
      const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const newMidX = (pts[0].x + pts[1].x) / 2;
      const newMidY = (pts[0].y + pts[1].y) / 2;

      const worldBefore = screenToWorld(state.pinch.midX, state.pinch.midY);
      const scaleFactor = newDist / (state.pinch.dist || 1);
      state.cam.zoom = Math.max(0.35, Math.min(2.2, state.cam.zoom * scaleFactor));
      state.cam.x = newMidX - worldBefore.x * state.cam.zoom;
      state.cam.y = newMidY - worldBefore.y * state.cam.zoom;

      state.pinch = { dist: newDist, midX: newMidX, midY: newMidY };
      requestRender();
      return;
    }

    if (!state.drag || state.drag.pointerId !== e.pointerId) return;

    const totalDist = Math.hypot(e.clientX - state.drag.startScreenX, e.clientY - state.drag.startScreenY);
    if (totalDist > DRAG_THRESHOLD) {
      state.drag.moved = true;
    }

    if (state.drag.mode === 'pan') {
      state.cam.x += e.clientX - state.drag.lastScreenX;
      state.cam.y += e.clientY - state.drag.lastScreenY;
      state.drag.lastScreenX = e.clientX;
      state.drag.lastScreenY = e.clientY;
      requestRender();
    } else if (state.drag.mode === 'tile' && state.drag.moved) {
      const w = screenToWorld(e.clientX, e.clientY);
      const dx = w.x - state.drag.lastWorldX;
      const dy = w.y - state.drag.lastWorldY;
      state.drag.lastWorldX = w.x;
      state.drag.lastWorldY = w.y;

      const group = getStringTiles(state.drag.stringId);
      for (const t of group) {
        t.x += dx;
        t.y += dy;
      }

      state.snapPreview = findBestSnap(state.drag.stringId);
      requestRender();
    }
  }

  function onPointerUp(e) {
    state.pointers.delete(e.pointerId);
    if (state.pointers.size < 2) {
      state.pinch = null;
    }

    if (!state.drag || state.drag.pointerId !== e.pointerId) return;

    const drag = state.drag;
    state.drag = null;
    canvas.classList.remove('dragging');

    if (drag.mode === 'tile') {
      if (!drag.moved) {
        const tile = getTileById(drag.tileId);
        if (tile) {
          rotateString(tile.stringId, tile);
        }
      } else {
        const snap = findBestSnap(drag.stringId);
        pushUndo(drag.preSnapshot);
        if (snap) {
          applySnap(snap);
        } else {
          clampStringSoftBounds(drag.stringId);
        }
        // Automatically deal the next tile when the player moves/links the tile off the tray
        autoDealIfTrayClear();
      }
      state.snapPreview = null;
      requestRender();
    }
  }

  function clampStringSoftBounds(stringId) {
    const limit = 2600;
    const group = getStringTiles(stringId);
    let shiftX = 0, shiftY = 0;
    for (const t of group) {
      if (t.x > limit) shiftX = Math.min(shiftX, limit - t.x);
      if (t.x < -limit) shiftX = Math.max(shiftX, -limit - t.x);
      if (t.y > limit) shiftY = Math.min(shiftY, limit - t.y);
      if (t.y < -limit) shiftY = Math.max(shiftY, -limit - t.y);
    }
    if (shiftX !== 0 || shiftY !== 0) {
      for (const t of group) {
        t.x += shiftX;
        t.y += shiftY;
      }
    }
  }

  function onWheel(e) {
    e.preventDefault();
    state.cam.animating = false;
    const worldBefore = screenToWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    state.cam.zoom = Math.max(0.35, Math.min(2.2, state.cam.zoom * factor));
    state.cam.x = e.clientX - worldBefore.x * state.cam.zoom;
    state.cam.y = e.clientY - worldBefore.y * state.cam.zoom;
    requestRender();
  }

  function onContextMenu(e) {
    e.preventDefault();
    const w = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestTopTile(w.x, w.y);
    if (hit) {
      state.selectedStringId = hit.stringId;
      state.selectedTileId = hit.id;
      rotateString(hit.stringId, hit);
    }
  }

  function onKeyDown(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.code === 'Space') {
      state.spaceHeld = true;
      canvas.style.cursor = 'grab';
    } else if (e.key === 'x' || e.key === 'X') {
      if (!e.repeat) {
        state.xKeyHeld = true;
        canvas.classList.toggle('delink-mode', isDelinkActive());
        requestRender();
      }
    } else if ((e.key === 'd' || e.key === 'D') && !e.metaKey && !e.ctrlKey) {
      dealNextTile({ recordUndo: true, silent: false });
    } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey) {
      if (state.selectedStringId) {
        const pivot = getTileById(state.selectedTileId);
        rotateString(state.selectedStringId, pivot);
      }
    } else if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey) {
      centerCameraSmooth();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      performUndo();
    } else if (e.key === 'Escape') {
      if (state.delinkMode) setDelinkMode(false);
      hideModal(els.modalGiveUp);
      hideModal(els.modalHelp);
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space') {
      state.spaceHeld = false;
      canvas.style.cursor = '';
    } else if (e.key === 'x' || e.key === 'X') {
      state.xKeyHeld = false;
      canvas.classList.toggle('delink-mode', isDelinkActive());
      requestRender();
    }
  }

  // =========================================================================
  // 16. Fast Canvas Renderer (Cached Shadows & On-Demand Frames)
  // =========================================================================
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    state.viewport = { w, h, dpr };
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    requestRender();
  }

  function drawDealTray(isDark) {
    if (state.deck.length === 0 || state.solutionRevealed) return;
    const cx = state.viewport.w / 2;
    const cy = state.viewport.h - TRAY_BOTTOM_OFFSET;
    const tw = (TILE_LENGTH + 26) * Math.min(1, state.cam.zoom);
    const th = (TILE_WIDTH + 24) * Math.min(1, state.cam.zoom);

    ctx.save();
    drawRoundedHalf(ctx, cx - tw / 2, cy - th / 2, tw, th, [16, 16, 16, 16]);
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(31, 36, 43, 0.035)';
    ctx.fill();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(31, 36, 43, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle label above the tray
    ctx.setLineDash([]);
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.42)' : 'rgba(31, 36, 43, 0.42)';
    ctx.fillText(`Next tile · ${state.deck.length} remaining`, cx, cy - th / 2 - 6);
    ctx.restore();
  }

  function drawTile(tile, isDark, isDragged, isSelected) {
    const anim = state.animations.get(tile.id);
    const animScale = anim ? anim.scale : 1;
    const flash = anim ? anim.flash : 0;
    const liftScale = isDragged ? 1.045 : 1;
    const totalScale = animScale * liftScale;

    ctx.save();
    ctx.translate(tile.x, tile.y);
    ctx.rotate((tile.rotation * Math.PI) / 180);
    ctx.scale(totalScale, totalScale);

    // Pre-rendered shadow sprite (zero shadowBlur cost!)
    const sp = isDark
      ? (isDragged ? shadowSprites.darkLift : shadowSprites.darkRest)
      : (isDragged ? shadowSprites.lightLift : shadowSprites.lightRest);
    ctx.drawImage(sp.canvas, -sp.w / 2, -sp.h / 2, sp.w, sp.h);

    // Head half (left)
    drawRoundedHalf(ctx, -HALF_L, -HALF_W, HALF_L, TILE_WIDTH, [CORNER_RADIUS, 0, 0, CORNER_RADIUS]);
    ctx.fillStyle = COLOR_MAP[tile.headColor].hex;
    ctx.fill();

    // Tail half (right)
    drawRoundedHalf(ctx, 0, -HALF_W, HALF_L, TILE_WIDTH, [0, CORNER_RADIUS, CORNER_RADIUS, 0]);
    ctx.fillStyle = COLOR_MAP[tile.tailColor].hex;
    ctx.fill();

    // Cached matte tactile highlight
    drawRoundedHalf(ctx, -HALF_L, -HALF_W, TILE_LENGTH, TILE_WIDTH, [CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS]);
    ctx.fillStyle = tileHighlightGrad;
    ctx.fill();

    // Center divider seam
    ctx.beginPath();
    ctx.moveTo(0, -HALF_W + 4);
    ctx.lineTo(0, HALF_W - 4);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crisp outer border
    drawRoundedHalf(ctx, -HALF_L + 0.75, -HALF_W + 0.75, TILE_LENGTH - 1.5, TILE_WIDTH - 1.5, [CORNER_RADIUS - 0.5, CORNER_RADIUS - 0.5, CORNER_RADIUS - 0.5, CORNER_RADIUS - 0.5]);
    const hasWhite = tile.headColor === 'white' || tile.tailColor === 'white';
    const hasBlack = tile.headColor === 'black' || tile.tailColor === 'black';
    if (!isDark && hasWhite) {
      ctx.strokeStyle = 'rgba(31, 36, 43, 0.24)';
      ctx.lineWidth = 1.5;
    } else if (isDark && hasBlack) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
    } else {
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)';
      ctx.lineWidth = 1;
    }
    ctx.stroke();

    // Bond indicators on linked ends
    if (tile.headLinkId !== null) {
      drawBondIndicator(ctx, -HALF_L + 7, 0, tile.headColor);
    }
    if (tile.tailLinkId !== null) {
      drawBondIndicator(ctx, HALF_L - 7, 0, tile.tailColor);
    }

    // Snap flash overlay
    if (flash > 0.01) {
      drawRoundedHalf(ctx, -HALF_L, -HALF_W, TILE_LENGTH, TILE_WIDTH, [CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS]);
      ctx.fillStyle = `rgba(255, 255, 255, ${(flash * 0.32).toFixed(3)})`;
      ctx.fill();
    }

    // Selection outline
    if (isSelected && !isDragged && !state.levelSolved) {
      drawRoundedHalf(ctx, -HALF_L - 2, -HALF_W - 2, TILE_LENGTH + 4, TILE_WIDTH + 4, [CORNER_RADIUS + 2, CORNER_RADIUS + 2, CORNER_RADIUS + 2, CORNER_RADIUS + 2]);
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.35)' : 'rgba(58, 134, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // De-link highlight
    if (isDelinkActive() && (tile.headLinkId !== null || tile.tailLinkId !== null)) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      drawRoundedHalf(ctx, -HALF_L - 3, -HALF_W - 3, TILE_LENGTH + 6, TILE_WIDTH + 6, [CORNER_RADIUS + 3, CORNER_RADIUS + 3, CORNER_RADIUS + 3, CORNER_RADIUS + 3]);
      ctx.strokeStyle = 'rgba(230, 57, 70, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawBondIndicator(c, x, y, colorKey) {
    c.beginPath();
    c.arc(x, y, 3.2, 0, Math.PI * 2);
    c.fillStyle = colorKey === 'white' || colorKey === 'yellow'
      ? 'rgba(31, 36, 43, 0.35)'
      : 'rgba(255, 255, 255, 0.55)';
    c.fill();
  }

  function drawBackground(isDark) {
    const { w, h } = state.viewport;
    ctx.fillStyle = isDark ? '#1E1F24' : '#EFECE6';
    ctx.fillRect(0, 0, w, h);

    // Lightweight world-space dot grid
    const spacing = 48 * state.cam.zoom;
    if (spacing >= 20) {
      const startX = ((state.cam.x % spacing) + spacing) % spacing;
      const startY = ((state.cam.y % spacing) + spacing) % spacing;
      ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(31, 36, 43, 0.055)';
      const r = Math.max(1, 1.3 * Math.min(1, state.cam.zoom));
      for (let x = startX; x < w; x += spacing) {
        for (let y = startY; y < h; y += spacing) {
          ctx.fillRect(x, y, r, r);
        }
      }
    }
  }

  function drawSnapPreview(now) {
    if (!state.snapPreview) return;
    const { glowX, glowY, sourceAnchor } = state.snapPreview;
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.012);
    const hex = COLOR_MAP[sourceAnchor.color].hex;

    ctx.save();
    ctx.beginPath();
    ctx.arc(glowX, glowY, 16 + pulse * 9, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.globalAlpha = 0.24 + pulse * 0.18;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(glowX, glowY, 9 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.restore();
  }

  function stepAnimations() {
    if (state.cam.animating) {
      const ease = 0.14;
      state.cam.x += (state.cam.targetX - state.cam.x) * ease;
      state.cam.y += (state.cam.targetY - state.cam.y) * ease;
      state.cam.zoom += (state.cam.targetZoom - state.cam.zoom) * ease;
      if (
        Math.abs(state.cam.targetX - state.cam.x) < 0.5 &&
        Math.abs(state.cam.targetY - state.cam.y) < 0.5 &&
        Math.abs(state.cam.targetZoom - state.cam.zoom) < 0.002
      ) {
        state.cam.x = state.cam.targetX;
        state.cam.y = state.cam.targetY;
        state.cam.zoom = state.cam.targetZoom;
        state.cam.animating = false;
      }
    }

    for (const [id, anim] of state.animations.entries()) {
      anim.scale += (1 - anim.scale) * 0.2;
      anim.flash *= 0.85;
      if (Math.abs(anim.scale - 1) < 0.003 && anim.flash < 0.01) {
        state.animations.delete(id);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= p.decay;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }

  function render(now) {
    state.rafId = null;
    stepAnimations();

    const isDark = document.body.dataset.theme === 'dark';
    const { dpr } = state.viewport;

    ctx.save();
    ctx.scale(dpr, dpr);

    drawBackground(isDark);
    drawDealTray(isDark);

    ctx.save();
    ctx.translate(state.cam.x, state.cam.y);
    ctx.scale(state.cam.zoom, state.cam.zoom);

    const sorted = [...state.tiles].sort((a, b) => a.zIndex - b.zIndex);
    const draggedStringId = state.drag && state.drag.mode === 'tile' && state.drag.moved ? state.drag.stringId : null;

    for (const tile of sorted) {
      const isDragged = draggedStringId !== null && tile.stringId === draggedStringId;
      const isSelected = state.selectedStringId !== null && tile.stringId === state.selectedStringId;
      drawTile(tile, isDark, isDragged, isSelected);
    }

    drawSnapPreview(now);

    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();

    if (needsContinuousRender()) {
      requestRender();
    }
  }

  // =========================================================================
  // 17. HUD, Theme, Sound & Modals
  // =========================================================================
  function updateHUD() {
    els.levelLabel.textContent = `Level ${state.level}`;
    els.btnPrevLevel.disabled = state.level <= 1;
    els.btnUndo.disabled = state.undoStack.length === 0;

    const inDeck = state.deck.length;
    els.btnDeal.disabled = inDeck === 0 || state.solutionRevealed;
    els.dealLabel.textContent = inDeck > 0 ? `Next (${inDeck})` : 'Next';

    const total = state.totalTiles;
    const groups = getDistinctStringCount() + inDeck;
    const linksNeeded = Math.max(0, groups - 1);

    if (state.levelSolved) {
      els.remainingPill.textContent = `All ${total} tiles linked!`;
      els.remainingPill.classList.add('solved');
    } else if (state.solutionRevealed) {
      els.remainingPill.textContent = `${total} tiles · Solution`;
      els.remainingPill.classList.remove('solved');
    } else if (inDeck > 0) {
      els.remainingPill.textContent = `${inDeck} in deck · ${linksNeeded} link${linksNeeded === 1 ? '' : 's'} left`;
      els.remainingPill.classList.remove('solved');
    } else {
      const unlinkedCount = state.tiles.filter(t => t.headLinkId === null && t.tailLinkId === null).length;
      if (unlinkedCount > 0) {
        els.remainingPill.textContent = `${unlinkedCount} unlinked · ${linksNeeded} link${linksNeeded === 1 ? '' : 's'} left`;
      } else {
        els.remainingPill.textContent = `${groups} strings · ${linksNeeded} link${linksNeeded === 1 ? '' : 's'} left`;
      }
      els.remainingPill.classList.remove('solved');
    }
  }

  function applyTheme(theme) {
    document.body.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    const isDark = theme === 'dark';
    els.iconThemeDark.classList.toggle('hidden', isDark);
    els.iconThemeLight.classList.toggle('hidden', !isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#1E1F24' : '#EFECE6');
    requestRender();
  }

  function applySoundUI() {
    els.iconSoundOn.classList.toggle('hidden', !sound.enabled);
    els.iconSoundOff.classList.toggle('hidden', sound.enabled);
    els.btnSound.setAttribute('aria-pressed', String(sound.enabled));
  }

  function showModal(el) {
    el.classList.remove('hidden');
  }

  function hideModal(el) {
    el.classList.add('hidden');
  }

  // =========================================================================
  // 18. Wire Up Events & Initialize
  // =========================================================================
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resizeCanvas);

  els.btnPrevLevel.addEventListener('click', () => {
    if (state.level > 1) generateLevel(state.level - 1);
  });

  els.btnNextLevel.addEventListener('click', () => {
    generateLevel(state.level + 1);
  });

  els.btnSound.addEventListener('click', () => {
    sound.enabled = !sound.enabled;
    localStorage.setItem(STORAGE_KEYS.sound, String(sound.enabled));
    applySoundUI();
    if (sound.enabled) sound.playRotate();
  });

  els.btnTheme.addEventListener('click', () => {
    applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
  });

  els.btnHelp.addEventListener('click', () => showModal(els.modalHelp));
  els.btnHelpClose.addEventListener('click', () => hideModal(els.modalHelp));
  els.modalHelp.addEventListener('click', e => {
    if (e.target === els.modalHelp) hideModal(els.modalHelp);
  });

  els.btnGiveUp.addEventListener('click', () => {
    els.giveUpTitle.textContent = `Give up on Level ${state.level}?`;
    showModal(els.modalGiveUp);
  });

  els.btnRevealSolution.addEventListener('click', revealSolution);
  els.btnGiveUpReset.addEventListener('click', () => startDeck(state.solutionOrder));
  els.btnGiveUpCancel.addEventListener('click', () => hideModal(els.modalGiveUp));
  els.modalGiveUp.addEventListener('click', e => {
    if (e.target === els.modalGiveUp) hideModal(els.modalGiveUp);
  });

  els.btnSolutionRetry.addEventListener('click', () => startDeck(state.solutionOrder));
  els.btnSolutionNext.addEventListener('click', () => generateLevel(state.level + 1));

  els.btnDeal.addEventListener('click', () => dealNextTile({ recordUndo: true, silent: false }));
  els.btnDelink.addEventListener('click', () => setDelinkMode(!state.delinkMode));

  els.btnRotate.addEventListener('click', () => {
    if (state.selectedStringId) {
      const pivot = getTileById(state.selectedTileId);
      rotateString(state.selectedStringId, pivot);
    } else if (state.tiles.length > 0) {
      const top = [...state.tiles].sort((a, b) => b.zIndex - a.zIndex)[0];
      state.selectedStringId = top.stringId;
      state.selectedTileId = top.id;
      rotateString(top.stringId, top);
    }
  });

  els.btnUndo.addEventListener('click', performUndo);
  els.btnReset.addEventListener('click', () => startDeck(state.solutionOrder));
  els.btnCenter.addEventListener('click', centerCameraSmooth);

  els.btnWinAdmire.addEventListener('click', () => hideModal(els.modalWin));
  els.btnWinNext.addEventListener('click', () => generateLevel(state.level + 1));

  // Initial boot
  resizeCanvas();
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
  applyTheme(savedTheme);
  applySoundUI();
  generateLevel(state.level);

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
