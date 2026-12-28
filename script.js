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
  const SNAP_RADIUS = 26; // Magnetic snap proximity threshold
  const DRAG_THRESHOLD = 6; // Pixels before pointerdown becomes a drag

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

      // Soft ceramic clack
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

      // Ascending muted chime based on chain length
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

  // Returns anchor info for 'head' or 'tail' of a tile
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

  function gaussianRandom() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  // =========================================================================
  // 4. Game State & DOM References
  // =========================================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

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
    tiles: [],
    solutionOrder: [], // [{ id, headColor, tailColor }]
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

    // Camera (world-to-screen: screen = world * zoom + pan)
    cam: {
      x: 0,
      y: 0,
      zoom: 1,
      targetX: 0,
      targetY: 0,
      targetZoom: 1,
      animating: false
    },

    // Active pointer interaction
    pointers: new Map(),
    drag: null, // { mode: 'tile'|'pan', pointerId, startScreenX, startScreenY, lastWorldX, lastWorldY, moved, tileId, stringId, preSnapshot }
    pinch: null, // { dist, midX, midY }
    snapPreview: null, // { sourceAnchor, targetAnchor, dx, dy }

    // Visual effects
    particles: [],
    animations: new Map(), // tileId -> { scaleVel, scale, popX, popY, flash }
    viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 }
  };

  // =========================================================================
  // 5. Coordinate Transforms & Camera
  // =========================================================================
  function screenToWorld(sx, sy) {
    return {
      x: (sx - state.cam.x) / state.cam.zoom,
      y: (sy - state.cam.y) / state.cam.zoom
    };
  }

  function worldToScreen(wx, wy) {
    return {
      x: wx * state.cam.zoom + state.cam.x,
      y: wy * state.cam.zoom + state.cam.y
    };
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
    const padY = 130;
    const bw = Math.max(200, maxX - minX + padX * 2);
    const bh = Math.max(200, maxY - minY + padY * 2);
    const fitZoom = Math.min(1.15, Math.max(0.4, Math.min(state.viewport.w / bw, state.viewport.h / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    state.cam.targetZoom = fitZoom;
    state.cam.targetX = state.viewport.w / 2 - cx * fitZoom;
    state.cam.targetY = state.viewport.h / 2 - cy * fitZoom;
    state.cam.animating = true;
  }

  // =========================================================================
  // 6. Level Generation & Realistic Bottom Tile Heap
  // =========================================================================
  function generateLevel(levelNum) {
    state.level = Math.max(1, levelNum);
    localStorage.setItem(STORAGE_KEYS.level, String(state.level));

    const tileCount = state.level + 3; // Level N -> N + 3 tiles
    const paletteCount = Math.min(COLORS.length, Math.max(4, Math.min(10, 3 + Math.ceil(state.level * 1.1))));

    // Shuffle palette and pick active subset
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
    dealTilesToHeap(solutionOrder);
  }

  function dealTilesToHeap(solutionOrder) {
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

    // Shuffle order before dealing into heap
    const shuffled = [...solutionOrder].sort(() => Math.random() - 0.5);

    const vw = state.viewport.w;
    const vh = state.viewport.h;
    const heapCenterY = vh * 0.25; // Lower region in world space (origin is screen center)
    const spreadX = Math.min(vw * 0.26, 170 + shuffled.length * 7);
    const spreadY = Math.min(vh * 0.11, 55 + shuffled.length * 2.5);
    const maxOffsetX = Math.max(100, vw * 0.38 - HALF_L);
    const maxOffsetY = Math.max(45, vh * 0.16);

    const rotations = [0, 90, 180, 270];

    shuffled.forEach((spec, idx) => {
      // Randomly flip head/tail when dealing so player rotates to match
      const flip = Math.random() < 0.5;
      const headColor = flip ? spec.tailColor : spec.headColor;
      const tailColor = flip ? spec.headColor : spec.tailColor;

      // Gaussian-biased placement so center of heap is thicker
      const gx = Math.max(-maxOffsetX, Math.min(maxOffsetX, gaussianRandom() * spreadX * 0.55));
      const gy = Math.max(-maxOffsetY, Math.min(maxOffsetY, gaussianRandom() * spreadY * 0.55));

      const rot = rotations[Math.floor(Math.random() * rotations.length)];

      state.tiles.push({
        id: spec.id,
        headColor,
        tailColor,
        x: Math.round(gx),
        y: Math.round(heapCenterY + gy),
        rotation: rot,
        zIndex: state.nextZ++,
        width: TILE_WIDTH,
        length: TILE_LENGTH,
        stringId: `s${state.nextStringNum++}`,
        headLinkId: null,
        tailLinkId: null
      });
    });

    updateHUD();
  }

  // =========================================================================
  // 7. Tile / String Graph Utilities & Undo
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

  function isTileBuried(tile) {
    const tb = tileBounds(tile);
    for (const other of state.tiles) {
      if (other.stringId === tile.stringId) continue;
      if (other.zIndex > tile.zIndex) {
        const ob = tileBounds(other);
        if (boundsOverlap(tb, ob, 4)) {
          return true;
        }
      }
    }
    return false;
  }

  function captureSnapshot() {
    return state.tiles.map(t => ({
      id: t.id,
      x: t.x,
      y: t.y,
      rotation: t.rotation,
      zIndex: t.zIndex,
      stringId: t.stringId,
      headLinkId: t.headLinkId,
      tailLinkId: t.tailLinkId
    }));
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
    const map = new Map(snap.map(s => [s.id, s]));
    for (const t of state.tiles) {
      const s = map.get(t.id);
      if (s) {
        t.x = s.x;
        t.y = s.y;
        t.rotation = s.rotation;
        t.zIndex = s.zIndex;
        t.stringId = s.stringId;
        t.headLinkId = s.headLinkId;
        t.tailLinkId = s.tailLinkId;
      }
    }
    state.levelSolved = false;
    state.solutionRevealed = false;
    els.solutionBanner.classList.add('hidden');
    hideModal(els.modalWin);
    sound.playRotate();
    updateHUD();
  }

  // =========================================================================
  // 8. Rotation (Strict 90° Increments)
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
  }

  // =========================================================================
  // 9. Magnetic Snap Detection (Non-Branching: Straight + 90° L-Corners)
  // =========================================================================
  function findBestSnap(draggedStringId) {
    const draggedTiles = getStringTiles(draggedStringId);
    if (draggedTiles.length === 0) return null;

    // Collect free (unlinked) anchors on the dragged string
    const draggedAnchors = [];
    for (const t of draggedTiles) {
      if (t.headLinkId === null) draggedAnchors.push(getEndAnchor(t, 'head'));
      if (t.tailLinkId === null) draggedAnchors.push(getEndAnchor(t, 'tail'));
    }
    if (draggedAnchors.length === 0) return null;

    // Collect free (unlinked) anchors on stationary, unburied tiles
    const targetAnchors = [];
    for (const t of state.tiles) {
      if (t.stringId === draggedStringId) continue;
      if (isTileBuried(t)) continue; // Cannot snap to buried tiles in the heap
      if (t.headLinkId === null) targetAnchors.push(getEndAnchor(t, 'head'));
      if (t.tailLinkId === null) targetAnchors.push(getEndAnchor(t, 'tail'));
    }

    let best = null;
    let bestDist = SNAP_RADIUS;

    for (const src of draggedAnchors) {
      for (const dst of targetAnchors) {
        if (src.color !== dst.color) continue;

        const dot = src.nx * dst.nx + src.ny * dst.ny;
        // dot === 1 means parallel same-direction side-by-side -> disallowed
        if (dot === 1) continue;

        const candidates = [];
        if (dot === -1) {
          // Straight collinear end-to-end snap
          candidates.push({
            dx: dst.tipX - src.tipX,
            dy: dst.tipY - src.tipY,
            glowX: dst.tipX,
            glowY: dst.tipY
          });
        } else if (dot === 0) {
          // 90° L-corner flush snap (two valid flush-corner configurations)
          // Config A: src tip meets dst's end-side
          const ax = dst.squareX - src.nx * HALF_W;
          const ay = dst.squareY - src.ny * HALF_W;
          candidates.push({
            dx: ax - src.tipX,
            dy: ay - src.tipY,
            glowX: ax,
            glowY: ay
          });

          // Config B: dst tip meets src's end-side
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
            // Check no overlap between dragged string at snapped position and target string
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
        // Allow flush edge contact (margin = 2px)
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

    // Translate entire dragged string flush
    for (const t of draggedGroup) {
      t.x += snap.dx;
      t.y += snap.dy;
    }

    // Link the two ends (strictly 1 link per end)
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

    // Merge stringIds
    const mergedId = dstTile.stringId;
    for (const t of draggedGroup) {
      t.stringId = mergedId;
    }
    state.selectedStringId = mergedId;
    raiseStringToTop(mergedId);

    // Juice: bounce + particles + sound + haptic
    const mergedGroup = getStringTiles(mergedId);
    for (const t of mergedGroup) {
      triggerTileAnim(t.id, { scale: 1.07, flash: 1 });
    }
    spawnSnapParticles(snap.glowX, snap.glowY, COLOR_MAP[snap.sourceAnchor.color].hex);
    sound.playSnap(mergedGroup.length);
    if (navigator.vibrate) navigator.vibrate(12);

    checkWinCondition();
    updateHUD();
  }

  // =========================================================================
  // 10. De-Link & Graph Component Splitting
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

    // Slight pop separation away from former neighbors' average center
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

    // BFS over all tiles previously in affectedStringId to reassign connected components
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
    return true;
  }

  // =========================================================================
  // 11. Win Check & Solution Reveal
  // =========================================================================
  function getDistinctStringCount() {
    const set = new Set();
    for (const t of state.tiles) set.add(t.stringId);
    return set.size;
  }

  function checkWinCondition() {
    if (state.levelSolved || state.solutionRevealed) return;
    if (state.tiles.length > 0 && getDistinctStringCount() === 1) {
      state.levelSolved = true;
      setDelinkMode(false);
      sound.playWin();
      spawnConfetti();
      els.winTitle.textContent = `Level ${state.level} Complete!`;
      els.winSubtitle.textContent = `All ${state.tiles.length} tiles linked into one continuous chain.`;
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

    // Arrange tiles into a clean horizontal snake/serpentine chain
    const order = state.solutionOrder;
    const count = order.length;
    const perRow = Math.max(3, Math.min(6, Math.ceil(Math.sqrt(count * 1.4))));
    const mergedId = `s${state.nextStringNum++}`;

    // Build positions along a clean snake:
    // Row 0 goes right (0°), then a vertical turn tile (90°), Row 1 goes left (180°), etc.
    let cx = 0;
    let cy = 0;
    let dir = 1; // +1 right, -1 left
    let rowCount = 0;
    let prevTile = null;

    const placed = [];

    for (let i = 0; i < count; i++) {
      const spec = order[i];
      const tile = getTileById(spec.id);
      if (!tile) continue;

      // Ensure headColor/tailColor matches solution orientation
      const flipped = tile.headColor !== spec.headColor || tile.tailColor !== spec.tailColor;
      if (flipped) {
        const tmp = tile.headColor;
        tile.headColor = tile.tailColor;
        tile.tailColor = tmp;
      }

      tile.headLinkId = null;
      tile.tailLinkId = null;
      tile.stringId = mergedId;
      tile.zIndex = state.nextZ++;

      if (i === 0) {
        tile.rotation = 0;
        tile.x = 0;
        tile.y = 0;
        rowCount = 1;
      } else if (rowCount >= perRow) {
        // Vertical turn down (90°: head is top, tail is bottom)
        tile.rotation = 90;
        const prevTail = getEndAnchor(prevTile, 'tail');
        // Flush corner: head tip meets prev's bottom end-side
        tile.x = prevTail.squareX;
        tile.y = prevTail.squareY + HALF_W + HALF_L;
        dir = -dir;
        rowCount = 0;
      } else if (prevTile.rotation === 90) {
        // Turning from vertical into horizontal
        tile.rotation = dir === 1 ? 0 : 180;
        const prevTail = getEndAnchor(prevTile, 'tail');
        tile.x = prevTail.squareX + dir * (HALF_W + HALF_L);
        tile.y = prevTail.squareY;
        rowCount = 1;
      } else {
        // Straight horizontal continuation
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

      prevTile = tile;
      placed.push(tile);
      triggerTileAnim(tile.id, { scale: 1.06, flash: 0.8 });
    }

    els.solutionBanner.classList.remove('hidden');
    centerCameraSmooth();
    sound.playSnap(count);
    updateHUD();
  }

  // =========================================================================
  // 12. Visual Effects (Animations & Particles)
  // =========================================================================
  function triggerTileAnim(tileId, props) {
    const existing = state.animations.get(tileId) || { scale: 1, flash: 0 };
    state.animations.set(tileId, { ...existing, ...props });
  }

  function spawnSnapParticles(wx, wy, colorHex, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 1.8 + Math.random() * 3.2;
      state.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3.5,
        color: colorHex,
        life: 1,
        decay: 0.032 + Math.random() * 0.02
      });
    }
  }

  function spawnConfetti() {
    const cx = state.tiles.reduce((s, t) => s + t.x, 0) / (state.tiles.length || 1);
    const cy = state.tiles.reduce((s, t) => s + t.y, 0) / (state.tiles.length || 1);
    for (let i = 0; i < 42; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6.5;
      const cKey = COLORS[Math.floor(Math.random() * COLORS.length)];
      state.particles.push({
        x: cx + (Math.random() - 0.5) * 140,
        y: cy + (Math.random() - 0.5) * 80,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 4 + Math.random() * 4.5,
        color: COLOR_MAP[cKey].hex,
        life: 1,
        decay: 0.014 + Math.random() * 0.012
      });
    }
  }

  // =========================================================================
  // 13. Pointer, Touch & Keyboard Input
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
  }

  function hitTestTopTile(wx, wy) {
    // Evaluate in descending zIndex order so topmost tile in heap is always selected
    const sorted = [...state.tiles].sort((a, b) => b.zIndex - a.zIndex);
    for (const t of sorted) {
      if (pointInTile(wx, wy, t)) return t;
    }
    return null;
  }

  function onPointerDown(e) {
    if (e.button === 2) return; // Right-click handled by contextmenu
    canvas.setPointerCapture(e.pointerId);
    state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.cam.animating = false;

    // Two-finger pinch/pan on touch
    if (state.pointers.size === 2) {
      state.drag = null;
      state.snapPreview = null;
      const pts = [...state.pointers.values()];
      state.pinch = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2
      };
      return;
    }

    const w = screenToWorld(e.clientX, e.clientY);

    // Middle-click or Space+drag always pans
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
    } else {
      // Dragging empty canvas pans the workspace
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

    // Pinch zoom + pan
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

      // Live magnetic snap preview
      state.snapPreview = findBestSnap(state.drag.stringId);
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
        // Single click/tap without drag -> Rotate 90°
        const tile = getTileById(drag.tileId);
        if (tile) {
          rotateString(tile.stringId, tile);
        }
      } else {
        // Dragged: check magnetic snap on release
        const snap = findBestSnap(drag.stringId);
        pushUndo(drag.preSnapshot);
        if (snap) {
          applySnap(snap);
        } else {
          // Soft bounds clamp so tiles aren't lost off-world
          clampStringSoftBounds(drag.stringId);
        }
      }
      state.snapPreview = null;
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
      }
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
    }
  }

  // =========================================================================
  // 14. Canvas Renderer (60fps Loop)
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
  }

  function drawRoundedHalf(ctx, x, y, w, h, radii) {
    const [tl, tr, br, bl] = radii;
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    if (tr) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    if (br) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    if (bl) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    if (tl) ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  function drawTile(tile, isDark, isDragged, isSelected, minZ, maxZ) {
    const anim = state.animations.get(tile.id);
    const animScale = anim ? anim.scale : 1;
    const flash = anim ? anim.flash : 0;
    const liftScale = isDragged ? 1.045 : 1;
    const totalScale = animScale * liftScale;

    // Normalized depth in heap for subtle depth shading
    const depthRatio = maxZ > minZ ? (tile.zIndex - minZ) / (maxZ - minZ) : 1;

    ctx.save();
    ctx.translate(tile.x, tile.y);
    ctx.rotate((tile.rotation * Math.PI) / 180);
    ctx.scale(totalScale, totalScale);

    // Drop shadow (wider & softer when lifted/dragged, tighter when lower in heap)
    ctx.save();
    drawRoundedHalf(ctx, -HALF_L, -HALF_W, TILE_LENGTH, TILE_WIDTH, [CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS]);
    if (isDragged) {
      ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(20, 24, 34, 0.28)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 12;
    } else {
      const blur = 5 + depthRatio * 7;
      const offY = 2 + depthRatio * 3.5;
      ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(20, 24, 34, 0.2)';
      ctx.shadowBlur = blur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = offY;
    }
    ctx.fillStyle = isDark ? '#2B2E36' : '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Head half (left: -HALF_L to 0)
    const headHex = COLOR_MAP[tile.headColor].hex;
    drawRoundedHalf(ctx, -HALF_L, -HALF_W, HALF_L, TILE_WIDTH, [CORNER_RADIUS, 0, 0, CORNER_RADIUS]);
    ctx.fillStyle = headHex;
    ctx.fill();

    // Tail half (right: 0 to +HALF_L)
    const tailHex = COLOR_MAP[tile.tailColor].hex;
    drawRoundedHalf(ctx, 0, -HALF_W, HALF_L, TILE_WIDTH, [0, CORNER_RADIUS, CORNER_RADIUS, 0]);
    ctx.fillStyle = tailHex;
    ctx.fill();

    // Subtle matte tactile top highlight
    const grad = ctx.createLinearGradient(0, -HALF_W, 0, HALF_W);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
    drawRoundedHalf(ctx, -HALF_L, -HALF_W, TILE_LENGTH, TILE_WIDTH, [CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS]);
    ctx.fillStyle = grad;
    ctx.fill();

    // Slight dimmer overlay for deeper tiles in the heap (not dragged)
    if (!isDragged && depthRatio < 0.7 && tile.headLinkId === null && tile.tailLinkId === null) {
      const dimAlpha = (0.7 - depthRatio) * 0.14;
      drawRoundedHalf(ctx, -HALF_L, -HALF_W, TILE_LENGTH, TILE_WIDTH, [CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS, CORNER_RADIUS]);
      ctx.fillStyle = `rgba(0, 0, 0, ${dimAlpha.toFixed(3)})`;
      ctx.fill();
    }

    // Center divider seam
    ctx.beginPath();
    ctx.moveTo(0, -HALF_W + 4);
    ctx.lineTo(0, HALF_W - 4);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crisp outer border (especially important for White tiles on light bg, Black on dark bg)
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

    // Subtle magnetic bond indicator dots on linked ends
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

    // Selection outline (subtle) or De-link hoverable outline
    if (isSelected && !isDragged && !state.levelSolved) {
      drawRoundedHalf(ctx, -HALF_L - 2, -HALF_W - 2, TILE_LENGTH + 4, TILE_WIDTH + 4, [CORNER_RADIUS + 2, CORNER_RADIUS + 2, CORNER_RADIUS + 2, CORNER_RADIUS + 2]);
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.35)' : 'rgba(58, 134, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // In De-link mode, highlight linked tiles with a subtle dashed ring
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

  function drawBondIndicator(ctx, x, y, colorKey) {
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = colorKey === 'white' || colorKey === 'yellow'
      ? 'rgba(31, 36, 43, 0.35)'
      : 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
  }

  function drawBackground(isDark) {
    const { w, h } = state.viewport;
    ctx.fillStyle = isDark ? '#1E1F24' : '#EFECE6';
    ctx.fillRect(0, 0, w, h);

    // Subtle dot grid in world space so panning/zooming feels grounded
    const spacing = 48;
    const zoom = state.cam.zoom;
    const screenSpacing = spacing * zoom;
    if (screenSpacing >= 16) {
      const startX = ((state.cam.x % screenSpacing) + screenSpacing) % screenSpacing;
      const startY = ((state.cam.y % screenSpacing) + screenSpacing) % screenSpacing;
      ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(31, 36, 43, 0.055)';
      const r = Math.max(1, 1.3 * Math.min(1, zoom));
      for (let x = startX; x < w; x += screenSpacing) {
        for (let y = startY; y < h; y += screenSpacing) {
          ctx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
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
    // Smooth camera animation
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

    // Tile bounce & flash decay
    for (const [id, anim] of state.animations.entries()) {
      anim.scale += (1 - anim.scale) * 0.18;
      anim.flash *= 0.86;
      if (Math.abs(anim.scale - 1) < 0.002 && anim.flash < 0.01) {
        state.animations.delete(id);
      }
    }

    // Particles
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
    stepAnimations();

    const isDark = document.body.dataset.theme === 'dark';
    const { dpr } = state.viewport;

    ctx.save();
    ctx.scale(dpr, dpr);

    drawBackground(isDark);

    // Apply camera transform
    ctx.save();
    ctx.translate(state.cam.x, state.cam.y);
    ctx.scale(state.cam.zoom, state.cam.zoom);

    // Render tiles in ascending zIndex order
    const sorted = [...state.tiles].sort((a, b) => a.zIndex - b.zIndex);
    const minZ = sorted.length ? sorted[0].zIndex : 0;
    const maxZ = sorted.length ? sorted[sorted.length - 1].zIndex : 1;
    const draggedStringId = state.drag && state.drag.mode === 'tile' && state.drag.moved ? state.drag.stringId : null;

    for (const tile of sorted) {
      const isDragged = draggedStringId !== null && tile.stringId === draggedStringId;
      const isSelected = state.selectedStringId !== null && tile.stringId === state.selectedStringId;
      drawTile(tile, isDark, isDragged, isSelected, minZ, maxZ);
    }

    // Magnetic snap preview halo
    drawSnapPreview(now);

    // Particles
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

    requestAnimationFrame(render);
  }

  // =========================================================================
  // 15. HUD, Theme, Sound & Modals
  // =========================================================================
  function updateHUD() {
    els.levelLabel.textContent = `Level ${state.level}`;
    els.btnPrevLevel.disabled = state.level <= 1;
    els.btnUndo.disabled = state.undoStack.length === 0;

    const total = state.tiles.length;
    const groups = getDistinctStringCount();
    const linksNeeded = Math.max(0, groups - 1);

    if (state.levelSolved) {
      els.remainingPill.textContent = `All ${total} tiles linked!`;
      els.remainingPill.classList.add('solved');
    } else if (state.solutionRevealed) {
      els.remainingPill.textContent = `${total} tiles · Solution`;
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
  // 16. Wire Up Events & Initialize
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
  els.btnGiveUpReset.addEventListener('click', () => dealTilesToHeap(state.solutionOrder));
  els.btnGiveUpCancel.addEventListener('click', () => hideModal(els.modalGiveUp));
  els.modalGiveUp.addEventListener('click', e => {
    if (e.target === els.modalGiveUp) hideModal(els.modalGiveUp);
  });

  els.btnSolutionRetry.addEventListener('click', () => dealTilesToHeap(state.solutionOrder));
  els.btnSolutionNext.addEventListener('click', () => generateLevel(state.level + 1));

  els.btnDelink.addEventListener('click', () => setDelinkMode(!state.delinkMode));

  els.btnRotate.addEventListener('click', () => {
    if (state.selectedStringId) {
      const pivot = getTileById(state.selectedTileId);
      rotateString(state.selectedStringId, pivot);
    } else if (state.tiles.length > 0) {
      // Rotate topmost tile if none selected yet
      const top = [...state.tiles].sort((a, b) => b.zIndex - a.zIndex)[0];
      state.selectedStringId = top.stringId;
      state.selectedTileId = top.id;
      rotateString(top.stringId, top);
    }
  });

  els.btnUndo.addEventListener('click', performUndo);
  els.btnReset.addEventListener('click', () => dealTilesToHeap(state.solutionOrder));
  els.btnCenter.addEventListener('click', centerCameraSmooth);

  els.btnWinAdmire.addEventListener('click', () => hideModal(els.modalWin));
  els.btnWinNext.addEventListener('click', () => generateLevel(state.level + 1));

  // Initial boot
  resizeCanvas();
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
  applyTheme(savedTheme);
  applySoundUI();
  generateLevel(state.level);
  requestAnimationFrame(render);
})();
