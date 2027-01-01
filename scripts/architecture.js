(function () {
  "use strict";

  const SPINE_LAYERS = [
    {
      id: "01",
      name: "Platform",
      targets: "src/platform/linux/, src/platform/sdl3/",
      headers: "include/ramanuj/platform/",
      owns: "Aligned alloc, monotonic clock, CPU count, mutex/condvar/thread, optional SDL3 surface.",
      forbids: "Must never include Vulkan, Qt, ECS, or game logic headers.",
    },
    {
      id: "02",
      name: "Core",
      targets: "src/core/{alloc,handle,log,math}.c",
      headers: "include/ramanuj/core/",
      owns: "rmj_allocator budgets, arenas, pools, {index,generation} handles, math, reverse-Z matrices.",
      forbids: "Depends on no other engine subsystem.",
    },
    {
      id: "03",
      name: "Jobs / Events / Serialize",
      targets: "src/jobs/, src/serialize/",
      headers: "include/ramanuj/jobs/, include/ramanuj/serialize/",
      owns: "Worker-pool DAG scheduler, phase event bus, Reflection v2, CRC-32 RMJR & .rmjproj.",
      forbids: "Zero GPU, windowing, or physics dependencies.",
    },
    {
      id: "04",
      name: "ECS / Assets / Runtime",
      targets: "src/ecs/, src/assets/, src/runtime/",
      headers: "include/ramanuj/{ecs,assets,runtime}/",
      owns: "Sparse-set ECS, transform hierarchy, glTF 2.0 / .rmjmesh / .rmjtex / KTX2, fixed-step loop.",
      forbids: "Headless-first: executes without Vulkan or Qt6.",
    },
    {
      id: "05",
      name: "World Partition",
      targets: "src/world/",
      headers: "include/ramanuj/world/",
      owns: "64-bit sector streaming, RMJH terrain payloads, RMJS sector deltas, floating-origin rebasing.",
      forbids: "Zero Vulkan/Qt/OS headers; independent CPU/PHYSICS/AI/GPU state machines.",
    },
    {
      id: "06",
      name: "Simulation",
      targets: "src/physics/, src/animation/, src/ai/, src/anim_physics/, src/ai_runtime/",
      headers: "include/ramanuj/{physics,animation,ai,anim_physics,ai_runtime}/",
      owns: "Coupled 3x3/2x2 block joints, XPBD, AVL DBVT, IK/SM/BlendSpace, NavMesh A* & Jacobi crowds.",
      forbids: "Physics owns dynamic bodies; animation/AI stay pure C11 without GPU linkage.",
    },
    {
      id: "07",
      name: "Media",
      targets: "src/render/, src/vfx/, src/audio/, src/human/, src/sequencer/",
      headers: "include/ramanuj/{render,vfx,audio,human,sequencer}/",
      owns: "Vulkan 1.4 sync2 render graph, TLSF allocator, GPU VFX, HRTF audio, Digital Human, Sequencer.",
      forbids: "Vulkan headers strictly isolated inside src/render/vulkan/.",
    },
    {
      id: "08",
      name: "Module Hot-Reload",
      targets: "src/module/module_hotreload.c",
      headers: "include/ramanuj/module/",
      owns: "ABI v2 shadow-copied .so staging, FNV-1a polling, ECS component snapshot/restore & rollback.",
      forbids: "Zero Qt or Vulkan headers.",
    },
    {
      id: "09",
      name: "Editor & Tools",
      targets: "src/editor/, editor/, tools/",
      headers: "include/ramanuj/editor/",
      owns: "Transactional Undo/Redo C11 API (rmj_editor), Qt6 Widgets shell, and 4 native bench/server tools.",
      forbids: "Qt6 never leaks into rmj_editor or packaged game runtimes.",
    },
  ];

  function renderSpine() {
    const grid = document.getElementById("spine-grid");
    const inspector = document.getElementById("spine-inspector");
    if (!grid || !inspector) return;

    function selectLayer(idx) {
      const layer = SPINE_LAYERS[idx];
      grid.querySelectorAll(".spine-node").forEach((el, i) => {
        el.classList.toggle("is-active", i === idx);
      });
      inspector.innerHTML = `
        <div class="kicker">LAYER ${layer.id} · ${layer.name}</div>
        <div class="spec-list" style="margin-top:8px;">
          <div class="spec-row"><span class="spec-key">Implementation</span><span class="spec-val">${layer.targets}</span></div>
          <div class="spec-row"><span class="spec-key">Public Headers</span><span class="spec-val">${layer.headers}</span></div>
          <div class="spec-row"><span class="spec-key">Ownership</span><span class="spec-val">${layer.owns}</span></div>
          <div class="spec-row"><span class="spec-key">Boundary Rule</span><span class="spec-val" style="color:var(--accent-telemetry);">${layer.forbids}</span></div>
        </div>
      `;
    }

    grid.innerHTML = SPINE_LAYERS.map(
      (l, idx) => `
      <button class="spine-node ${idx === 0 ? "is-active" : ""}" data-spine-idx="${idx}">
        <div class="spine-idx">${l.id}</div>
        <div class="spine-title">${l.name}</div>
      </button>
    `
    ).join("");

    grid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-spine-idx]");
      if (!btn) return;
      selectLayer(Number(btn.dataset.spineIdx));
    });

    selectLayer(0);
  }

  window.RamanujArch = { init: renderSpine };
})();
