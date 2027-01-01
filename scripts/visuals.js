(function () {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let activeTrack2Mode = "world";
  let pointerX = 0.5;
  let pointerY = 0.5;

  window.addEventListener(
    "pointermove",
    (e) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = e.clientY / Math.max(1, window.innerHeight);
    },
    { passive: true }
  );

  function sizeCanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width: rect.width, height: rect.height };
  }

  function drawHero(t) {
    const canvas = document.getElementById("hero-canvas");
    const info = sizeCanvas(canvas);
    if (!info) return;
    const { ctx, width, height } = info;
    ctx.clearRect(0, 0, width, height);

    const cx = width * (0.64 + (pointerX - 0.5) * 0.04);
    const cy = height * (0.48 + (pointerY - 0.5) * 0.04);

    // Subtle monochrome orbital frustum rings
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, i * Math.min(width, height) * 0.11, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Frustum wireframe pyramid
    const rot = reducedMotion ? 0.35 : t * 0.00025;
    const r = Math.min(width, height) * 0.24;
    const pts = [];
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.55 });
    }
    const apex = { x: cx - r * 0.45, y: cy - r * 0.32 };

    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.stroke();

    pts.forEach((p) => {
      ctx.beginPath();
      ctx.moveTo(apex.x, apex.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });

    // Sparse curl-like telemetry particles
    const count = 48;
    for (let i = 0; i < count; i++) {
      const phase = i * 0.73 + (reducedMotion ? 0 : t * 0.0006);
      const px = ((Math.sin(phase * 1.1 + i) * 0.5 + 0.5) * width);
      const py = ((Math.cos(phase * 0.8 + i * 1.7) * 0.5 + 0.5) * height);
      ctx.fillStyle = i % 7 === 0 ? "rgba(232, 122, 53, 0.65)" : "rgba(255, 255, 255, 0.28)";
      ctx.fillRect(px, py, 2, 2);
    }
  }

  function drawMissionPlate(t) {
    const canvas = document.getElementById("mission-canvas");
    const info = sizeCanvas(canvas);
    if (!info) return;
    const { ctx, width, height } = info;
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.52;
    const radius = Math.min(width, height) * 0.34;

    // Eclipse arc echoing xerv.netlify.app Torus 0.5 plate
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();

    ctx.strokeStyle = "rgba(232, 122, 53, 0.75)";
    ctx.lineWidth = 2;
    const sweep = reducedMotion ? 0.5 : (Math.sin(t * 0.0012) * 0.5 + 0.5);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.78, -Math.PI * 0.6, -Math.PI * 0.6 + sweep * Math.PI * 1.1);
    ctx.stroke();

    // Sync2 stage nodes
    const labels = ["TLSF", "SYNC2", "DYN_RNDR", "SWAPCHAIN"];
    labels.forEach((lbl, idx) => {
      const x = width * (0.16 + idx * 0.225);
      const y = cy + 16;
      ctx.strokeStyle = idx < 2 ? "rgba(52, 211, 153, 0.6)" : "rgba(232, 122, 53, 0.75)";
      ctx.strokeRect(x - 34, y - 13, 68, 26);
      ctx.fillStyle = "#e4e4e7";
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lbl, x, y);
    });
  }

  function drawTrack2Plate(t) {
    const canvas = document.getElementById("track2-canvas");
    const info = sizeCanvas(canvas);
    if (!info) return;
    const { ctx, width, height } = info;
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;

    if (activeTrack2Mode === "world") {
      const cols = 6;
      const rows = 4;
      const cw = width / (cols + 2);
      const ch = height / (rows + 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = cw * (c + 1);
          const y = ch * (r + 1);
          const hot = (r === 1 || r === 2) && (c >= 2 && c <= 3);
          ctx.strokeStyle = hot ? "rgba(232, 122, 53, 0.85)" : "rgba(255, 255, 255, 0.15)";
          ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
        }
      }
    } else if (activeTrack2Mode === "physics") {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const nodes = 5;
      for (let i = 0; i < nodes; i++) {
        const ang = (reducedMotion ? 0 : t * 0.0008) + i * 0.35;
        const x = cx - 90 + i * 45;
        const y = cy + Math.sin(ang + i) * 28;
        ctx.strokeStyle = "rgba(232, 122, 53, 0.7)";
        ctx.strokeRect(x - 12, y - 12, 24, 24);
        if (i > 0) {
          const prevX = cx - 90 + (i - 1) * 45;
          const prevY = cy + Math.sin(ang + i - 1) * 28;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
    } else {
      // Generalized procedural waveform / field schematic
      const mid = height * 0.5;
      ctx.strokeStyle = "rgba(232, 122, 53, 0.8)";
      ctx.beginPath();
      for (let x = 24; x < width - 24; x += 6) {
        const phase = x * 0.03 + (reducedMotion ? 0 : t * 0.0025);
        const y = mid + Math.sin(phase) * Math.cos(phase * 0.45) * (height * 0.22);
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawMediaPlates(t) {
    const c1 = document.getElementById("media-canvas-1");
    const i1 = sizeCanvas(c1);
    if (i1) {
      const { ctx, width, height } = i1;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      for (let k = 0; k < 4; k++) {
        const w = width * (0.2 + k * 0.16);
        const h = height * (0.2 + k * 0.14);
        ctx.strokeStyle = k === 0 ? "rgba(232, 122, 53, 0.8)" : "rgba(255, 255, 255, 0.18)";
        ctx.strokeRect((width - w) * 0.5, (height - h) * 0.5, w, h);
      }
    }

    const c2 = document.getElementById("media-canvas-2");
    const i2 = sizeCanvas(c2);
    if (i2) {
      const { ctx, width, height } = i2;
      ctx.clearRect(0, 0, width, height);
      for (let p = 0; p < 60; p++) {
        const a = p * 0.4 + (reducedMotion ? 0 : t * 0.001);
        const rad = (p / 60) * Math.min(width, height) * 0.38;
        const x = width * 0.5 + Math.cos(a) * rad;
        const y = height * 0.5 + Math.sin(a * 1.3) * rad * 0.7;
        ctx.fillStyle = p % 5 === 0 ? "#E87A35" : "rgba(255,255,255,0.45)";
        ctx.fillRect(x, y, 2.5, 2.5);
      }
    }
  }

  function frame(t) {
    drawHero(t);
    drawMissionPlate(t);
    drawTrack2Plate(t);
    drawMediaPlates(t);
    if (!reducedMotion) {
      requestAnimationFrame(frame);
    }
  }

  window.RamanujVisuals = {
    setTrack2Mode(mode) {
      activeTrack2Mode = mode;
      if (reducedMotion) drawTrack2Plate(0);
    },
    start() {
      requestAnimationFrame(frame);
    },
  };
})();
