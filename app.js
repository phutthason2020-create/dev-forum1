// DevForum Application Logic (local-first with localStorage persistence)
(function () {
  const STORAGE_KEY = "devforum_state_v1";
  const THEME_KEY = "devforum_theme";
  const { render: renderMd, strip: stripMd, escape: esc } = window.DevMarkdown;

  const AVATAR_COLORS = ["#3b82f6", "#8b5cf6", "#ec4899", "#10b981", "#f59e0b", "#06b6d4", "#f97316", "#6366f1"];

  const ui = {
    view: "feed", // feed | thread | bookmarks | tags | members
    threadId: null,
    category: "all",
    tag: null,
    sort: "hot", // hot | newest | top | unanswered
    search: ""
  };

  let state = loadState();

  function cloneSeed() {
    const seed = window.DEV_FORUM_SEED;
    return {
      categories: seed.categories.map((c) => ({ ...c })),
      users: seed.users.map((u) => ({ ...u })),
      threads: seed.threads.map((t) => ({
        ...t,
        tags: [...t.tags],
        replies: t.replies.map((r) => ({ ...r }))
      })),
      currentUserId: seed.users[0].id,
      userVotes: {}, // { [key]: 1 | -1 }  key = threadId or `${threadId}:${replyId}`
      bookmarks: [] // array of threadId
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.threads) && Array.isArray(parsed.users)) {
          return parsed;
        }
      }
    } catch (_) {
      // Fall back to seed data
    }
    const fresh = cloneSeed();
    saveState(fresh);
    return fresh;
  }

  function saveState(next = state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Ignore storage quota issues
    }
  }

  function toast(msg) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function getUser(id) {
    return (
      state.users.find((u) => u.id === id) || {
        id: "unknown",
        name: "Developer",
        handle: "dev",
        role: "Member",
        color: "#64748b",
        reputation: 0
      }
    );
  }

  function getCurrentUser() {
    return getUser(state.currentUserId);
  }

  function getCategory(id) {
    return state.categories.find((c) => c.id === id) || state.categories[0];
  }

  function initials(name) {
    return (name || "D")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");
  }

  function timeAgo(ts) {
    const diff = Math.max(0, Date.now() - ts);
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return "just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    if (day < 30) return `${day}d ago`;
    return new Date(ts).toLocaleDateString();
  }

  function hotScore(t) {
    const hoursOld = Math.max(1, (Date.now() - t.createdAt) / 36e5);
    const engagement = t.votes * 2 + t.replies.length * 4 + (t.acceptedReplyId ? 5 : 0);
    return (t.pinned ? 10000 : 0) + engagement / Math.pow(hoursOld + 2, 0.7);
  }

  function countTags() {
    const map = {};
    state.threads.forEach((t) => {
      t.tags.forEach((tag) => {
        map[tag] = (map[tag] || 0) + 1;
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  function filteredThreads() {
    let list = [...state.threads];

    if (ui.view === "bookmarks") {
      const set = new Set(state.bookmarks);
      list = list.filter((t) => set.has(t.id));
    }

    if (ui.category && ui.category !== "all" && ui.view === "feed") {
      list = list.filter((t) => t.category === ui.category);
    }

    if (ui.tag) {
      list = list.filter((t) => t.tags.includes(ui.tag));
    }

    if (ui.search.trim()) {
      const q = ui.search.trim().toLowerCase();
      list = list.filter((t) => {
        const author = getUser(t.authorId);
        return (
          t.title.toLowerCase().includes(q) ||
          t.body.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
          author.name.toLowerCase().includes(q) ||
          author.handle.toLowerCase().includes(q) ||
          t.replies.some((r) => r.body.toLowerCase().includes(q))
        );
      });
    }

    if (ui.sort === "unanswered") {
      list = list.filter((t) => t.replies.length === 0 && !t.acceptedReplyId);
      list.sort((a, b) => b.createdAt - a.createdAt);
    } else if (ui.sort === "newest") {
      list.sort((a, b) => b.createdAt - a.createdAt);
    } else if (ui.sort === "top") {
      list.sort((a, b) => b.votes - a.votes);
    } else {
      list.sort((a, b) => hotScore(b) - hotScore(a));
    }

    return list;
  }

  // Theme
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || "dark";
    document.documentElement.setAttribute("data-theme", saved);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
  }

  // Rendering helpers
  function renderTopProfile() {
    const user = getCurrentUser();
    const av = document.getElementById("current-user-avatar");
    av.textContent = initials(user.name);
    av.style.background = user.color;
    document.getElementById("current-user-name").textContent = `@${user.handle}`;
  }

  function renderSidebars() {
    // Active nav item
    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      const v = btn.dataset.view;
      btn.classList.toggle("active", ui.view === v || (ui.view === "thread" && v === "feed"));
    });

    document.getElementById("bookmark-count").textContent = state.bookmarks.length;

    // Categories
    const catList = document.getElementById("category-list");
    catList.innerHTML = state.categories
      .map((c) => {
        const count =
          c.id === "all"
            ? state.threads.length
            : state.threads.filter((t) => t.category === c.id).length;
        const active = ui.view === "feed" && ui.category === c.id;
        return `
          <button class="nav-item ${active ? "active" : ""}" data-category="${esc(c.id)}">
            <span class="cat-dot" style="background:${c.color}"></span>
            <span>${esc(c.name)}</span>
            <span class="nav-badge">${count}</span>
          </button>`;
      })
      .join("");

    // Stats
    const totalReplies = state.threads.reduce((sum, t) => sum + t.replies.length, 0);
    const solvedCount = state.threads.filter((t) => !!t.acceptedReplyId).length;
    document.getElementById("stats-grid").innerHTML = `
      <div class="stat-box"><div class="stat-value">${state.threads.length}</div><div class="stat-label">Threads</div></div>
      <div class="stat-box"><div class="stat-value">${totalReplies}</div><div class="stat-label">Replies</div></div>
      <div class="stat-box"><div class="stat-value">${solvedCount}</div><div class="stat-label">Solved</div></div>
      <div class="stat-box"><div class="stat-value">${state.users.length}</div><div class="stat-label">Members</div></div>
    `;

    // Trending tags
    const tags = countTags().slice(0, 12);
    document.getElementById("trending-tags").innerHTML = tags
      .map(
        ([tag, count]) =>
          `<button class="tag ${ui.tag === tag ? "active" : ""}" data-tag="${esc(tag)}">#${esc(tag)} <span class="muted">${count}</span></button>`
      )
      .join("");

    // Top contributors
    const topUsers = [...state.users].sort((a, b) => b.reputation - a.reputation).slice(0, 5);
    document.getElementById("top-contributors").innerHTML = topUsers
      .map(
        (u) => `
        <div class="contributor-row">
          <span class="avatar avatar-md" style="background:${u.color}">${esc(initials(u.name))}</span>
          <div class="contributor-info">
            <div class="contributor-name">${esc(u.name)}</div>
            <div class="contributor-meta">@${esc(u.handle)}</div>
          </div>
          <span class="rep-pill">${u.reputation}</span>
        </div>`
      )
      .join("");

    // Populate category dropdown inside modal
    const select = document.getElementById("thread-category-input");
    if (select && !select.options.length) {
      select.innerHTML = state.categories
        .filter((c) => c.id !== "all")
        .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
        .join("");
    }
  }

  function renderVoteControl(key, score, direction = "vertical") {
    const myVote = state.userVotes[key] || 0;
    return `
      <div class="vote-box">
        <button class="vote-btn ${myVote === 1 ? "upvoted" : ""}" data-vote-key="${esc(key)}" data-vote-dir="1" title="Upvote" aria-label="Upvote">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>
        </button>
        <span class="vote-score">${score}</span>
        <button class="vote-btn ${myVote === -1 ? "downvoted" : ""}" data-vote-key="${esc(key)}" data-vote-dir="-1" title="Downvote" aria-label="Downvote">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
      </div>`;
  }

  function renderFeedView() {
    const list = filteredThreads();
    const isBookmarks = ui.view === "bookmarks";
    const cat = getCategory(ui.category);
    const title = isBookmarks ? "Bookmarked Threads" : cat.id === "all" ? "Developer Discussions" : cat.name;
    const subtitle = isBookmarks
      ? "Threads you saved to revisit later."
      : `${list.length} thread${list.length === 1 ? "" : "s"} matching your current view.`;

    const activeFilters = [];
    if (ui.tag) {
      activeFilters.push(
        `<button class="tag active" data-clear-tag="1">#${esc(ui.tag)} &times;</button>`
      );
    }
    if (ui.search.trim()) {
      activeFilters.push(
        `<button class="tag active" data-clear-search="1">Search: "${esc(ui.search.trim())}" &times;</button>`
      );
    }

    const sortTabs = ["hot", "newest", "top", "unanswered"]
      .map(
        (s) =>
          `<button class="sort-tab ${ui.sort === s ? "active" : ""}" data-sort="${s}">${s[0].toUpperCase() + s.slice(1)}</button>`
      )
      .join("");

    const cardsHtml = list.length
      ? list
          .map((t) => {
            const author = getUser(t.authorId);
            const c = getCategory(t.category);
            const bookmarked = state.bookmarks.includes(t.id);
            const excerpt = stripMd(t.body).slice(0, 175);
            return `
              <article class="thread-card ${t.acceptedReplyId ? "solved" : ""}">
                ${renderVoteControl(t.id, t.votes)}
                <div class="thread-body-col">
                  <div class="thread-meta-top">
                    <span class="cat-badge"><span class="cat-dot" style="background:${c.color}"></span>${esc(c.name)}</span>
                    ${t.pinned ? `<span class="pinned-badge">Pinned</span>` : ""}
                    ${t.acceptedReplyId ? `<span class="solved-badge">✓ Solved</span>` : ""}
                    <span>Posted by <strong>@${esc(author.handle)}</strong> · ${timeAgo(t.createdAt)}</span>
                  </div>
                  <h2 class="thread-title" data-open-thread="${esc(t.id)}">${esc(t.title)}</h2>
                  <p class="thread-excerpt">${esc(excerpt)}${stripMd(t.body).length > 175 ? "…" : ""}</p>
                  <div class="thread-footer">
                    <div class="thread-tags">
                      ${t.tags.map((tag) => `<button class="tag" data-tag="${esc(tag)}">#${esc(tag)}</button>`).join("")}
                    </div>
                    <div class="thread-stats">
                      <button class="stat-item" data-open-thread="${esc(t.id)}" title="Replies">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        <span>${t.replies.length}</span>
                      </button>
                      <span class="stat-item" title="Views">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                        <span>${t.views}</span>
                      </span>
                      <button class="stat-item ${bookmarked ? "bookmarked" : ""}" data-bookmark="${esc(t.id)}" title="${bookmarked ? "Remove bookmark" : "Bookmark thread"}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="${bookmarked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                      </button>
                    </div>
                  </div>
                </div>
              </article>`;
          })
          .join("")
      : `
        <div class="empty-state">
          <h3>${isBookmarks ? "No bookmarks yet" : "No matching threads"}</h3>
          <p class="muted">${
            isBookmarks
              ? "Click the bookmark icon on any discussion to save it here."
              : "Try clearing your filters or start a new discussion."
          }</p>
          ${
            isBookmarks
              ? `<button class="btn btn-secondary" data-view-switch="feed">Browse Discussions</button>`
              : `<button class="btn btn-primary" id="empty-new-thread-btn">Start a Thread</button>`
          }
        </div>`;

    return `
      <div class="feed-header">
        <div>
          <h1 class="feed-title">${esc(title)}</h1>
          <p class="feed-subtitle">${esc(subtitle)}</p>
        </div>
        <div class="sort-tabs">${sortTabs}</div>
      </div>
      ${
        activeFilters.length
          ? `<div class="active-filters"><span class="muted">Active filters:</span>${activeFilters.join("")}<button class="text-btn" data-reset-filters="1" style="margin-left:auto">Clear all</button></div>`
          : ""
      }
      <div class="thread-list">${cardsHtml}</div>
    `;
  }

  function renderThreadDetailView() {
    const t = state.threads.find((x) => x.id === ui.threadId);
    if (!t) {
      ui.view = "feed";
      return renderFeedView();
    }

    const author = getUser(t.authorId);
    const cat = getCategory(t.category);
    const bookmarked = state.bookmarks.includes(t.id);
    const isAuthor = t.authorId === state.currentUserId;

    const sortedReplies = [...t.replies].sort((a, b) => {
      if (a.id === t.acceptedReplyId) return -1;
      if (b.id === t.acceptedReplyId) return 1;
      return b.votes - a.votes || a.createdAt - b.createdAt;
    });

    const repliesHtml = sortedReplies.length
      ? sortedReplies
          .map((r) => {
            const rAuthor = getUser(r.authorId);
            const isAccepted = r.id === t.acceptedReplyId;
            const canDelete = r.authorId === state.currentUserId;
            return `
              <article class="reply-card ${isAccepted ? "accepted" : ""}">
                ${renderVoteControl(`${t.id}:${r.id}`, r.votes)}
                <div style="min-width:0">
                  <div class="reply-meta">
                    <div class="author-info">
                      <span class="avatar avatar-sm" style="background:${rAuthor.color}">${esc(initials(rAuthor.name))}</span>
                      <span><strong>${esc(rAuthor.name)}</strong> <span class="muted">@${esc(rAuthor.handle)} · ${timeAgo(r.createdAt)}</span></span>
                    </div>
                    ${isAccepted ? `<span class="solved-badge">✓ Accepted Answer</span>` : ""}
                  </div>
                  <div class="markdown-body">${renderMd(r.body)}</div>
                  <div class="reply-footer">
                    ${
                      isAuthor
                        ? `<button class="btn btn-sm ${isAccepted ? "btn-secondary" : "btn-ghost"}" data-accept-reply="${esc(r.id)}">${isAccepted ? "Unaccept" : "✓ Mark as Answer"}</button>`
                        : ""
                    }
                    ${
                      canDelete
                        ? `<button class="btn btn-sm btn-ghost" data-delete-reply="${esc(r.id)}">Delete</button>`
                        : ""
                    }
                  </div>
                </div>
              </article>`;
          })
          .join("")
      : `<div class="empty-state"><p class="muted">No replies yet. Be the first to share a solution or perspective!</p></div>`;

    return `
      <button class="detail-back" data-view-switch="feed">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        Back to discussions
      </button>

      <section class="detail-card">
        <div class="detail-header">
          <div class="thread-meta-top">
            <span class="cat-badge"><span class="cat-dot" style="background:${cat.color}"></span>${esc(cat.name)}</span>
            ${t.acceptedReplyId ? `<span class="solved-badge">✓ Solved</span>` : ""}
            <span class="muted">${t.views} views · ${t.replies.length} repl${t.replies.length === 1 ? "y" : "ies"}</span>
          </div>
          <h1 class="detail-title">${esc(t.title)}</h1>
          <div class="detail-author-row">
            <div class="author-info">
              <span class="avatar avatar-md" style="background:${author.color}">${esc(initials(author.name))}</span>
              <div>
                <div><strong>${esc(author.name)}</strong> <span class="muted">@${esc(author.handle)}</span></div>
                <div class="muted small">${esc(author.role)} · Posted ${timeAgo(t.createdAt)}</div>
              </div>
            </div>
            <div class="detail-actions">
              <button class="btn btn-sm btn-secondary" data-bookmark="${esc(t.id)}">${bookmarked ? "★ Saved" : "☆ Bookmark"}</button>
              ${isAuthor ? `<button class="btn btn-sm btn-danger" data-delete-thread="${esc(t.id)}">Delete</button>` : ""}
            </div>
          </div>
        </div>

        <div class="detail-content-grid">
          ${renderVoteControl(t.id, t.votes)}
          <div style="min-width:0">
            <div class="markdown-body">${renderMd(t.body)}</div>
            <div class="thread-tags" style="margin-top:16px">
              ${t.tags.map((tag) => `<button class="tag" data-tag="${esc(tag)}">#${esc(tag)}</button>`).join("")}
            </div>
          </div>
        </div>
      </section>

      <section class="replies-section">
        <div class="replies-header">
          <h3>${t.replies.length} Repl${t.replies.length === 1 ? "y" : "ies"}</h3>
        </div>
        ${repliesHtml}
      </section>

      <section class="composer-card">
        <h3>Post a reply as <strong>@${esc(getCurrentUser().handle)}</strong></h3>
        <form id="reply-form">
          <div class="editor-tabs">
            <button type="button" class="tab-btn active" data-editor-tab="write" data-scope="reply">Write</button>
            <button type="button" class="tab-btn" data-editor-tab="preview" data-scope="reply">Preview</button>
            <span class="editor-hint">Markdown &amp; fenced code supported</span>
          </div>
          <textarea id="reply-body-input" rows="5" required minlength="4" placeholder="Write a helpful response, paste a snippet, or ask a follow-up…"></textarea>
          <div id="reply-preview" class="markdown-body preview-box hidden"></div>
          <div class="modal-footer" style="margin-top:12px">
            <button type="submit" class="btn btn-primary">Post Reply</button>
          </div>
        </form>
      </section>
    `;
  }

  function renderTagsView() {
    const tags = countTags();
    return `
      <div class="feed-header">
        <div>
          <h1 class="feed-title">Explore Tags</h1>
          <p class="feed-subtitle">Browse discussions by technology, framework, or topic.</p>
        </div>
      </div>
      <div class="card-grid">
        ${tags
          .map(
            ([tag, count]) => `
            <button class="info-card" style="text-align:left;cursor:pointer" data-tag="${esc(tag)}">
              <span class="tag" style="align-self:flex-start">#${esc(tag)}</span>
              <span class="muted small">${count} thread${count === 1 ? "" : "s"}</span>
            </button>`
          )
          .join("")}
      </div>
    `;
  }

  function renderMembersView() {
    const sorted = [...state.users].sort((a, b) => b.reputation - a.reputation);
    return `
      <div class="feed-header">
        <div>
          <h1 class="feed-title">Contributors</h1>
          <p class="feed-subtitle">Community members ranked by reputation.</p>
        </div>
      </div>
      <div class="card-grid">
        ${sorted
          .map((u) => {
            const posts = state.threads.filter((t) => t.authorId === u.id).length;
            const replies = state.threads.reduce(
              (sum, t) => sum + t.replies.filter((r) => r.authorId === u.id).length,
              0
            );
            return `
              <div class="info-card">
                <div class="member-card-head">
                  <span class="avatar avatar-lg" style="background:${u.color}">${esc(initials(u.name))}</span>
                  <div style="min-width:0">
                    <div class="contributor-name">${esc(u.name)}</div>
                    <div class="contributor-meta">@${esc(u.handle)}</div>
                  </div>
                </div>
                <div class="muted small">${esc(u.role)}</div>
                <div class="thread-stats" style="margin-top:4px">
                  <span class="rep-pill">★ ${u.reputation} rep</span>
                  <span>${posts} threads</span>
                  <span>${replies} replies</span>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    `;
  }

  function render() {
    renderTopProfile();
    renderSidebars();

    const main = document.getElementById("main-content");
    if (ui.view === "thread") {
      main.innerHTML = renderThreadDetailView();
    } else if (ui.view === "tags") {
      main.innerHTML = renderTagsView();
    } else if (ui.view === "members") {
      main.innerHTML = renderMembersView();
    } else {
      main.innerHTML = renderFeedView();
    }
  }

  // Modals
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
    if (id === "account-modal") renderAccountList();
    if (id === "thread-modal") {
      setTimeout(() => document.getElementById("thread-title-input").focus(), 40);
    }
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function renderAccountList() {
    const el = document.getElementById("account-list");
    el.innerHTML = state.users
      .map(
        (u) => `
        <button type="button" class="account-option ${u.id === state.currentUserId ? "active" : ""}" data-switch-user="${esc(u.id)}">
          <span class="avatar avatar-md" style="background:${u.color}">${esc(initials(u.name))}</span>
          <div style="flex:1">
            <div style="font-weight:600">${esc(u.name)} <span class="muted">@${esc(u.handle)}</span></div>
            <div class="muted small">${esc(u.role)} · ${u.reputation} rep</div>
          </div>
          ${u.id === state.currentUserId ? `<span class="solved-badge">Active</span>` : ""}
        </button>`
      )
      .join("");
  }

  function closeMobileSidebar() {
    document.getElementById("left-sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.add("hidden");
  }

  // Mutations
  function applyVote(key, dir) {
    const prev = state.userVotes[key] || 0;
    const next = prev === dir ? 0 : dir;
    const delta = next - prev;
    if (delta === 0) return;

    state.userVotes[key] = next;
    if (next === 0) delete state.userVotes[key];

    if (key.includes(":")) {
      const [tid, rid] = key.split(":");
      const t = state.threads.find((x) => x.id === tid);
      const r = t?.replies.find((x) => x.id === rid);
      if (r) {
        r.votes += delta;
        const author = state.users.find((u) => u.id === r.authorId);
        if (author) author.reputation = Math.max(0, author.reputation + delta * 5);
      }
    } else {
      const t = state.threads.find((x) => x.id === key);
      if (t) {
        t.votes += delta;
        const author = state.users.find((u) => u.id === t.authorId);
        if (author) author.reputation = Math.max(0, author.reputation + delta * 10);
      }
    }

    saveState();
    render();
  }

  function toggleBookmark(threadId) {
    const idx = state.bookmarks.indexOf(threadId);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      toast("Removed from bookmarks");
    } else {
      state.bookmarks.push(threadId);
      toast("Saved to bookmarks");
    }
    saveState();
    render();
  }

  function openThread(threadId) {
    const t = state.threads.find((x) => x.id === threadId);
    if (!t) return;
    t.views += 1;
    ui.view = "thread";
    ui.threadId = threadId;
    saveState();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Event delegation
  document.addEventListener("click", (e) => {
    const closeTarget = e.target.closest("[data-close-modal]");
    if (closeTarget) {
      closeModal(closeTarget.dataset.closeModal);
      return;
    }

    const copyBtn = e.target.closest("[data-copy-code]");
    if (copyBtn) {
      const code = copyBtn.closest(".code-block")?.querySelector("code")?.textContent || "";
      navigator.clipboard?.writeText(code).then(() => {
        copyBtn.textContent = "Copied!";
        setTimeout(() => (copyBtn.textContent = "Copy"), 1400);
      });
      return;
    }

    const tabBtn = e.target.closest("[data-editor-tab]");
    if (tabBtn) {
      const scope = tabBtn.dataset.scope;
      const mode = tabBtn.dataset.editorTab;
      tabBtn.parentElement.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === tabBtn));
      const textarea =
        scope === "reply"
          ? document.getElementById("reply-body-input")
          : document.getElementById("thread-body-input");
      const preview =
        scope === "reply"
          ? document.getElementById("reply-preview")
          : document.getElementById("new-thread-preview");
      if (mode === "preview") {
        preview.innerHTML = renderMd(textarea.value) || `<p class="muted">Nothing to preview yet.</p>`;
        textarea.classList.add("hidden");
        preview.classList.remove("hidden");
      } else {
        preview.classList.add("hidden");
        textarea.classList.remove("hidden");
        textarea.focus();
      }
      return;
    }

    const navBtn = e.target.closest(".nav-item[data-view]");
    if (navBtn) {
      ui.view = navBtn.dataset.view;
      ui.threadId = null;
      closeMobileSidebar();
      render();
      return;
    }

    const viewSwitch = e.target.closest("[data-view-switch]");
    if (viewSwitch) {
      ui.view = viewSwitch.dataset.viewSwitch;
      ui.threadId = null;
      render();
      return;
    }

    const catBtn = e.target.closest("[data-category]");
    if (catBtn) {
      ui.view = "feed";
      ui.threadId = null;
      ui.category = catBtn.dataset.category;
      closeMobileSidebar();
      render();
      return;
    }

    const tagBtn = e.target.closest("[data-tag]");
    if (tagBtn) {
      ui.view = "feed";
      ui.threadId = null;
      ui.tag = ui.tag === tagBtn.dataset.tag ? null : tagBtn.dataset.tag;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (e.target.closest("[data-clear-tag]")) {
      ui.tag = null;
      render();
      return;
    }

    if (e.target.closest("[data-clear-search]")) {
      ui.search = "";
      document.getElementById("search-input").value = "";
      document.getElementById("search-clear").classList.add("hidden");
      render();
      return;
    }

    if (e.target.closest("[data-reset-filters]")) {
      ui.tag = null;
      ui.category = "all";
      ui.search = "";
      document.getElementById("search-input").value = "";
      document.getElementById("search-clear").classList.add("hidden");
      render();
      return;
    }

    const sortBtn = e.target.closest("[data-sort]");
    if (sortBtn) {
      ui.sort = sortBtn.dataset.sort;
      render();
      return;
    }

    const voteBtn = e.target.closest("[data-vote-key]");
    if (voteBtn) {
      applyVote(voteBtn.dataset.voteKey, Number(voteBtn.dataset.voteDir));
      return;
    }

    const bookmarkBtn = e.target.closest("[data-bookmark]");
    if (bookmarkBtn) {
      toggleBookmark(bookmarkBtn.dataset.bookmark);
      return;
    }

    const openBtn = e.target.closest("[data-open-thread]");
    if (openBtn) {
      openThread(openBtn.dataset.openThread);
      return;
    }

    const acceptBtn = e.target.closest("[data-accept-reply]");
    if (acceptBtn) {
      const t = state.threads.find((x) => x.id === ui.threadId);
      if (!t) return;
      const rid = acceptBtn.dataset.acceptReply;
      t.acceptedReplyId = t.acceptedReplyId === rid ? null : rid;
      saveState();
      toast(t.acceptedReplyId ? "Marked as accepted answer!" : "Removed accepted answer");
      render();
      return;
    }

    const deleteReplyBtn = e.target.closest("[data-delete-reply]");
    if (deleteReplyBtn) {
      const t = state.threads.find((x) => x.id === ui.threadId);
      if (!t) return;
      const rid = deleteReplyBtn.dataset.deleteReply;
      t.replies = t.replies.filter((r) => r.id !== rid);
      if (t.acceptedReplyId === rid) t.acceptedReplyId = null;
      saveState();
      toast("Reply deleted");
      render();
      return;
    }

    const deleteThreadBtn = e.target.closest("[data-delete-thread]");
    if (deleteThreadBtn) {
      const tid = deleteThreadBtn.dataset.deleteThread;
      state.threads = state.threads.filter((t) => t.id !== tid);
      state.bookmarks = state.bookmarks.filter((id) => id !== tid);
      ui.view = "feed";
      ui.threadId = null;
      saveState();
      toast("Thread deleted");
      render();
      return;
    }

    const switchUserBtn = e.target.closest("[data-switch-user]");
    if (switchUserBtn) {
      state.currentUserId = switchUserBtn.dataset.switchUser;
      saveState();
      closeModal("account-modal");
      toast(`Switched to @${getCurrentUser().handle}`);
      render();
      return;
    }

    if (e.target.closest("#empty-new-thread-btn")) {
      openModal("thread-modal");
    }
  });

  // Form submissions
  document.addEventListener("submit", (e) => {
    if (e.target.id === "new-thread-form") {
      e.preventDefault();
      const title = document.getElementById("thread-title-input").value.trim();
      const category = document.getElementById("thread-category-input").value;
      const rawTags = document.getElementById("thread-tags-input").value;
      const body = document.getElementById("thread-body-input").value.trim();

      if (title.length < 6 || body.length < 12) return;

      const tags = rawTags
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-"))
        .filter(Boolean)
        .slice(0, 5);

      const newThread = {
        id: `t_${Date.now()}`,
        title,
        category,
        tags: tags.length ? tags : [category],
        authorId: state.currentUserId,
        createdAt: Date.now(),
        views: 1,
        votes: 1,
        pinned: false,
        acceptedReplyId: null,
        body,
        replies: []
      };

      state.threads.unshift(newThread);
      state.userVotes[newThread.id] = 1;
      const author = state.users.find((u) => u.id === state.currentUserId);
      if (author) author.reputation += 15;

      saveState();
      e.target.reset();
      document.getElementById("thread-body-input").classList.remove("hidden");
      document.getElementById("new-thread-preview").classList.add("hidden");
      closeModal("thread-modal");
      ui.view = "thread";
      ui.threadId = newThread.id;
      toast("Thread published!");
      render();
      return;
    }

    if (e.target.id === "reply-form") {
      e.preventDefault();
      const input = document.getElementById("reply-body-input");
      const body = input.value.trim();
      if (body.length < 4) return;
      const t = state.threads.find((x) => x.id === ui.threadId);
      if (!t) return;

      const newReply = {
        id: `r_${Date.now()}`,
        authorId: state.currentUserId,
        createdAt: Date.now(),
        votes: 1,
        body
      };

      t.replies.push(newReply);
      state.userVotes[`${t.id}:${newReply.id}`] = 1;
      const author = state.users.find((u) => u.id === state.currentUserId);
      if (author) author.reputation += 10;

      saveState();
      toast("Reply posted!");
      render();
      return;
    }

    if (e.target.id === "custom-account-form") {
      e.preventDefault();
      const name = document.getElementById("custom-name-input").value.trim();
      const handle = document.getElementById("custom-handle-input").value.trim().toLowerCase();
      if (!name || !handle) return;

      let existing = state.users.find((u) => u.handle.toLowerCase() === handle);
      if (!existing) {
        existing = {
          id: `u_${Date.now()}`,
          name,
          handle,
          role: "Community Developer",
          color: AVATAR_COLORS[state.users.length % AVATAR_COLORS.length],
          reputation: 10
        };
        state.users.push(existing);
      }
      state.currentUserId = existing.id;
      saveState();
      e.target.reset();
      closeModal("account-modal");
      toast(`Signed in as @${existing.handle}`);
      render();
    }
  });

  // Topbar controls
  document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("new-thread-btn").addEventListener("click", () => openModal("thread-modal"));
  document.getElementById("profile-btn").addEventListener("click", () => openModal("account-modal"));

  document.getElementById("brand-link").addEventListener("click", (e) => {
    e.preventDefault();
    ui.view = "feed";
    ui.threadId = null;
    ui.category = "all";
    ui.tag = null;
    render();
  });

  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  searchInput.addEventListener("input", () => {
    ui.search = searchInput.value;
    searchClear.classList.toggle("hidden", !ui.search);
    if (ui.view === "thread") ui.view = "feed";
    render();
  });
  searchClear.addEventListener("click", () => {
    ui.search = "";
    searchInput.value = "";
    searchClear.classList.add("hidden");
    render();
  });

  document.getElementById("mobile-menu-btn").addEventListener("click", () => {
    document.getElementById("left-sidebar").classList.toggle("open");
    document.getElementById("sidebar-backdrop").classList.toggle("hidden");
  });
  document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

  document.getElementById("reset-demo-btn").addEventListener("click", () => {
    state = cloneSeed();
    saveState();
    ui.view = "feed";
    ui.threadId = null;
    ui.category = "all";
    ui.tag = null;
    ui.search = "";
    searchInput.value = "";
    searchClear.classList.add("hidden");
    toast("Demo data restored");
    render();
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === "Escape") {
      closeModal("thread-modal");
      closeModal("account-modal");
      closeMobileSidebar();
    }
  });

  initTheme();
  render();
})();
