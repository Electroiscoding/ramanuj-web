(function () {
  "use strict";

  const STORAGE_BOOKMARKS = "ramanuj_tracked_dispatches_v1";
  const STORAGE_LAST_VISIT = "ramanuj_last_visit_v1";

  const CATEGORIES = [
    "ALL",
    "ACTIVE / T3.3",
    "RENDERING",
    "SIMULATION",
    "DIGITAL HUMAN",
    "INFRA & ABI",
    "ISSUES",
    "BOOKMARKED",
  ];

  let feedState = {
    dispatches: [],
    upcoming: [],
    filter: "ALL",
    search: "",
    highlightId: null,
    bookmarks: new Set(JSON.parse(localStorage.getItem(STORAGE_BOOKMARKS) || "[]")),
    expanded: new Set(["t3-3-a", "eng-011"]),
  };

  function saveBookmarks() {
    localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify([...feedState.bookmarks]));
    const countEl = document.getElementById("drawer-bookmark-count");
    if (countEl) countEl.textContent = String(feedState.bookmarks.size);
  }

  function updateVisitDelta() {
    const banner = document.getElementById("visit-delta-banner");
    const prev = localStorage.getItem(STORAGE_LAST_VISIT);
    const now = new Date().toISOString().slice(0, 10);
    if (banner && prev) {
      banner.style.display = "inline-block";
      banner.textContent = `LAST VISIT: ${prev} · TRACKING ${feedState.bookmarks.size} MILESTONES`;
    }
    localStorage.setItem(STORAGE_LAST_VISIT, now);
  }

  async function tryHydrateGitHub(dispatches) {
    const syncEl = document.getElementById("kpi-sync");
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch("https://api.github.com/repos/Electroiscoding/ramanuj/commits?per_page=5", {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return dispatches;
      const commits = await res.json();
      if (Array.isArray(commits) && commits.length > 0) {
        if (syncEl) syncEl.textContent = "LIVE GITHUB SYNC (Electroiscoding/ramanuj)";
        const existingIds = new Set(dispatches.map((d) => d.id));
        const fresh = commits
          .map((c) => ({
            id: `commit-${c.sha.slice(0, 7)}`,
            code: c.sha.slice(0, 7),
            status: "COMPLETE",
            category: "INFRA & ABI",
            date: (c.commit?.author?.date || "").slice(0, 10),
            title: (c.commit?.message || "").split("\n")[0],
            summary: `Live GitHub commit ${c.sha.slice(0, 7)} by ${c.commit?.author?.name || "contributor"}.`,
            paths: [c.html_url],
            checklist: [],
            is_commit: true,
          }))
          .filter((item) => !existingIds.has(item.id));
        return [...fresh, ...dispatches];
      }
    } catch (_) {
      if (syncEl) syncEl.textContent = "LOCAL REPO SNAPSHOT";
    }
    return dispatches;
  }

  function renderFilters() {
    const bar = document.getElementById("updates-filters");
    if (!bar) return;
    bar.innerHTML = CATEGORIES.map((cat) => {
      const label = cat === "BOOKMARKED" ? `BOOKMARKED (${feedState.bookmarks.size})` : cat;
      const active = feedState.filter === cat ? "is-active" : "";
      return `<button class="filter-pill ${active}" data-cat="${cat}" role="tab" aria-selected="${feedState.filter === cat}">${label}</button>`;
    }).join("");
  }

  function renderDispatches() {
    const list = document.getElementById("dispatch-list");
    if (!list) return;

    const q = feedState.search.trim().toLowerCase();
    const items = feedState.dispatches.filter((d) => {
      if (feedState.filter === "BOOKMARKED" && !feedState.bookmarks.has(d.id)) return false;
      if (feedState.filter !== "ALL" && feedState.filter !== "BOOKMARKED" && d.category !== feedState.filter) {
        return false;
      }
      if (!q) return true;
      return (
        d.code.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        (d.paths || []).some((p) => p.toLowerCase().includes(q))
      );
    });

    if (items.length === 0) {
      list.innerHTML = `<div class="hairline-panel"><p class="lead-copy" style="margin:0;">No dispatches match filter "${feedState.filter}"${q ? ` and query "${q}"` : ""}.</p></div>`;
      return;
    }

    list.innerHTML = items
      .map((d) => {
        const isTracked = feedState.bookmarks.has(d.id);
        const isExpanded = feedState.expanded.has(d.id);
        const badgeCls =
          d.status === "IN PROGRESS"
            ? "status-pill--active"
            : d.status === "COMPLETE"
            ? "status-pill--done"
            : "status-pill--queued";

        const pathsHtml = (d.paths || [])
          .map((p) =>
            p.startsWith("http")
              ? `<a href="${p}" target="_blank" rel="noopener noreferrer" class="path-chip">COMMIT ↗</a>`
              : `<span class="path-chip">${p}</span>`
          )
          .join("");

        const checklistHtml =
          isExpanded && d.checklist && d.checklist.length > 0
            ? `<div class="checklist-drawer">${d.checklist
                .map(
                  (c) =>
                    `<div class="check-item ${c.done ? "is-done" : ""}"><span>[${c.done ? "x" : " "}]</span><span>${c.item}</span></div>`
                )
                .join("")}</div>`
            : "";

        return `
          <article class="dispatch-card ${feedState.highlightId === d.id ? "is-highlighted" : ""}" id="dispatch-${d.id}">
            <div class="dispatch-head">
              <div class="dispatch-meta">
                <span class="status-pill ${badgeCls}">${d.status}</span>
                <span style="color:var(--accent-telemetry); font-weight:600;">${d.code}</span>
                <span style="color:var(--ink-muted);">${d.category}</span>
                <span style="color:var(--ink-muted);" class="tabular-nums">${d.date}</span>
              </div>
              <div class="dispatch-actions">
                <button class="micro-btn ${isTracked ? "is-tracked" : ""}" data-track-id="${d.id}">${isTracked ? "★ TRACKED" : "☆ TRACK"}</button>
                <button class="micro-btn" data-copy-link="${d.id}">COPY LINK</button>
                ${
                  d.checklist && d.checklist.length > 0
                    ? `<button class="micro-btn" data-toggle-id="${d.id}">${isExpanded ? "HIDE SPEC" : "INSPECT SPEC"}</button>`
                    : ""
                }
              </div>
            </div>
            <h3 class="dispatch-title">${d.title}</h3>
            <p class="dispatch-summary">${d.summary}</p>
            <div class="dispatch-paths">${pathsHtml}</div>
            ${checklistHtml}
          </article>
        `;
      })
      .join("");
  }

  function renderUpcoming() {
    const body = document.getElementById("upcoming-queue-body");
    if (!body) return;
    body.innerHTML = feedState.upcoming
      .map(
        (u) => `
      <tr>
        <td style="color:var(--accent-telemetry); font-weight:600;">${u.id}</td>
        <td>${u.title}</td>
        <td style="color:var(--ink-secondary);">${u.scope}</td>
        <td><span class="status-pill status-pill--queued">QUEUED</span></td>
      </tr>
    `
      )
      .join("");
  }

  async function init(data) {
    feedState.dispatches = await tryHydrateGitHub(data.dispatches || []);
    feedState.upcoming = data.upcoming_queue || [];

    const kpiTrack = document.getElementById("kpi-track");
    const kpiComp = document.getElementById("kpi-completion");
    const kpiIssue = document.getElementById("kpi-issue");
    if (kpiTrack) kpiTrack.textContent = data.active_track;
    if (kpiComp) kpiComp.textContent = data.completion;
    if (kpiIssue) kpiIssue.textContent = data.active_issue;

    saveBookmarks();
    updateVisitDelta();
    renderFilters();
    renderDispatches();
    renderUpcoming();

    document.getElementById("updates-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      feedState.filter = btn.dataset.cat;
      renderFilters();
      renderDispatches();
    });

    document.getElementById("updates-search")?.addEventListener("input", (e) => {
      feedState.search = e.target.value === "/" ? "" : e.target.value;
      renderDispatches();
    });

    document.getElementById("dispatch-list")?.addEventListener("click", (e) => {
      const trackBtn = e.target.closest("[data-track-id]");
      if (trackBtn) {
        const id = trackBtn.dataset.trackId;
        if (feedState.bookmarks.has(id)) feedState.bookmarks.delete(id);
        else feedState.bookmarks.add(id);
        saveBookmarks();
        renderFilters();
        renderDispatches();
        return;
      }

      const toggleBtn = e.target.closest("[data-toggle-id]");
      if (toggleBtn) {
        const id = toggleBtn.dataset.toggleId;
        if (feedState.expanded.has(id)) feedState.expanded.delete(id);
        else feedState.expanded.add(id);
        renderDispatches();
        return;
      }

      const copyBtn = e.target.closest("[data-copy-link]");
      if (copyBtn) {
        const url = `${location.origin}${location.pathname}#updates/${copyBtn.dataset.copyLink}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        copyBtn.textContent = "COPIED";
        setTimeout(() => {
          copyBtn.textContent = "COPY LINK";
        }, 1200);
      }
    });
  }

  window.RamanujUpdates = {
    init,
    focusDispatch(id) {
      feedState.filter = "ALL";
      feedState.search = "";
      feedState.highlightId = id;
      feedState.expanded.add(id);
      const searchEl = document.getElementById("updates-search");
      if (searchEl) searchEl.value = "";
      renderFilters();
      renderDispatches();
      requestAnimationFrame(() => {
        document.getElementById(`dispatch-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    },
    showBookmarked() {
      feedState.filter = "BOOKMARKED";
      renderFilters();
      renderDispatches();
    },
  };
})();
