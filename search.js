/* ════════════════════════════════════════════════════
   Search.js  —  Explore / Search section
   ✅ v3: All bugs fixed — follow toggle, filter reset,
          keyboard listener leak, hashtag highlight,
          recent searches re-render, accent class fix,
          filter tag active state, empty-query restore
   Depends on: Feed.html SPA structure
════════════════════════════════════════════════════ */

const Search = (() => {

  /* ══════════════════════════════
     STATE
  ══════════════════════════════ */
  let _filter        = 'all';
  let _query         = '';
  let _initialized   = false;
  let _debounceTimer = null;
  let _followedSet   = new Set(JSON.parse(localStorage.getItem('bdz_followed') || '[]'));
  let _recentSearches = JSON.parse(localStorage.getItem('bdz_recent_searches') || '[]');
  let _selectedIndex  = -1;
  let _currentResults = [];

  /* ══════════════════════════════
     STATIC DATA
  ══════════════════════════════ */
  const TRENDING_TAGS = [
    { tag: '#বাংলাদেশ',   count: '১২.৪K পোস্ট', color: '#1d4ed8' },
    { tag: '#ঢাকা',       count: '৮.১K পোস্ট',  color: '#7c3aed' },
    { tag: '#প্রেম',      count: '৬.৮K পোস্ট',  color: '#ec4899' },
    { tag: '#ক্রিকেট',   count: '৫.২K পোস্ট',  color: '#059669' },
    { tag: '#ফটোগ্রাফি', count: '৩.৯K পোস্ট',  color: '#d97706' },
    { tag: '#রাজনীতি',   count: '২.৭K পোস্ট',  color: '#dc2626' },
    { tag: '#প্রকৃতি',   count: '২.১K পোস্ট',  color: '#16a34a' },
    { tag: '#খাবার',      count: '১.৮K পোস্ট',  color: '#ea580c' },
  ];

  const PEOPLE = [
    { id: 'rina',    initial: 'R', grad: 'avatar-grad-2', name: 'Rina Akter',    sub: 'ঢাকা · ৩২০ ফলোয়ার',      bio: 'ফটোগ্রাফি ❤️ #ঢাকা' },
    { id: 'karim',   initial: 'K', grad: 'avatar-grad-3', name: 'Karim Hossain', sub: 'চট্টগ্রাম · ১.২K ফলোয়ার', bio: 'ক্রিকেট পাগল 🏏 #বাংলাদেশ' },
    { id: 'sumaiya', initial: 'S', grad: 'avatar-grad-4', name: 'Sumaiya Islam', sub: 'সিলেট · ৮৮০ ফলোয়ার',      bio: 'প্রকৃতি প্রেমী 🌿 #প্রকৃতি' },
    { id: 'nadia',   initial: 'N', grad: 'avatar-grad-5', name: 'Nadia Rahman',  sub: 'রাজশাহী · ৪৫০ ফলোয়ার',   bio: 'রান্না ও ভ্রমণ 🍜✈️ #খাবার' },
    { id: 'arif',    initial: 'A', grad: 'avatar-grad-1', name: 'Arif Hasan',    sub: 'খুলনা · ৬৭০ ফলোয়ার',     bio: 'Tech & Code 💻 #প্রযুক্তি' },
  ];

  const POSTS = [
    { id: 'p1', author: 'Rina Akter',    grad: 'avatar-grad-2', initial: 'R', text: 'আজকে ঢাকার রাস্তায় অসাধারণ একটা সূর্যাস্ত দেখলাম! 🌇 #ঢাকা #ফটোগ্রাফি',             time: '২ ঘন্টা আগে', likes: 47,  tags: ['#ঢাকা','#ফটোগ্রাফি'] },
    { id: 'p2', author: 'Karim Hossain', grad: 'avatar-grad-3', initial: 'K', text: 'বাংলাদেশ ক্রিকেট দলকে অভিনন্দন! 🏆 আজকের ম্যাচটা অসাধারণ ছিল। #ক্রিকেট #বাংলাদেশ',  time: '৫ ঘন্টা আগে', likes: 134, tags: ['#ক্রিকেট','#বাংলাদেশ'] },
    { id: 'p3', author: 'Sumaiya Islam', grad: 'avatar-grad-4', initial: 'S', text: 'সিলেটের চা বাগানে একটা দুর্দান্ত সকাল! প্রকৃতির কাছে থাকলে মন ভালো হয়। #প্রকৃতি',    time: '৮ ঘন্টা আগে', likes: 88,  tags: ['#প্রকৃতি'] },
    { id: 'p4', author: 'Nadia Rahman',  grad: 'avatar-grad-5', initial: 'N', text: 'আজকে বাসায় বিরিয়ানি রান্না করলাম! রেসিপি চাইলে কমেন্ট করুন। 🍛 #খাবার',             time: '১ দিন আগে',  likes: 210, tags: ['#খাবার'] },
    { id: 'p5', author: 'Arif Hasan',    grad: 'avatar-grad-1', initial: 'A', text: 'বাংলাদেশে টেক কমিউনিটি দিন দিন বড় হচ্ছে! গর্বিত। 💻 #বাংলাদেশ #প্রযুক্তি',           time: '১ দিন আগে',  likes: 65,  tags: ['#বাংলাদেশ','#প্রযুক্তি'] },
    { id: 'p6', author: 'Rina Akter',    grad: 'avatar-grad-2', initial: 'R', text: 'প্রেম মানে শুধু ভালোবাসা নয়, প্রেম মানে বোঝাবুঝি। 💕 #প্রেম',                          time: '২ দিন আগে',  likes: 302, tags: ['#প্রেম'] },
    { id: 'p7', author: 'Karim Hossain', grad: 'avatar-grad-3', initial: 'K', text: 'চট্টগ্রামের সমুদ্র সৈকতে সন্ধ্যার ছবি। মন জুড়িয়ে গেল! 🌊 #ফটোগ্রাফি',              time: '৩ দিন আগে',  likes: 156, tags: ['#ফটোগ্রাফি'] },
  ];

  /* ══════════════════════════════
     STYLES
  ══════════════════════════════ */
  function _injectStyles() {
    if (document.getElementById('search-styles')) return;
    const s = document.createElement('style');
    s.id = 'search-styles';
    s.textContent = `
      @keyframes searchFadeIn {
        from { opacity:0; transform:translateY(8px); }
        to   { opacity:1; transform:translateY(0); }
      }
      .search-result-item { animation: searchFadeIn 0.22s ease both; }
      .search-result-item:nth-child(1) { animation-delay: 0.00s; }
      .search-result-item:nth-child(2) { animation-delay: 0.05s; }
      .search-result-item:nth-child(3) { animation-delay: 0.10s; }
      .search-result-item:nth-child(4) { animation-delay: 0.15s; }
      .search-result-item:nth-child(5) { animation-delay: 0.20s; }

      .search-nav-focus {
        outline: 2px solid #1d4ed8 !important;
        outline-offset: 2px;
        border-radius: 12px;
      }

      .search-skeleton {
        background: linear-gradient(90deg,#e2e8f0 25%,#f1f5f9 50%,#e2e8f0 75%);
        background-size: 200% 100%;
        animation: skeletonLoad 1.2s infinite;
        border-radius: 8px;
      }
      @keyframes skeletonLoad {
        0%   { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }

      .recent-tag {
        display:inline-flex; align-items:center; gap:5px;
        background:#f1f5f9; border:1px solid #e2e8f0;
        border-radius:999px; padding:4px 12px;
        font-size:13px; cursor:pointer; transition:all 0.15s;
        color:#0f172a;
      }
      .recent-tag:hover { background:#e2e8f0; border-color:#cbd5e1; }

      .highlight { background:#fef9c3; border-radius:3px; padding:0 1px; }

      /* Follow button states */
      .follow-btn-default {
        background:#eff6ff; color:#1d4ed8;
        border:1px solid #1d4ed8;
        padding:6px 12px; border-radius:8px;
        font-size:12px; font-weight:600;
        transition:all 0.2s; cursor:pointer;
      }
      .follow-btn-default:hover { background:#dbeafe; }

      .follow-btn-active {
        background:#f0fdf4; color:#16a34a;
        border:1px solid #bbf7d0;
        padding:6px 12px; border-radius:8px;
        font-size:12px; font-weight:600;
        transition:all 0.2s; cursor:pointer;
      }
      .follow-btn-active:hover { background:#dcfce7; }
    `;
    document.head.appendChild(s);
  }

  /* ══════════════════════════════
     HELPERS
  ══════════════════════════════ */
  function _highlight(text, q) {
    if (!q || !q.trim()) return text;
    const clean = q.replace(/^#/, '').trim();
    if (!clean) return text;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark class="highlight">$1</mark>');
  }

  function _saveFollowed() {
    localStorage.setItem('bdz_followed', JSON.stringify([..._followedSet]));
  }

  function _saveRecent(q) {
    if (!q.trim() || q.startsWith('#')) return;
    _recentSearches = [q, ..._recentSearches.filter(r => r !== q)].slice(0, 8);
    localStorage.setItem('bdz_recent_searches', JSON.stringify(_recentSearches));
  }

  /* ══════════════════════════════
     FOLLOW BUTTON HTML
  ══════════════════════════════ */
  function _followBtnHTML(personId, stopProp = true) {
    const isFollowed = _followedSet.has(personId);
    const cls = isFollowed ? 'follow-btn-active' : 'follow-btn-default';
    const label = isFollowed ? 'ফলোয়িং ✓' : 'ফলো';
    const stop = stopProp ? 'event.stopPropagation();' : '';
    return `<button class="${cls}" onclick="${stop}Search.follow(this,'${personId}')">${label}</button>`;
  }

  /* ══════════════════════════════
     LOADING STATE
  ══════════════════════════════ */
  function _showLoading() {
    const el = document.getElementById('searchResults');
    if (!el) return;
    el.innerHTML = `
      <div class="space-y-3">
        ${[1,2,3].map(() => `
          <div class="bg-white border border-[#e2e8f0] rounded-xl px-4 py-3 shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center gap-3">
            <div class="search-skeleton w-10 h-10 rounded-full shrink-0"></div>
            <div class="flex-1 space-y-2">
              <div class="search-skeleton h-3.5 w-32"></div>
              <div class="search-skeleton h-2.5 w-24"></div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* ══════════════════════════════
     NO RESULTS STATE
  ══════════════════════════════ */
  function _showNoResults(q) {
    const el = document.getElementById('searchResults');
    if (!el) return;
    el.innerHTML = `
      <div class="search-result-item flex flex-col items-center py-12 text-center">
        <div class="w-16 h-16 rounded-full bg-white border border-[#e2e8f0] flex items-center justify-center shadow-[0_2px_12px_rgba(0,0,0,0.06)] mb-4">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            <line x1="8" y1="11" x2="14" y2="11"/>
          </svg>
        </div>
        <p class="font-semibold text-[15px] text-[#0f172a] font-rajdhani mb-1">"${q}" পাওয়া যায়নি</p>
        <p class="text-[13px] text-[#64748b] max-w-[220px]">ভিন্ন কীওয়ার্ড বা হ্যাশট্যাগ দিয়ে চেষ্টা করুন</p>
        <div class="flex flex-wrap gap-2 justify-center mt-4">
          ${TRENDING_TAGS.slice(0, 3).map(t => `
            <button onclick="Search.setQuery('${t.tag}')" class="recent-tag" style="color:${t.color};">${t.tag}</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  /* ══════════════════════════════
     RECENT SEARCHES
  ══════════════════════════════ */
  function _renderRecent() {
    if (!_recentSearches.length) return '';
    return `
      <div id="recentSearchBox" class="mb-4">
        <div class="flex items-center justify-between mb-2">
          <p class="text-[11px] text-[#64748b] font-semibold uppercase tracking-wider">সাম্প্রতিক সার্চ</p>
          <button onclick="Search.clearRecent()" class="text-[11px] text-[#1d4ed8] hover:underline font-medium">সব মুছুন</button>
        </div>
        <div class="flex flex-wrap gap-2">
          ${_recentSearches.map(r => `
            <span class="recent-tag" onclick="Search.setQuery('${r.replace(/'/g,"\\'")}')">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="1 4 1 10 7 10"/>
                <path d="M3.51 15a9 9 0 1 0 .49-5"/>
              </svg>
              ${r}
              <span
                onclick="event.stopPropagation();Search.removeRecent('${r.replace(/'/g,"\\'")}');"
                style="margin-left:2px;color:#94a3b8;font-size:11px;line-height:1;cursor:pointer;"
                onmouseover="this.style.color='#ef4444'"
                onmouseout="this.style.color='#94a3b8'">✕</span>
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  /* ══════════════════════════════
     RENDER TRENDING (default view)
  ══════════════════════════════ */
  function _renderTrending() {
    const tagsEl     = document.getElementById('trendingTags');
    const peopleEl   = document.getElementById('suggestedPeople');
    const trendingEl = document.getElementById('searchTrending');
    if (!tagsEl || !peopleEl || !trendingEl) return;

    // Remove old recent box before re-inserting (avoid duplicates)
    document.getElementById('recentSearchBox')?.remove();

    // Insert recent searches above trending section
    if (_recentSearches.length) {
      trendingEl.insertAdjacentHTML('beforebegin', _renderRecent());
    }

    // Trending hashtags
    tagsEl.innerHTML = TRENDING_TAGS.map((t, i) => `
      <div class="search-result-item bg-white border border-[#e2e8f0] rounded-xl px-4 py-3
                  shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center justify-between
                  cursor-pointer hover:border-[#1d4ed8] transition-colors"
           style="animation-delay:${i * 0.04}s"
           onclick="Search.setQuery('${t.tag}')">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
               style="background:${t.color}18;">
            <span style="color:${t.color};font-size:16px;font-weight:700;">#</span>
          </div>
          <div>
            <p class="font-semibold text-[14px] font-rajdhani" style="color:${t.color}">${t.tag}</p>
            <p class="text-[12px] text-[#64748b]">${t.count}</p>
          </div>
        </div>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </div>
    `).join('');

    // Suggested people
    peopleEl.innerHTML = PEOPLE.map((p, i) => `
      <div class="search-result-item bg-white border border-[#e2e8f0] rounded-xl px-4 py-3
                  shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center gap-3
                  hover:shadow-md transition-all cursor-pointer"
           style="animation-delay:${i * 0.05}s"
           onclick="Search.openProfile('${p.id}')">
        <div class="${p.grad} w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-[16px] shrink-0">${p.initial}</div>
        <div class="flex-1 min-w-0">
          <p class="font-semibold text-[14px] text-[#0f172a] font-rajdhani">${p.name}</p>
          <p class="text-[12px] text-[#64748b] truncate">${p.sub}</p>
        </div>
        ${_followBtnHTML(p.id)}
      </div>
    `).join('');
  }

  /* ══════════════════════════════
     SEARCH — PEOPLE RESULTS
  ══════════════════════════════ */
  function _buildPeopleResults(q) {
    if (_filter !== 'all' && _filter !== 'people') return '';
    const lq = q.toLowerCase().replace(/^#/, '');
    const matches = PEOPLE.filter(p =>
      p.name.toLowerCase().includes(lq) ||
      p.sub.toLowerCase().includes(lq) ||
      p.bio.toLowerCase().includes(lq)
    );
    if (!matches.length) return '';

    return `
      <p class="text-[11px] text-[#64748b] font-semibold uppercase tracking-wider mb-2 mt-1 px-1">মানুষ</p>
      ${matches.map((p, i) => `
        <div class="search-result-item bg-white border border-[#e2e8f0] rounded-xl px-4 py-3
                    shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center gap-3
                    cursor-pointer hover:shadow-md transition-all"
             style="animation-delay:${i * 0.05}s"
             onclick="Search.openProfile('${p.id}')">
          <div class="${p.grad} w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0">${p.initial}</div>
          <div class="flex-1 min-w-0">
            <p class="font-semibold text-[14px] text-[#0f172a] font-rajdhani">${_highlight(p.name, q)}</p>
            <p class="text-[12px] text-[#64748b] truncate">${p.sub}</p>
          </div>
          ${_followBtnHTML(p.id)}
        </div>
      `).join('')}
    `;
  }

  /* ══════════════════════════════
     SEARCH — HASHTAG RESULTS
  ══════════════════════════════ */
  function _buildTagResults(q) {
    if (_filter !== 'all' && _filter !== 'tags') return '';
    const lq = q.toLowerCase().replace(/^#/, '');
    if (!lq) return '';
    const matches = TRENDING_TAGS.filter(t =>
      t.tag.toLowerCase().replace(/^#/, '').includes(lq)
    );
    if (!matches.length) return '';

    // Highlight the part without # sign
    const hlQuery = lq;

    return `
      <p class="text-[11px] text-[#64748b] font-semibold uppercase tracking-wider mb-2 mt-3 px-1">হ্যাশট্যাগ</p>
      ${matches.map((t, i) => `
        <div class="search-result-item bg-white border border-[#e2e8f0] rounded-xl px-4 py-3
                    shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center justify-between
                    cursor-pointer hover:border-[#1d4ed8] transition-colors"
             style="animation-delay:${i * 0.05}s"
             onclick="Search.setQuery('${t.tag}')">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                 style="background:${t.color}18;">
              <span style="color:${t.color};font-size:16px;font-weight:700;">#</span>
            </div>
            <div>
              <p class="font-semibold text-[14px] font-rajdhani" style="color:${t.color}">
                ${_highlight(t.tag, hlQuery)}
              </p>
              <p class="text-[12px] text-[#64748b]">${t.count}</p>
            </div>
          </div>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </div>
      `).join('')}
    `;
  }

  /* ══════════════════════════════
     SEARCH — POST RESULTS
  ══════════════════════════════ */
  function _buildPostResults(q) {
    if (_filter !== 'all' && _filter !== 'posts') return '';
    const lq = q.toLowerCase();
    const isTag = q.startsWith('#');
    const tagClean = q.replace(/^#/, '').toLowerCase();

    const matches = POSTS.filter(p => {
      if (isTag) return p.tags.some(t => t.toLowerCase().replace(/^#/, '').includes(tagClean));
      return (
        p.text.toLowerCase().includes(lq) ||
        p.author.toLowerCase().includes(lq) ||
        p.tags.some(t => t.toLowerCase().includes(lq))
      );
    });
    if (!matches.length) return '';

    return `
      <p class="text-[11px] text-[#64748b] font-semibold uppercase tracking-wider mb-2 mt-3 px-1">পোস্ট</p>
      ${matches.map((p, i) => `
        <div class="search-result-item bg-white border border-[#e2e8f0] rounded-xl p-4
                    shadow-[0_2px_12px_rgba(0,0,0,0.06)] hover:shadow-md transition-all cursor-pointer"
             style="animation-delay:${(i + 2) * 0.05}s">
          <div class="flex items-center gap-2.5 mb-2.5">
            <div class="${p.grad} w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-[13px] shrink-0">${p.initial}</div>
            <div class="flex-1 min-w-0">
              <p class="font-semibold text-[13px] text-[#0f172a] font-rajdhani leading-tight">${p.author}</p>
              <p class="text-[11px] text-[#64748b]">${p.time}</p>
            </div>
          </div>
          <p class="text-[13px] text-[#0f172a] leading-relaxed">${_highlight(p.text, isTag ? '' : q)}</p>
          <div class="flex items-center gap-3 mt-2.5 pt-2.5 border-t border-[#e2e8f0]">
            <span class="text-[12px] text-[#64748b] flex items-center gap-1">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              ${p.likes}
            </span>
            <div class="flex gap-1.5 flex-wrap">
              ${p.tags.map(t => `
                <span onclick="event.stopPropagation();Search.setQuery('${t}')"
                  class="text-[11px] text-[#1d4ed8] hover:underline cursor-pointer">${t}</span>
              `).join('')}
            </div>
          </div>
        </div>
      `).join('')}
    `;
  }

  /* ══════════════════════════════
     MAIN SEARCH RUNNER
  ══════════════════════════════ */
  function _runSearch(q) {
    const resultsEl  = document.getElementById('searchResults');
    const trendingEl = document.getElementById('searchTrending');
    if (!resultsEl || !trendingEl) return;

    // Empty query → restore trending + recent
    if (!q.trim()) {
      resultsEl.innerHTML = '';
      trendingEl.style.display = '';
      // Remove stale recent box and re-render fresh
      document.getElementById('recentSearchBox')?.remove();
      if (_recentSearches.length) {
        trendingEl.insertAdjacentHTML('beforebegin', _renderRecent());
      }
      _selectedIndex  = -1;
      _currentResults = [];
      return;
    }

    // Hide trending + recent while searching
    trendingEl.style.display = 'none';
    document.getElementById('recentSearchBox')?.remove();

    // Show loading skeleton
    _showLoading();

    // Slight delay so skeleton is visible
    setTimeout(() => {
      const peopleHTML = _buildPeopleResults(q);
      const tagHTML    = _buildTagResults(q);
      const postHTML   = _buildPostResults(q);
      const combined   = peopleHTML + tagHTML + postHTML;

      if (!combined.trim()) {
        _showNoResults(q);
      } else {
        resultsEl.innerHTML = `<div class="space-y-2">${combined}</div>`;
      }

      _currentResults = [...resultsEl.querySelectorAll('.search-result-item')];
      _selectedIndex  = -1;
    }, 250);
  }

  /* ══════════════════════════════
     KEYBOARD NAVIGATION
  ══════════════════════════════ */
  function _handleKeyNav(e) {
    if (!_currentResults.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      _currentResults[_selectedIndex]?.classList.remove('search-nav-focus');
      _selectedIndex = Math.min(_selectedIndex + 1, _currentResults.length - 1);
      const el = _currentResults[_selectedIndex];
      el?.classList.add('search-nav-focus');
      el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      _currentResults[_selectedIndex]?.classList.remove('search-nav-focus');
      _selectedIndex = Math.max(_selectedIndex - 1, 0);
      const el = _currentResults[_selectedIndex];
      el?.classList.add('search-nav-focus');
      el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    } else if (e.key === 'Enter' && _selectedIndex >= 0) {
      e.preventDefault();
      _currentResults[_selectedIndex]?.click();

    } else if (e.key === 'Escape') {
      Search.clear();
    }
  }

  /* ══════════════════════════════
     PUBLIC API
  ══════════════════════════════ */
  return {

    onEnter() {
      _injectStyles();
      if (!_initialized) {
        _renderTrending();
        _initialized = true;

        // Attach keyboard nav — only once
        const input = document.getElementById('searchInput');
        if (input) {
          input.addEventListener('keydown', _handleKeyNav);
        }
      } else {
        // Re-render trending to reflect updated follow states & recent searches
        _renderTrending();
      }
    },

    onInput(value) {
      _query = value;
      const clearBtn = document.getElementById('searchClearBtn');
      if (clearBtn) clearBtn.classList.toggle('hidden', !value);

      // Debounce — wait 350ms after last keystroke
      clearTimeout(_debounceTimer);
      _debounceTimer = setTimeout(() => {
        if (value.trim()) _saveRecent(value.trim());
        _runSearch(value);
      }, 350);
    },

    clear() {
      _query = '';
      clearTimeout(_debounceTimer);
      const input = document.getElementById('searchInput');
      if (input) { input.value = ''; input.focus(); }
      const clearBtn = document.getElementById('searchClearBtn');
      if (clearBtn) clearBtn.classList.add('hidden');
      _currentResults = [];
      _selectedIndex  = -1;
      _runSearch('');
    },

    setFilter(filter, btn) {
      _filter = filter;
      // Reset all filter tag active states
      document.querySelectorAll('.search-tag').forEach(b => {
        b.classList.remove('active');
        b.style.background = '';
        b.style.color = '';
        b.style.borderColor = '';
      });
      if (btn) btn.classList.add('active');
      clearTimeout(_debounceTimer);
      _runSearch(_query);
    },

    setQuery(q) {
      _query = q;
      const input = document.getElementById('searchInput');
      if (input) { input.value = q; input.focus(); }
      const clearBtn = document.getElementById('searchClearBtn');
      if (clearBtn) clearBtn.classList.remove('hidden');

      // Auto-switch filter to 'tags' when entering a hashtag
      if (q.startsWith('#')) {
        const tagBtn = document.querySelector('.search-tag[onclick*="\'tags\'"]');
        if (tagBtn) this.setFilter('tags', tagBtn);
      }

      _saveRecent(q);
      clearTimeout(_debounceTimer);
      _runSearch(q);
    },

    /* ── Open profile ── */
    openProfile(personId) {
      if (typeof navTo === 'function') navTo('profile', null);
      requestAnimationFrame(() => {
        if (typeof Profile !== 'undefined' && typeof Profile.viewUser === 'function') {
          Profile.viewUser(personId);
        }
      });
    },

    /* ── Called by Profile.js to check follow state ── */
    _isFollowed(userId) {
      return _followedSet.has(userId);
    },

    /* ── Recent search management ── */
    clearRecent() {
      _recentSearches = [];
      localStorage.removeItem('bdz_recent_searches');
      document.getElementById('recentSearchBox')?.remove();
    },

    removeRecent(q) {
      _recentSearches = _recentSearches.filter(r => r !== q);
      localStorage.setItem('bdz_recent_searches', JSON.stringify(_recentSearches));
      document.getElementById('recentSearchBox')?.remove();
      if (_recentSearches.length) {
        const trendingEl = document.getElementById('searchTrending');
        if (trendingEl) trendingEl.insertAdjacentHTML('beforebegin', _renderRecent());
      }
    },

    /* ── Firebase: static PEOPLE replace ── */
    _setPeople(arr) {
      PEOPLE.length = 0;
      arr.forEach(p => PEOPLE.push(p));
    },

    /* ── Firebase: static POSTS replace ── */
    _setPosts(arr) {
      POSTS.length = 0;
      arr.forEach(p => POSTS.push(p));
    },

    /* ── Firebase: follow state seed ── */
    _setFollowed(ids) {
      ids.forEach(id => _followedSet.add(id));
      _saveFollowed();
    },

    /* ── Follow / Unfollow (Firestore sync included) ── */
    follow(btn, personId) {
      const wasFollowed = _followedSet.has(personId);
      if (wasFollowed) {
        _followedSet.delete(personId);
        btn.textContent = 'ফলো';
        btn.className   = 'follow-btn-default';
      } else {
        _followedSet.add(personId);
        btn.textContent = 'ফলোয়িং ✓';
        btn.className   = 'follow-btn-active';
      }
      _saveFollowed();
      // Firebase module থেকে _onFollowChange set হয়
      if (typeof Search._onFollowChange === 'function') {
        Search._onFollowChange(personId, !wasFollowed);
      }
    },
  };

})();

window.Search = Search;

/* ════════════════════════════════════════════════════
   FIREBASE MODULE — Feed.html এর মতো same pattern
   Firestore থেকে real users ও posts load করে
   Search.js এর PEOPLE ও POSTS array replace করে
════════════════════════════════════════════════════ */
(async () => {
  // ── Dynamic import (Feed.html এর মতো) ──────────────
  const { db, auth }   = await import('./firebaseconfig.js');
  const { collection, getDocs, query, orderBy, limit, doc,
          setDoc, deleteDoc, serverTimestamp }
    = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
  const { onAuthStateChanged }
    = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');

  /* ─── Avatar gradient pool ──────────────────────── */
  const GRADS = ['avatar-grad-1','avatar-grad-2','avatar-grad-3','avatar-grad-4','avatar-grad-5'];
  function _gradFor(uid) {
    let h = 0;
    for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
    return GRADS[h % GRADS.length];
  }

  /* ─── Relative time (বাংলা) ─────────────────────── */
  function _relTime(ts) {
    if (!ts) return '';
    const diff = Math.floor((Date.now() - ts.toMillis()) / 1000);
    if (diff < 60)   return 'এইমাত্র';
    if (diff < 3600) return `${Math.floor(diff/60)} মিনিট আগে`;
    if (diff < 86400) return `${Math.floor(diff/3600)} ঘন্টা আগে`;
    return `${Math.floor(diff/86400)} দিন আগে`;
  }

  /* ─── Extract hashtags from post text ───────────── */
  function _extractTags(text) {
    return [...new Set((text.match(/#[\u0980-\u09FF\w]+/g) || []))];
  }

  /* ─── Wait for auth ready ────────────────────────── */
  function _waitForUser() {
    return new Promise(resolve => {
      if (window._currentUser) { resolve(window._currentUser); return; }
      window.addEventListener('firebaseReady', e => resolve(e.detail.user), { once: true });
    });
  }

  /* ─── Load users from Firestore ─────────────────── */
  async function _loadFirebaseUsers(currentUid) {
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(20)));
      const users = [];
      snap.forEach(d => {
        const data = d.data();
        if (d.id === currentUid) return; // নিজেকে বাদ দাও
        const name = data.displayName || data.name || data.email || 'ব্যবহারকারী';
        users.push({
          id:      d.id,
          initial: name.charAt(0).toUpperCase(),
          grad:    _gradFor(d.id),
          name:    name,
          sub:     data.location
                     ? `${data.location} · ${data.followersCount || 0} ফলোয়ার`
                     : `${data.followersCount || 0} ফলোয়ার`,
          bio:     data.bio || '',
        });
      });
      if (users.length > 0) {
        // Static PEOPLE array replace করো
        Search._setPeople(users);
      }
    } catch (e) {
      console.warn('[Search] users load failed, using static data:', e.message);
    }
  }

  /* ─── Load posts from Firestore ─────────────────── */
  async function _loadFirebasePosts() {
    try {
      const snap = await getDocs(
        query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30))
      );
      const posts = [];
      snap.forEach(d => {
        const data = d.data();
        const text = data.content || data.text || '';
        posts.push({
          id:      d.id,
          author:  data.authorName || data.displayName || 'ব্যবহারকারী',
          grad:    _gradFor(data.authorId || d.id),
          initial: (data.authorName || 'U').charAt(0).toUpperCase(),
          text:    text,
          time:    _relTime(data.createdAt),
          likes:   data.likesCount || data.likes || 0,
          tags:    _extractTags(text),
        });
      });
      if (posts.length > 0) {
        Search._setPosts(posts);
      }
    } catch (e) {
      console.warn('[Search] posts load failed, using static data:', e.message);
    }
  }

  /* ─── Follow / Unfollow Firestore sync ──────────── */
  async function _syncFollow(currentUid, targetUid, isFollowing) {
    try {
      const ref = doc(db, 'users', currentUid, 'following', targetUid);
      if (isFollowing) {
        await setDoc(ref, { followedAt: serverTimestamp() });
      } else {
        await deleteDoc(ref);
      }
    } catch (e) {
      console.warn('[Search] follow sync failed:', e.message);
    }
  }

  /* ─── Load follow state from Firestore ──────────── */
  async function _loadFollowState(currentUid) {
    try {
      const snap = await getDocs(collection(db, 'users', currentUid, 'following'));
      const ids = [];
      snap.forEach(d => ids.push(d.id));
      if (ids.length > 0) Search._setFollowed(ids);
    } catch (e) {
      console.warn('[Search] follow state load failed:', e.message);
    }
  }

  /* ─── Expose Firestore follow sync to Search ─────── */
  Search._onFollowChange = (uid, isFollowing) => {
    if (window._currentUser) {
      _syncFollow(window._currentUser.uid, uid, isFollowing);
    }
  };

  /* ─── Init on auth ready ─────────────────────────── */
  onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    window._currentUser = user;

    // Parallel load
    await Promise.all([
      _loadFirebaseUsers(user.uid),
      _loadFirebasePosts(),
      _loadFollowState(user.uid),
    ]);

    // Search section খোলা থাকলে re-render করো
    const searchSection = document.getElementById('section-search');
    if (searchSection && searchSection.classList.contains('active')) {
      Search.onEnter();
    }
  });

})();
