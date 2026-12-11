(function () {
  "use strict";

  const OFF_LEFT = -130;
  const PARKED = 50;
  const OFF_RIGHT = 350;
  const BAY_X = PARKED + 46;
  const ROAD_X = 89;
  const ROAD_Y = 36.5;
  const FLOOR_Y = 24.5;
  const PARCEL_START_Y = -12;
  const WHEEL_DEG = 7.639;
  const PITCH_OX = 77.5;
  const PITCH_OY = 34.5;
  const SHUTTER_TOP = 8;
  const BAY_H = 24;

  const BODY_PATH = "M4 34 L4 9 Q4 4 9 4 L80 4 L80 12 L97 12 L107 22 L112 22 Q117 22 117 28 L117 34 Z";
  const TICK_XS = [6, 46, 86, 126, 166, 206, 246, 286];

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * y1;
    const by = 3 * (y2 - y1) - cy;
    const ay = 1 - cy - by;
    const sx = t => ((ax * t + bx) * t + cx) * t;
    const sy = t => ((ay * t + by) * t + cy) * t;
    const dx = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const e = sx(t) - x;
        if (Math.abs(e) < 1e-5) return sy(t);
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      let lo = 0;
      let hi = 1;
      t = x;
      for (let i = 0; i < 24; i++) {
        const v = sx(t);
        if (Math.abs(v - x) < 1e-5) break;
        if (v < x) lo = t;
        else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }

  const LINEAR = t => t;
  const EASE_OUT = bezier(0, 0, 0.58, 1);
  const BRAKE = bezier(0.24, 0.62, 0.3, 1);
  const LAUNCH = bezier(0.5, 0, 0.74, 0.52);
  const SETTLE = bezier(0.22, 1, 0.36, 1);
  const DROP = bezier(0.42, 0, 0.72, 1);
  const SHUTTER_UP = bezier(0.3, 0.85, 0.35, 1);
  const SHUTTER_DOWN = bezier(0.45, 0, 0.4, 1);
  const HOP_RISE = bezier(0.2, 0.72, 0.4, 1);
  const HOP_FALL = bezier(0.5, 0, 0.85, 0.6);

  class Channel {
    constructor(v) {
      this.v = v;
      this.a = v;
      this.b = v;
      this.t = 1;
      this.d = 0;
      this.e = LINEAR;
    }
    to(b, d, e) {
      this.a = this.v;
      this.b = b;
      this.d = d;
      this.e = e;
      this.t = d > 0 ? 0 : 1;
      if (this.t === 1) this.v = b;
    }
    set(v) {
      this.v = v;
      this.a = v;
      this.b = v;
      this.t = 1;
    }
    tick(dt) {
      if (this.t >= 1) return false;
      this.t = Math.min(1, this.t + dt / this.d);
      this.v = this.a + (this.b - this.a) * this.e(this.t);
      return true;
    }
  }

  let seq = 0;

  function escapeAttr(val) {
    return String(val || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /** Renders the Depot animated delivery-van order button markup. */
  function renderHtml({ label = "Place Order", doneLabel = "Order Placed", className = "" } = {}) {
    seq += 1;
    const uid = `dp${seq}`;
    const bodyId = `${uid}-body`;
    const slatsId = `${uid}-slats`;
    const beamId = `${uid}-beam`;
    const poolId = `${uid}-pool`;
    const cutId = `${uid}-cut`;
    const ticks = TICK_XS.map(x => `<line x1="${x}" y1="53" x2="${x + 18}" y2="53" />`).join("");

    return `<div class="dp-root ${escapeAttr(className)}" data-depot-root data-phase="idle">
      <button type="submit" class="dp-cta" data-depot-cta>
        <span class="dp-scene" aria-hidden="true">
          <svg viewBox="0 0 332 62" preserveAspectRatio="xMidYMid slice" focusable="false">
            <defs>
              <clipPath id="${bodyId}" clipPathUnits="userSpaceOnUse"><path d="${BODY_PATH}" /></clipPath>
              <pattern id="${slatsId}" width="4" height="3.4" patternUnits="userSpaceOnUse">
                <rect class="dp-slat" width="4" height="3.4" />
                <rect class="dp-slat-line" width="4" height="1.1" y="2.3" />
              </pattern>
              <linearGradient id="${beamId}" x1="0" y1="0" x2="1" y2="0">
                <stop class="dp-beam-near" offset="0" />
                <stop class="dp-beam-far" offset="1" />
              </linearGradient>
              <radialGradient id="${poolId}" cx=".5" cy="1" r=".72">
                <stop class="dp-pool-near" offset="0" />
                <stop class="dp-pool-far" offset="1" />
              </radialGradient>
              <clipPath id="${cutId}" clipPathUnits="userSpaceOnUse">
                <rect data-dp="cut" x="-20" y="-47.5" width="40" height="60" />
              </clipPath>
            </defs>
            <g>
              <ellipse cx="128" cy="47.5" rx="86" ry="15" fill="url(#${poolId})" />
              <line class="dp-road-edge" x1="-20" y1="47.5" x2="352" y2="47.5" />
              <g class="dp-road-ticks">${ticks}</g>
            </g>
            <g data-dp="van" class="dp-van" transform="translate(${OFF_LEFT} 3.5)">
              <g class="dp-speed">
                <line x1="-24" y1="12" x2="-6" y2="12" />
                <line x1="-30" y1="21" x2="-8" y2="21" />
                <line x1="-22" y1="30" x2="-5" y2="30" />
              </g>
              <g class="dp-dust">
                <circle cx="10" cy="41" r="3.4" />
                <circle cx="1" cy="38" r="2.6" />
                <circle cx="-6" cy="42" r="2" />
              </g>
              <g data-dp="lift">
                <g data-dp="pitch">
                  <path class="dp-shell" d="${BODY_PATH}" />
                  <g clip-path="url(#${bodyId})">
                    <rect class="dp-stripe" x="0" y="26.5" width="122" height="4" />
                    <rect class="dp-shade" x="0" y="30.5" width="122" height="4" />
                    <rect class="dp-roof" x="0" y="4" width="82" height="2.6" />
                  </g>
                  <rect class="dp-bay" x="30" y="8" width="32" height="24" rx="1.2" />
                  <rect class="dp-bay-floor" x="30" y="30.6" width="32" height="1.4" />
                  <rect data-dp="curtain" x="30" y="8" width="32" height="24" fill="url(#${slatsId})" />
                  <rect data-dp="rail" class="dp-rail" x="29.4" y="30" width="33.2" height="2.2" rx="1.1" />
                  <rect class="dp-bay-frame" x="29.4" y="7.4" width="33.2" height="25.2" rx="1.6" />
                  <path class="dp-glass" d="M82.5 14 L89.4 14 L89.4 21 L82.5 21 Z" />
                  <path class="dp-glass" d="M91 14 L96 14 L103.6 21 L91 21 Z" />
                  <line class="dp-seam" x1="80.8" y1="12.4" x2="80.8" y2="33" />
                  <line class="dp-handle" x1="83.6" y1="24.4" x2="87.4" y2="24.4" />
                  <path class="dp-mirror" d="M96.6 12.6 L100.4 10.4" />
                  <text class="dp-mark" x="7.5" y="19.4">GRAMA</text>
                  <rect class="dp-lamp dp-lamp--tail" x="4.4" y="24" width="2.6" height="4.4" rx="1.2" />
                  <rect class="dp-lamp dp-lamp--head" x="113.6" y="23.8" width="3.4" height="3.6" rx="1.4" />
                  <path class="dp-beam" d="M116 24 L155 16 L155 34 L116 29 Z" fill="url(#${beamId})" />
                </g>
              </g>
              <g transform="translate(22 36.5)">
                <g data-dp="wheelA">
                  <circle class="dp-tyre" r="7.5" />
                  <circle class="dp-rim" r="4.2" />
                  <path class="dp-spokes" d="M0 -4.2 L0 4.2 M-3.64 -2.1 L3.64 2.1 M-3.64 2.1 L3.64 -2.1" />
                  <circle class="dp-tyre" r="1.5" />
                </g>
              </g>
              <g transform="translate(99 36.5)">
                <g data-dp="wheelB">
                  <circle class="dp-tyre" r="7.5" />
                  <circle class="dp-rim" r="4.2" />
                  <path class="dp-spokes" d="M0 -4.2 L0 4.2 M-3.64 -2.1 L3.64 2.1 M-3.64 2.1 L3.64 -2.1" />
                  <circle class="dp-tyre" r="1.5" />
                </g>
              </g>
              <g data-dp="parcel" transform="translate(${ROAD_X - OFF_LEFT} ${PARCEL_START_Y})">
                <g clip-path="url(#${cutId})">
                  <rect class="dp-parcel-box" x="-7.5" y="-7.5" width="15" height="15" rx="1.4" />
                  <path class="dp-parcel-tape" d="M-7.5 -1.4 L7.5 -1.4 M1.2 -7.5 L1.2 7.5" />
                  <rect class="dp-parcel-label" x="-5.4" y="-6" width="5.2" height="3.6" rx=".8" />
                </g>
              </g>
            </g>
          </svg>
        </span>
        <span class="dp-labels">
          <span class="dp-label dp-label--go">${escapeAttr(label)} <span aria-hidden="true">→</span></span>
          <span class="dp-label dp-label--done">
            <svg class="dp-tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M4.6 12.7 L9.6 17.6 L19.4 7.2" pathLength="1" />
            </svg>
            ${escapeAttr(doneLabel)}
          </span>
        </span>
      </button>
      <p class="dp-sr" role="status" aria-live="polite" data-dp="status"></p>
    </div>`;
  }

  /** Attaches the delivery-van animation controller to a rendered [data-depot-root]. */
  function createController(root) {
    if (!root) return null;
    if (root.__depotController) return root.__depotController;

    const cta = root.querySelector("[data-depot-cta]");
    const statusEl = root.querySelector('[data-dp="status"]');
    const vanEl = root.querySelector('[data-dp="van"]');
    const liftEl = root.querySelector('[data-dp="lift"]');
    const pitchEl = root.querySelector('[data-dp="pitch"]');
    const curtainEl = root.querySelector('[data-dp="curtain"]');
    const railEl = root.querySelector('[data-dp="rail"]');
    const wheelAEl = root.querySelector('[data-dp="wheelA"]');
    const wheelBEl = root.querySelector('[data-dp="wheelB"]');
    const parcelEl = root.querySelector('[data-dp="parcel"]');
    const cutEl = root.querySelector('[data-dp="cut"]');

    const vx = new Channel(OFF_LEFT);
    const shutter = new Channel(1);
    const pitch = new Channel(0);
    const bob = new Channel(0);
    const px = new Channel(ROAD_X);
    const py = new Channel(PARCEL_START_Y);
    const all = [vx, shutter, pitch, bob, px, py];

    let state = "idle";
    let aboard = false;
    let raf = 0;
    let last = 0;
    let timers = [];

    const setPhase = next => {
      state = next;
      root.dataset.phase = next;
      if (cta) {
        if (next === "running") {
          cta.setAttribute("aria-disabled", "true");
          cta.setAttribute("aria-busy", "true");
        } else {
          cta.removeAttribute("aria-disabled");
          cta.removeAttribute("aria-busy");
        }
      }
    };

    const draw = () => {
      const x = vx.v;
      vanEl?.setAttribute("transform", `translate(${x.toFixed(2)} 3.5)`);
      const spin = `rotate(${(x * WHEEL_DEG).toFixed(2)})`;
      wheelAEl?.setAttribute("transform", spin);
      wheelBEl?.setAttribute("transform", spin);
      liftEl?.setAttribute("transform", `translate(0 ${bob.v.toFixed(3)})`);
      pitchEl?.setAttribute("transform", `rotate(${pitch.v.toFixed(3)} ${PITCH_OX} ${PITCH_OY})`);
      const s = shutter.v;
      curtainEl?.setAttribute(
        "transform",
        `translate(0 ${SHUTTER_TOP}) scale(1 ${s.toFixed(4)}) translate(0 ${-SHUTTER_TOP})`
      );
      railEl?.setAttribute("transform", `translate(0 ${((s - 1) * BAY_H).toFixed(3)})`);
      parcelEl?.setAttribute("transform", `translate(${(px.v - x).toFixed(2)} ${py.v.toFixed(2)})`);
      const hidden = aboard ? Math.max(0, s * BAY_H - 9) : -40;
      cutEl?.setAttribute("y", (-7.5 + hidden).toFixed(3));
    };

    const loop = t => {
      const dt = last ? Math.min(64, t - last) : 16.7;
      last = t;
      let moving = false;
      for (const c of all) moving = c.tick(dt) || moving;
      draw();
      if (moving) raf = requestAnimationFrame(loop);
      else {
        raf = 0;
        last = 0;
      }
    };

    const kick = () => {
      if (!raf && root.isConnected) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };

    const vanClass = (add, remove = []) => {
      if (!vanEl) return;
      vanEl.classList.remove(...remove);
      vanEl.classList.add(...add);
    };

    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      last = 0;
    };

    const reset = () => {
      clear();
      vanClass([], ["is-driving", "is-braking", "is-launching"]);
      aboard = false;
      vx.set(OFF_LEFT);
      shutter.set(1);
      pitch.set(0);
      bob.set(0);
      px.set(ROAD_X);
      py.set(PARCEL_START_Y);
      draw();
      setPhase("idle");
      if (statusEl) statusEl.textContent = "";
    };

    const SCORE = [
      [80, () => py.to(ROAD_Y, 300, DROP)],
      [260, () => { vanClass(["is-driving"]); vx.to(PARKED, 880, BRAKE); }],
      [940, () => vanClass(["is-braking"])],
      [1140, () => pitch.to(1.8, 150, EASE_OUT)],
      [1300, () => { vanClass([], ["is-driving", "is-braking"]); pitch.to(0, 360, SETTLE); }],
      [1380, () => shutter.to(0, 300, SHUTTER_UP)],
      [1810, () => { px.to(93, 210, LINEAR); py.to(17.5, 210, HOP_RISE); }],
      [2020, () => { px.to(BAY_X, 160, LINEAR); py.to(FLOOR_Y, 160, HOP_FALL); }],
      [2180, () => { aboard = true; bob.to(1.5, 90, EASE_OUT); }],
      [2270, () => bob.to(0, 320, SETTLE)],
      [2420, () => shutter.to(1, 280, SHUTTER_DOWN)],
      [2760, () => pitch.to(-2, 160, EASE_OUT)],
      [2920, () => {
        vanClass(["is-driving", "is-launching"]);
        vx.to(OFF_RIGHT, 760, LAUNCH);
        pitch.to(0.5, 340, SETTLE);
      }],
      [3260, () => pitch.to(0, 300, EASE_OUT)]
    ];

    const start = () => {
      reset();
      const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        setPhase("done");
        if (statusEl) statusEl.textContent = "Order placed.";
        return new Promise(resolve => window.setTimeout(resolve, 350));
      }
      setPhase("running");
      if (statusEl) statusEl.textContent = "Placing your order...";
      return new Promise(resolve => {
        timers = SCORE.map(([at, beat]) =>
          window.setTimeout(() => {
            if (!root.isConnected) return;
            beat();
            kick();
          }, at)
        );
        timers.push(window.setTimeout(() => {
          if (!root.isConnected) {
            resolve();
            return;
          }
          vanClass([], ["is-driving", "is-launching"]);
          setPhase("done");
          if (statusEl) statusEl.textContent = "Order placed.";
          timers.push(window.setTimeout(resolve, 650));
        }, 3700));
      });
    };

    const controller = {
      start,
      reset,
      isBusy: () => state === "running"
    };
    root.__depotController = controller;
    draw();
    return controller;
  }

  window.GramaDepotButton = { renderHtml, createController };
})();
