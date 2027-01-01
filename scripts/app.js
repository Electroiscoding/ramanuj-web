(function () {
  "use strict";

  const STORAGE_PRESET = "ramanuj_preferred_preset_v1";

  const TRACK2_SUBSYSTEMS = {
    world: {
      badge: "RMJ_WORLD // SECTOR STREAMING",
      title: "World Partition & Terrain Streaming",
      libs: "rmj_world · rmj_world_bridge",
      summary: "Bijective 64-bit sector IDs, independent CPU/PHYSICS/AI/GPU state machines, RMJH terrain payloads, RMJS persistent sector deltas, and lockstep floating-origin rebasing.",
      chips: ["world_partition.c", "terrain.c", "sector_delta.c", "world_bridge.c"],
    },
    physics: {
      badge: "RMJ_PHYSICS // COUPLED SOLVER & DBVT",
      title: "Production Physics v2 (B3)",
      libs: "rmj_physics",
      summary: "Coupled 3x3/2x2 double block joint solvers, XPBD compliance, AVL-balanced DBVT (10k bodies, h=16), breakable joints, 8-wheel Ackermann vehicles, and character controller.",
      chips: ["physics.c", "bvh.c", "narrowphase.c", "rmj_physics_bench"],
    },
    animation: {
      badge: "RMJ_ANIMATION // IK, BLEND SPACES & RAGDOLL",
      title: "Animation Pipeline & Ragdoll Bridge",
      libs: "rmj_animation · rmj_anim_physics",
      summary: "O(log K) clip sampling, state machines, 1D/2D Delaunay blend spaces, masked layers, 2-bone/look-at/FABRIK IK, root motion stripping, and decoupled PD ragdoll drive.",
      chips: ["animation_graph.c", "blend_space.c", "animation_ik.c", "ragdoll.c"],
    },
    ai: {
      badge: "RMJ_AI // NAVMESH A* & JACOBI CROWD",
      title: "AI, Navigation & 4-Tier Crowd LOD",
      libs: "rmj_ai · rmj_ai_runtime",
      summary: "Indexed-heap A* + funnel string-pulling, blackboard/perception/iterative ref-counted BT, utility AI, and bit-exact parallel Jacobi crowd simulation (3.73x @ 6w).",
      chips: ["navmesh.c", "ai_core.c", "crowd.c", "ai_runtime.c"],
    },
    vfx: {
      badge: "RMJ_VFX // GPU COMPUTE & INDIRECT DRAW",
      title: "GPU Compute VFX & Curl Turbulence",
      libs: "rmj_vfx · vk_vfx",
      summary: "64B std430 particle SSBOs, 3-octave divergence-free curl noise, force fields, GPU alive-index compaction, and zero-readback vkCmdDrawIndirect inside the Render Graph.",
      chips: ["vfx.c", "vk_vfx.c", "vfx_sim.comp", "vfx_draw.vert"],
    },
    module: {
      badge: "RMJ_MODULE // HOT-RELOAD ABI V2",
      title: "Native Gameplay Module Hot-Reload",
      libs: "rmj_module",
      summary: "Shadow-copied .so staging, FNV-1a content-hash polling, job-fence drain, tracked system/event/vtable cleanup, reflection ECS state snapshot/restore, and automatic rollback.",
      chips: ["module_hotreload.c", "runtime.c", "reflect.c"],
    },
    audio: {
      badge: "RMJ_AUDIO // HRTF & PIPEWIRE/ALSA",
      title: "Spatial Audio, HRTF & Streaming Codecs",
      libs: "rmj_audio · rmj_audio_bridge",
      summary: "WAV & RFC-9639 FLAC/OGG streaming, Woodworth ITD + Brown-Duda head-shadowing HRTF, 16-bus RBJ EQ/Freeverb, PipeWire-Pulse & ALSA output threads, and physics occlusion.",
      chips: ["audio.c", "audio_hrtf.c", "audio_codec.c", "audio_device.c"],
    },
  };

  let currentTab = "overview";

  function switchTab(tab, subId) {
    const valid = ["overview", "updates", "architecture", "subsystems", "media"];
    const target = valid.includes(tab) ? tab : "overview";
    currentTab = target;

    document.querySelectorAll(".tab-view").forEach((el) => {
      el.classList.toggle("is-active", el.id === `view-${target}`);
    });
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.tab === target);
    });
    document.querySelectorAll("[data-drawer-tab]").forEach((btn) => {
      btn.classList.toggle("is-current", btn.dataset.drawerTab === target);
    });

    const rail = document.getElementById("progress-rail");
    if (rail) rail.classList.toggle("is-hidden", target !== "overview");

    const nextHash = subId ? `#${target}/${subId}` : `#${target}`;
    if (location.hash !== nextHash) {
      history.replaceState(null, "", nextHash);
    }

    if (target === "updates" && subId && window.RamanujUpdates) {
      window.RamanujUpdates.focusDispatch(subId);
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  function closeDrawer() {
    document.getElementById("side-drawer")?.classList.remove("is-open");
    document.getElementById("drawer-backdrop")?.classList.remove("is-open");
    document.getElementById("side-drawer")?.setAttribute("aria-hidden", "true");
    const trig = document.getElementById("menu-trigger");
    trig?.setAttribute("aria-expanded", "false");
    trig?.blur();
  }

  function openDrawer() {
    document.getElementById("side-drawer")?.classList.add("is-open");
    document.getElementById("drawer-backdrop")?.classList.add("is-open");
    document.getElementById("side-drawer")?.setAttribute("aria-hidden", "false");
    document.getElementById("menu-trigger")?.setAttribute("aria-expanded", "true");
  }

  function renderScaleMatrix(scaleMatrix) {
    const rowsEl = document.getElementById("scale-matrix-rows");
    if (!rowsEl || !Array.isArray(scaleMatrix)) return;
    const maxLoc = Math.max(...scaleMatrix.map((s) => s.loc), 1);
    rowsEl.innerHTML = scaleMatrix
      .map((s) => {
        const pct = Math.max(4, Math.round((s.loc / maxLoc) * 100));
        return `
          <div class="scale-row">
            <div class="scale-meta tabular-nums">
              <span style="color:var(--ink-primary);">${s.dir}</span>
              <span style="color:var(--ink-secondary);">${s.files} files · ${s.loc.toLocaleString()} LOC</span>
            </div>
            <div class="scale-bar-track"><div class="scale-bar-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join("");
  }

  function renderTrack2(subKey) {
    const info = TRACK2_SUBSYSTEMS[subKey] || TRACK2_SUBSYSTEMS.world;
    const detailEl = document.getElementById("track2-detail");
    const labelEl = document.getElementById("track2-canvas-label");
    document.querySelectorAll("#track2-pills .filter-pill").forEach((btn) => {
      const active = btn.dataset.sub === subKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    if (detailEl) {
      detailEl.innerHTML = `
        <div class="kicker">${info.libs}</div>
        <h3 class="dispatch-title" style="margin-top:4px;">${info.title}</h3>
        <p class="dispatch-summary">${info.summary}</p>
        <div class="dispatch-paths">${info.chips.map((c) => `<span class="path-chip">${c}</span>`).join("")}</div>
      `;
    }
    if (labelEl) labelEl.textContent = info.badge;
    window.RamanujVisuals?.setTrack2Mode(subKey);
  }

  function renderPresets(presets) {
    const bar = document.getElementById("preset-pills");
    const cmdEl = document.getElementById("preset-cmd");
    const notesEl = document.getElementById("preset-notes");
    const copyBtn = document.getElementById("copy-preset-btn");
    if (!bar || !cmdEl || !Array.isArray(presets)) return;

    let selectedId = localStorage.getItem(STORAGE_PRESET) || "headless";
    if (!presets.some((p) => p.id === selectedId)) selectedId = presets[0].id;

    function selectPreset(id) {
      selectedId = id;
      localStorage.setItem(STORAGE_PRESET, id);
      const p = presets.find((x) => x.id === id) || presets[0];
      bar.querySelectorAll(".filter-pill").forEach((b) => {
        const active = b.dataset.preset === id;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      cmdEl.textContent = `${p.configure}\n${p.build}\n${p.test}`;
      if (notesEl) notesEl.textContent = `${p.label} — ${p.notes}`;
    }

    bar.innerHTML = presets
      .map((p) => `<button class="filter-pill" data-preset="${p.id}" role="tab">${p.id}</button>`)
      .join("");
    bar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preset]");
      if (btn) selectPreset(btn.dataset.preset);
    });
    copyBtn?.addEventListener("click", () => {
      navigator.clipboard?.writeText(cmdEl.textContent).catch(() => {});
      copyBtn.textContent = "COPIED";
      setTimeout(() => {
        copyBtn.textContent = "COPY COMMAND";
      }, 1200);
    });
    selectPreset(selectedId);
  }

  function renderToolsAndShaders(engineData) {
    const toolsGrid = document.getElementById("tools-grid");
    if (toolsGrid && Array.isArray(engineData.tools)) {
      toolsGrid.innerHTML = engineData.tools
        .map(
          (t) => `
        <div class="bench-card">
          <div class="bench-name">${t.name}</div>
          <div class="bench-desc">${t.role}</div>
        </div>
      `
        )
        .join("");
    }

    const shaderBody = document.getElementById("shader-table-body");
    if (shaderBody && Array.isArray(engineData.shaders)) {
      shaderBody.innerHTML = engineData.shaders
        .map(
          (s) => `
        <tr>
          <td style="color:var(--ink-primary); font-weight:500;">shaders/${s.file}</td>
          <td style="color:var(--accent-telemetry);">${s.stage}</td>
          <td style="color:var(--ink-secondary);">${s.purpose}</td>
        </tr>
      `
        )
        .join("");
    }

    const editorGrid = document.getElementById("editor-panels-grid");
    if (editorGrid && Array.isArray(engineData.editor_files)) {
      editorGrid.innerHTML = engineData.editor_files
        .map(
          (f) => `
        <div class="bench-card">
          <div class="bench-name">editor/${f}</div>
          <div class="bench-desc">Qt6 Widgets shell component over public rmj_editor C11 ABI.</div>
        </div>
      `
        )
        .join("");
    }
  }

  function initScrollSpy() {
    const sections = [...document.querySelectorAll("#view-overview .ov-section")];
    const ticks = [...document.querySelectorAll("#progress-rail .rail-tick")];
    if (sections.length === 0 || ticks.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            ticks.forEach((t) => t.classList.toggle("is-active", t.dataset.rail === id));
          }
        });
      },
      { threshold: 0.42 }
    );
    sections.forEach((s) => obs.observe(s));
  }

  async function bootstrap() {
    const [engineRes, updatesRes] = await Promise.all([
      fetch("./data/engine-data.json"),
      fetch("./data/updates-feed.json"),
    ]);
    const engineData = await engineRes.json();
    const updatesData = await updatesRes.json();

    const heroTele = document.getElementById("hero-telemetry");
    if (heroTele && engineData.metrics) {
      const m = engineData.metrics;
      heroTele.textContent = `${m.total_loc.toLocaleString()} LOC · ${m.total_files} FILES · ${m.c11_headers} C11 ABI HEADERS · ${m.shaders} GLSL SHADERS · ${m.tracks_completed}/${m.tracks_total} TRACKS`;
    }

    renderScaleMatrix(engineData.scale_matrix);
    renderTrack2("world");
    renderPresets(engineData.presets);
    renderToolsAndShaders(engineData);
    window.RamanujArch?.init();
    await window.RamanujUpdates?.init(updatesData);
    window.RamanujVisuals?.start();
    initScrollSpy();

    // Parse initial hash
    const rawHash = location.hash.replace(/^#/, "");
    if (rawHash) {
      const [t, sub] = rawHash.split("/");
      switchTab(t, sub);
    }
  }

  document.addEventListener("click", (e) => {
    const tabBtn = e.target.closest("[data-tab], [data-go-tab], [data-tab-link]");
    if (tabBtn) {
      e.preventDefault();
      const t = tabBtn.dataset.tab || tabBtn.dataset.goTab || tabBtn.dataset.tabLink;
      switchTab(t);
      return;
    }

    const drawerTab = e.target.closest("[data-drawer-tab]");
    if (drawerTab) {
      closeDrawer();
      switchTab(drawerTab.dataset.drawerTab);
      return;
    }

    const deepBtn = e.target.closest("[data-deep-update]");
    if (deepBtn) {
      switchTab("updates", deepBtn.dataset.deepUpdate);
      return;
    }

    const jumpBtn = e.target.closest("[data-jump], [data-rail]");
    if (jumpBtn) {
      const targetId = jumpBtn.dataset.jump || jumpBtn.dataset.rail;
      closeDrawer();
      if (currentTab !== "overview") switchTab("overview");
      requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return;
    }

    const subPill = e.target.closest("#track2-pills [data-sub]");
    if (subPill) {
      renderTrack2(subPill.dataset.sub);
      return;
    }

    const copyHex = e.target.closest("#palette-copy-bar [data-copy]");
    if (copyHex) {
      const val = copyHex.dataset.copy;
      navigator.clipboard?.writeText(val).catch(() => {});
      const orig = copyHex.textContent;
      copyHex.textContent = `COPIED ${val}`;
      setTimeout(() => {
        copyHex.textContent = orig;
      }, 1100);
    }
  });

  document.getElementById("menu-trigger")?.addEventListener("click", openDrawer);
  document.getElementById("drawer-close")?.addEventListener("click", closeDrawer);
  document.getElementById("drawer-backdrop")?.addEventListener("click", closeDrawer);
  document.getElementById("drawer-bookmarks-btn")?.addEventListener("click", () => {
    closeDrawer();
    switchTab("updates");
    window.RamanujUpdates?.showBookmarked();
  });

  let suppressNextSlash = false;

  document.getElementById("updates-search")?.addEventListener("input", (e) => {
    if (suppressNextSlash && e.target.value === "/") {
      e.target.value = "";
      suppressNextSlash = false;
    }
  });

  document.getElementById("updates-search")?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.target.blur();
    }
  });

  window.addEventListener(
    "keydown",
    (e) => {
      const inInput = document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName);
      if (e.key === "Escape") {
        if (inInput) {
          e.preventDefault();
          document.activeElement.blur();
        }
        closeDrawer();
        return;
      }
      if (inInput) return;
      const map = { "1": "overview", "2": "updates", "3": "architecture", "4": "subsystems", "5": "media" };
      if (map[e.key]) {
        switchTab(map[e.key]);
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        suppressNextSlash = true;
        setTimeout(() => {
          suppressNextSlash = false;
        }, 120);
        if (currentTab !== "updates") switchTab("updates");
        setTimeout(() => {
          const el = document.getElementById("updates-search");
          if (el) {
            el.focus();
            if (el.value === "/") el.value = "";
          }
        }, 10);
        return;
      }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && currentTab === "overview") {
        const sections = [...document.querySelectorAll("#view-overview .ov-section")];
        if (sections.length === 0) return;
        const y = window.scrollY + 120;
        let idx = sections.findIndex((s) => s.offsetTop + s.offsetHeight > y);
        if (idx === -1) idx = sections.length - 1;
        const nextIdx = e.key === "ArrowDown" ? Math.min(sections.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (nextIdx !== idx) {
          e.preventDefault();
          sections[nextIdx].scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    },
    { capture: true }
  );

  window.addEventListener("hashchange", () => {
    const rawHash = location.hash.replace(/^#/, "");
    if (!rawHash) return;
    const [t, sub] = rawHash.split("/");
    switchTab(t, sub);
  });

  bootstrap().catch((err) => console.error("Bootstrap error:", err));
})();
