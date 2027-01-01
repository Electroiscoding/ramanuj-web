#!/usr/bin/env python3
"""
Generates data/engine-data.json, data/updates-feed.json, and feed.xml
directly from the local Ramanuj repository at /home/soham/.gemini/antigravity/scratch/ramanuj.
"""

from __future__ import annotations

import json
import os
import subprocess
from datetime import datetime, timezone
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape

REPO_DIR = Path("/home/soham/.gemini/antigravity/scratch/ramanuj")
OUT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = OUT_DIR / "data"


def count_dir_stats(subdir: str) -> dict:
    target = REPO_DIR / subdir
    files = [p for p in target.rglob("*") if p.is_file()]
    loc = 0
    for f in files:
        try:
            with f.open("r", encoding="utf-8", errors="ignore") as fh:
                loc += sum(1 for _ in fh)
        except OSError:
            pass
    return {"dir": f"{subdir}/", "files": len(files), "loc": loc}


def get_git_commits(limit: int = 25) -> list[dict]:
    cmd = [
        "git",
        "-C",
        str(REPO_DIR),
        "log",
        f"-n{limit}",
        "--pretty=format:%h|%ad|%an|%s",
        "--date=short",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    commits = []
    for line in res.stdout.strip().splitlines():
        parts = line.split("|", 3)
        if len(parts) == 4:
            sha, date_str, author, msg = parts
            commits.append(
                {
                    "sha": sha,
                    "date": date_str,
                    "author": author,
                    "message": msg,
                }
            )
    return commits


def classify_commit(msg: str) -> tuple[str, str]:
    low = msg.lower()
    if "t3.3" in low or "swapchain" in low or "tlsf" in low or "vfx" in low or "render" in low:
        return ("RENDERING", "COMPLETE")
    if "t3.2" in low or "human" in low or "dna" in low or "morph" in low:
        return ("DIGITAL HUMAN", "COMPLETE")
    if "t3.1" in low or "sequencer" in low:
        return ("RENDERING", "COMPLETE")
    if "physics" in low or "audio" in low or "b3" in low or "b4" in low or "b2" in low or "ai" in low:
        return ("SIMULATION", "COMPLETE")
    return ("INFRA & ABI", "COMPLETE")


SHADER_META = {
    "pbr.vert": ("VERTEX", "Standard PBR vertex stage with TBN basis & world-space transforms"),
    "pbr.frag": ("FRAGMENT", "Textured PBR + 4-cascade CSM shadows + ACES tone mapping"),
    "shadow.vert": ("VERTEX", "Cascaded shadow map depth pass vertex shader"),
    "skinned_pbr.vert": ("VERTEX", "SSBO arbitrary-bone skeletal skinning for PBR pass"),
    "skinned_shadow.vert": ("VERTEX", "SSBO skeletal skinning for CSM shadow depth pass"),
    "morph_eval.comp": ("COMPUTE", "Vertex-CSR sparse morph target evaluator over 96B rmj_vertex"),
    "skin_sss.frag": ("FRAGMENT", "Pre-integrated subsurface scattering (SSS) skin shader"),
    "eye_refract.frag": ("FRAGMENT", "Snell-refraction cornea/iris ocular shader (64B std140 params)"),
    "hair_strand.vert": ("VERTEX", "GPU hair strand control-point vertex input stage"),
    "hair_strand.tesc": ("TESSELLATION CTRL", "Catmull-Rom quad-patch hair tessellation control"),
    "hair_strand.tese": ("TESSELLATION EVAL", "Catmull-Rom spline evaluation for hair strand geometry"),
    "hair_marschner.frag": ("FRAGMENT", "Marschner physically-based hair reflectance model"),
    "vfx_sim.comp": ("COMPUTE", "GPU particle sim with 3-octave curl noise, forces & alive compaction"),
    "vfx_draw.vert": ("VERTEX", "Zero-readback indirect billboard vertex pull from VRAM SSBO"),
    "vfx_draw.frag": ("FRAGMENT", "Indirect GPU particle fragment shading"),
}


def build_engine_data(commits: list[dict]) -> dict:
    dirs = ["include", "src", "editor", "shaders", "tests", "tools"]
    scale_matrix = [count_dir_stats(d) for d in dirs]
    total_files = sum(x["files"] for x in scale_matrix)
    total_loc = sum(x["loc"] for x in scale_matrix)

    shader_files = sorted(p.name for p in (REPO_DIR / "shaders").iterdir() if p.is_file())
    shaders = []
    for s in shader_files:
        stage, desc = SHADER_META.get(s, ("GLSL", "Pipeline shader"))
        shaders.append({"file": s, "stage": stage, "purpose": desc})

    tools = sorted(p.name for p in (REPO_DIR / "tools").iterdir() if p.is_file())
    editor_files = sorted(p.name for p in (REPO_DIR / "editor").iterdir() if p.is_file())
    subsystems = sorted(p.name for p in (REPO_DIR / "include" / "ramanuj").iterdir() if p.is_dir())

    return {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "identity": {
            "name": "Ramanuj",
            "org": "Beeta-inc / XERV",
            "language": "C11",
            "platform": "Linux-first",
            "graphics": "Vulkan-first",
            "editor": "C++20 / Qt6 Widgets",
            "license": "GPL-3.0",
            "fork_url": "https://github.com/Electroiscoding/ramanuj",
            "upstream_url": "https://github.com/Beeta-inc/ramanuj",
            "compiler_flags": "-std=c11 -Wall -Wextra -Wshadow -Wpedantic -Wstrict-prototypes -Wmissing-prototypes -Wcast-align -Wformat=2 -Werror",
        },
        "metrics": {
            "total_files": total_files,
            "total_loc": total_loc,
            "c11_headers": scale_matrix[0]["files"],
            "shaders": len(shaders),
            "tests": scale_matrix[4]["files"],
            "tools": len(tools),
            "tracks_completed": 20,
            "tracks_total": 21,
            "latest_commit": commits[0]["sha"] if commits else "52f9542",
        },
        "scale_matrix": scale_matrix,
        "presets": [
            {
                "id": "headless",
                "label": "GCC Headless (No Vulkan)",
                "configure": "cmake --preset headless",
                "build": "cmake --build --preset headless -j6",
                "test": "ctest --preset headless --output-on-failure",
                "notes": "Zero Vulkan/Qt dependencies. Pure C11 simulation runtime.",
            },
            {
                "id": "dev",
                "label": "GCC Debug",
                "configure": "cmake --preset dev",
                "build": "cmake --build --preset dev -j6",
                "test": "ctest --preset dev --output-on-failure",
                "notes": "Full debug symbols with Vulkan renderer and Qt6 editor.",
            },
            {
                "id": "release",
                "label": "GCC Release",
                "configure": "cmake --preset release",
                "build": "cmake --build --preset release -j6",
                "test": "ctest --preset release --output-on-failure",
                "notes": "Optimized build used for CPU/GPU empirical benchmarks.",
            },
            {
                "id": "clang",
                "label": "Clang Debug",
                "configure": "cmake --preset clang",
                "build": "cmake --build --preset clang -j6",
                "test": "ctest --preset clang --output-on-failure",
                "notes": "Strict C11 verification under Clang + clang++.",
            },
            {
                "id": "asan",
                "label": "ASan + UBSan",
                "configure": "cmake --preset asan",
                "build": "cmake --build --preset asan -j6",
                "test": "ctest --preset asan --output-on-failure",
                "notes": "AddressSanitizer and UndefinedBehaviorSanitizer zero-leak gate.",
            },
            {
                "id": "tsan",
                "label": "ThreadSanitizer",
                "configure": "cmake --preset tsan",
                "build": "cmake --build --preset tsan -j6",
                "test": "ctest --preset tsan --output-on-failure",
                "notes": "Zero-data-race verification across job pool, crowd, and audio threads.",
            },
        ],
        "tools": [
            {
                "name": "rmj_headless_server",
                "file": "tools/rmj_headless_server.c",
                "role": "Dedicated zero-GPU/zero-Qt headless simulation server executable.",
            },
            {
                "name": "rmj_ai_bench",
                "file": "tools/rmj_ai_bench.c",
                "role": "1024-poly NavMesh A* + 512/1024-agent 4-LOD Jacobi crowd benchmark (3.73x @ 6w).",
            },
            {
                "name": "rmj_anim_bench",
                "file": "tools/rmj_anim_bench.c",
                "role": "64-bone rig, 256-character parallel Animation Graph & IK benchmark (3.79 ms @ 6w).",
            },
            {
                "name": "rmj_physics_bench",
                "file": "tools/rmj_physics_bench.c",
                "role": "AVL DBVT broadphase & 1k/4k/10k body simulation & raycast scaling benchmark.",
            },
        ],
        "editor_files": editor_files,
        "subsystems": subsystems,
        "shaders": shaders,
    }


def build_updates_feed(commits: list[dict]) -> dict:
    dispatches = [
        {
            "id": "t3-3-a",
            "code": "T3.3-A",
            "status": "IN PROGRESS",
            "category": "ACTIVE / T3.3",
            "date": "2027-01-01",
            "title": "GPU-Driven Pipeline & Production Rendering Foundation",
            "summary": "O(1) TLSF VRAM allocator, sync2 Render Graph barriers, SDL3 Wayland/X11 & Qt6 QVulkanInstance swapchains, and zero-readback GPU VFX indirect draw verified.",
            "paths": [
                "src/render/vulkan/vk_alloc.c",
                "src/render/vulkan/vk_render_graph.c",
                "src/render/vulkan/vk_swapchain.c",
                "src/platform/sdl3/sdl3_window.c",
                "editor/ViewportWidget.cpp",
            ],
            "checklist": [
                {"item": "O(1) TLSF GPU allocator (FL=24/SL=16, 8 per-tag budgets, 5120/5120 ops)", "done": True},
                {"item": "Live sync2 Render Graph + zero-readback GPU VFX vkCmdDrawIndirect", "done": True},
                {"item": "SDL3 Wayland (800x450) & X11 (640x360) swapchains SyncVal clean", "done": True},
                {"item": "Qt6 QWindow + QVulkanInstance Wayland lifecycle verified", "done": True},
                {"item": "Migrate main_rp / shadow_rp onto VK_KHR_dynamic_rendering", "done": False},
                {"item": "Eliminate synchronous blit wait fence (ENG-011)", "done": False},
            ],
        },
        {
            "id": "eng-011",
            "code": "ENG-011",
            "status": "IN PROGRESS",
            "category": "ISSUES",
            "date": "2027-01-01",
            "title": "Eliminate Synchronous Blit Wait Fence & Complete Dynamic Rendering",
            "summary": "Native windowed presentation verified on SDL3 and Qt6 Wayland; remaining P1 work removes the synchronous blit wait fence and migrates main_rp/shadow_rp to vkCmdBeginRendering.",
            "paths": [
                "src/render/vulkan/vk_swapchain.c",
                "src/render/vulkan/vk_pipeline.c",
                "src/render/vulkan/vk_render_graph.c",
            ],
            "checklist": [
                {"item": "rmj_vk_surface_provider abstract vtable (zero Vk*/Qt/OS leaks)", "done": True},
                {"item": "SyncVal-clean acquire barrier (TRANSFER_BIT)", "done": True},
                {"item": "Migrate pbr/shadow/human passes to dynamicRendering", "done": False},
                {"item": "Remove synchronous blit wait fence for fully overlapped frames", "done": False},
            ],
        },
        {
            "id": "t3-2",
            "code": "T3.2",
            "status": "COMPLETE",
            "category": "DIGITAL HUMAN",
            "date": "2026-12-29",
            "title": "Digital Human Pipeline & 9/9 Final Integration Gate",
            "summary": "Sparse morph targets, FACS + correctives, cross-rig retargeting, PBD cloth/hair, #usda 1.0 & DNA v2/JSON import, GPU morph compute, skin SSS, eye refraction, and Marschner hair.",
            "paths": [
                "include/ramanuj/human/digital_human.h",
                "src/render/vulkan/vk_human.c",
                "shaders/morph_eval.comp",
                "shaders/skin_sss.frag",
                "shaders/eye_refract.frag",
                "shaders/hair_marschner.frag",
            ],
            "checklist": [
                {"item": "CPU/GPU morph parity < 1e-4 verified on RX 550", "done": True},
                {"item": "Catmull-Rom quad-patch hair tessellation + Marschner shader", "done": True},
                {"item": "FacialRigPanel Qt6 UI + Sequencer facial key sync", "done": True},
            ],
        },
        {
            "id": "t3-1",
            "code": "T3.1",
            "status": "COMPLETE",
            "category": "RENDERING",
            "date": "2026-12-29",
            "title": "Sequencer & Cutscene Editor (14/14 Hardened)",
            "summary": "8 track types, Bezier/cubic curves, RSEQ v2 CRC-32 codec, runtime anim/FACS/audio/VFX bridges, 64-snapshot Undo/Redo, CurveEditorWidget, and Preview Cam override.",
            "paths": [
                "src/sequencer/sequencer.c",
                "src/sequencer/seq_binder.c",
                "src/sequencer/seq_runtime.c",
                "editor/SequencerPanel.cpp",
            ],
            "checklist": [
                {"item": "cutscene_render.unit clean across all 6 CMake presets", "done": True},
                {"item": "Qt6 offscreen --smoke-test verified with 0 leaks", "done": True},
            ],
        },
        {
            "id": "eng-001-003",
            "code": "PHYSICS B3",
            "status": "COMPLETE",
            "category": "SIMULATION",
            "date": "2027-01-01",
            "title": "Coupled 3x3/2x2 Joint Solvers, XPBD, AVL DBVT & Ackermann Vehicles",
            "summary": "Closed ENG-001, ENG-002, and ENG-003: coupled double-precision block solvers, warm-starting, XPBD compliance, AVL-balanced DBVT (10k bodies, h=16), and zero-alloc debug draw.",
            "paths": [
                "src/physics/physics.c",
                "src/physics/bvh.c",
                "tests/test_physics_b3.c",
                "tools/rmj_physics_bench.c",
            ],
            "checklist": [
                {"item": "1:50 10-link chain settled 0.0106 m; 100:1 stack verified", "done": True},
                {"item": "Allocator fault-injection sweeps with 0 leaks", "done": True},
            ],
        },
        {
            "id": "t2-7-b4",
            "code": "B4 AUDIO",
            "status": "COMPLETE",
            "category": "SIMULATION",
            "date": "2027-01-01",
            "title": "HRTF Binaural Audio, RFC 9639 FLAC/OGG & PipeWire/ALSA Threads",
            "summary": "Closed ENG-022: Woodworth ITD + Brown-Duda head-shadowing HRTF, lock-free SPSC ring buffer, C11 atomic seqlock, PipeWire-Pulse & ALSA backends, and physics occlusion bridge.",
            "paths": [
                "src/audio/audio_hrtf.c",
                "src/audio/audio_codec.c",
                "src/audio/audio_device.c",
                "src/audio/audio_bridge.c",
            ],
            "checklist": [
                {"item": "audio.unit & audio_b4.unit pass across all 6 presets", "done": True},
            ],
        },
    ]

    for c in commits[:15]:
        cat, status = classify_commit(c["message"])
        dispatches.append(
            {
                "id": f"commit-{c['sha']}",
                "code": c["sha"],
                "status": status,
                "category": cat,
                "date": c["date"],
                "title": c["message"],
                "summary": f"Commit {c['sha']} by {c['author']} on {c['date']}. Verified in local repository history.",
                "paths": ["https://github.com/Electroiscoding/ramanuj/commit/" + c["sha"]],
                "checklist": [],
                "is_commit": True,
            }
        )

    queue = [
        {"id": "T3.3-B", "title": "GPU-Driven Geometry", "scope": "Meshlets, indirect drawing, visibility buffer & GPU culling"},
        {"id": "T3.3-C", "title": "Virtualized Geometry", "scope": "Cluster DAG hierarchies, .rmjvg streaming, residency & fine-grained LOD"},
        {"id": "T3.3-D", "title": "Advanced Lighting", "scope": "Clustered forward+, VSM/PCSS, DDGI / screen-space GI & optional hardware RT"},
        {"id": "T3.3-E", "title": "Atmosphere & Volumetrics", "scope": "Rayleigh/Mie sky, froxel fog, volumetric clouds & water rendering"},
        {"id": "T3.3-F", "title": "Rendering Optimisation", "scope": "Temporal rendering, adaptive quality, vkCmdWriteTimestamp profiling & scalability"},
    ]

    return {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "active_track": "T3.3-A · GPU-Driven Rendering",
        "completion": "20 / 21 Modules Verified (95.2%)",
        "active_issue": "ENG-011 · Blit Wait Fence Removal",
        "dispatches": dispatches,
        "upcoming_queue": queue,
    }


def write_rss(feed_data: dict) -> None:
    now_rfc = format_datetime(datetime.now(timezone.utc))
    items_xml = []
    for d in feed_data["dispatches"][:20]:
        link = f"https://github.com/Electroiscoding/ramanuj"
        if d.get("is_commit") and d.get("paths"):
            link = d["paths"][0]
        items_xml.append(
            f"""    <item>
      <title>{escape('[' + d['code'] + '] ' + d['title'])}</title>
      <link>{escape(link)}</link>
      <guid isPermaLink="false">{escape(d['id'])}</guid>
      <pubDate>{escape(d['date'])}T00:00:00Z</pubDate>
      <description>{escape(d['summary'])}</description>
    </item>"""
        )

    rss = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Ramanuj Game Engine — Mission Updates</title>
    <link>https://github.com/Electroiscoding/ramanuj</link>
    <description>Live engineering dispatches, Track 3.3 GPU-driven rendering progress, and C11 engine releases.</description>
    <language>en-us</language>
    <lastBuildDate>{now_rfc}</lastBuildDate>
{chr(10).join(items_xml)}
  </channel>
</rss>
"""
    (OUT_DIR / "feed.xml").write_text(rss, encoding="utf-8")


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    commits = get_git_commits(25)
    engine_data = build_engine_data(commits)
    updates_feed = build_updates_feed(commits)

    (DATA_DIR / "engine-data.json").write_text(
        json.dumps(engine_data, indent=2) + "\n", encoding="utf-8"
    )
    (DATA_DIR / "updates-feed.json").write_text(
        json.dumps(updates_feed, indent=2) + "\n", encoding="utf-8"
    )
    write_rss(updates_feed)
    print(
        f"Synced {engine_data['metrics']['total_files']} files / "
        f"{engine_data['metrics']['total_loc']} LOC / "
        f"{len(commits)} commits."
    )


if __name__ == "__main__":
    main()
