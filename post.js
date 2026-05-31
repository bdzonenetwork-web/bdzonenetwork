/* ════════════════════════════════════════
   POST.JS — Post rendering, like, comment
════════════════════════════════════════ */

/* ── Like SVG helper ── */
function likeSVG(filled) {
  if (filled)
    return `<svg width="17" height="17" viewBox="0 0 24 24" fill="#ef4444" stroke="#ef4444" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
}

/* ── Bookmark SVG helper ── */
function bookmarkSVG(saved) {
  if (saved)
    return `<svg width="17" height="17" viewBox="0 0 24 24" fill="#6366f1" stroke="#6366f1" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
}

/* ── In-memory comment store ── */
const postComments = {};

/* ── In-memory post content store (for edit) ── */
const postContentStore = {};

/* ════════════════════════════════════════
   COMMENT HTML — with Delete & Reply
════════════════════════════════════════ */
function buildCommentHTML(comment, postId) {
  const gradients = ['avatar-grad-1', 'avatar-grad-2', 'avatar-grad-3', 'avatar-grad-4', 'avatar-grad-5'];
  const grad = gradients[comment.authorInitial.charCodeAt(0) % gradients.length];

  // Build reply list HTML if any
  const repliesHTML = (comment.replies && comment.replies.length > 0)
    ? `<div class="comment-replies ml-9 flex flex-col gap-2 mt-2" id="replies-${comment.id}">
        ${comment.replies.map(r => buildReplyHTML(r)).join('')}
       </div>`
    : `<div class="comment-replies ml-9 flex flex-col gap-2 mt-2" id="replies-${comment.id}"></div>`;

  return `
    <div class="comment-item flex flex-col animate-comment-in" data-comment-id="${comment.id}">
      <div class="flex items-start gap-2.5">
        <div class="${grad} w-7 h-7 rounded-full flex items-center justify-center text-white font-bold text-[11px] shrink-0">${comment.authorInitial}</div>
        <div class="flex-1">
          <div class="bg-brand-bg rounded-2xl px-3 py-2 inline-block max-w-full">
            <p class="font-semibold text-[12px] text-brand-text leading-tight">${comment.author}</p>
            <p class="text-[13px] text-brand-text leading-snug mt-0.5" id="commentText-${comment.id}">${escapeHTML(comment.text)}</p>
          </div>
          <div class="flex items-center gap-3 mt-1 ml-1">
            <p class="text-[10px] text-brand-light">${comment.time}</p>
            <button onclick="startReply(${postId}, ${comment.id})" class="text-[11px] text-brand-light hover:text-accent font-medium transition-colors">উত্তর দিন</button>
            <button onclick="deleteComment(${postId}, ${comment.id})" class="text-[11px] text-brand-light hover:text-red-500 font-medium transition-colors">মুছুন</button>
          </div>
        </div>
      </div>

      <!-- Reply list -->
      ${repliesHTML}

      <!-- Reply input box (hidden by default) -->
      <div class="reply-input-box hidden ml-9 mt-2" id="replyBox-${comment.id}">
        <div class="flex items-center gap-2">
          <div class="flex-1 flex items-center bg-brand-bg border border-brand-border rounded-full px-3 py-1.5 gap-2 focus-within:border-accent focus-within:bg-white transition-all">
            <input
              type="text"
              id="replyInput-${comment.id}"
              placeholder="উত্তর লিখুন…"
              maxlength="300"
              onkeydown="handleReplyKey(event, ${postId}, ${comment.id})"
              class="flex-1 bg-transparent border-none text-[12px] text-brand-text placeholder:text-brand-light font-hind focus:outline-none">
            <button onclick="submitReply(${postId}, ${comment.id})" class="text-accent hover:text-accent-hover transition-colors">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
            </button>
          </div>
          <button onclick="cancelReply(${comment.id})" class="text-[11px] text-brand-light hover:text-red-400 transition-colors">বাতিল</button>
        </div>
      </div>
    </div>`;
}

/* ── Build single reply HTML ── */
function buildReplyHTML(reply) {
  const gradients = ['avatar-grad-1', 'avatar-grad-2', 'avatar-grad-3', 'avatar-grad-4', 'avatar-grad-5'];
  const grad = gradients[reply.authorInitial.charCodeAt(0) % gradients.length];
  return `
    <div class="flex items-start gap-2 animate-comment-in" data-reply-id="${reply.id}">
      <div class="${grad} w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-[10px] shrink-0">${reply.authorInitial}</div>
      <div class="flex-1">
        <div class="bg-brand-bg rounded-2xl px-3 py-1.5 inline-block max-w-full">
          <p class="font-semibold text-[11px] text-brand-text leading-tight">${reply.author}</p>
          <p class="text-[12px] text-brand-text leading-snug mt-0.5">${escapeHTML(reply.text)}</p>
        </div>
        <p class="text-[10px] text-brand-light mt-0.5 ml-1">${reply.time}</p>
      </div>
    </div>`;
}

/* ── HTML escape helper ── */
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ── Time helper ── */
function timeAgo(date) {
  const diff = Math.floor((Date.now() - date) / 1000);
  if (diff < 60) return 'এইমাত্র';
  if (diff < 3600) return `${Math.floor(diff / 60)} মিনিট আগে`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ঘন্টা আগে`;
  return `${Math.floor(diff / 86400)} দিন আগে`;
}

/* ════════════════════════════════════════
   BUILD POST HTML
════════════════════════════════════════ */
function buildPostHTML(post) {
  const gradients = ['avatar-grad-1', 'avatar-grad-2', 'avatar-grad-3', 'avatar-grad-4', 'avatar-grad-5'];
  const grad = post.avatarClass || gradients[Math.floor(Math.random() * gradients.length)];

  // Save content in store for edit access
  postContentStore[post.id] = post.content || '';

  // Determine if this is the current user's own post
  const user   = window._currentUser;
  const myName = user ? (user.displayName || user.email || '') : '';
  const isOwn  = post.isOwn || (myName && myName === post.author);

  // Truncate long content
  const MAX_CHARS = 180;
  let contentHTML = '';
  if (post.content) {
    if (post.content.length > MAX_CHARS) {
      const short = escapeHTML(post.content.slice(0, MAX_CHARS));
      const full  = escapeHTML(post.content);
      contentHTML = `
        <p class="px-4 pb-3 text-[14px] text-brand-text leading-relaxed post-content-text" id="postContent-${post.id}">
          <span class="content-short">${short}<span class="text-brand-light">…</span></span>
          <span class="content-full hidden">${full}</span>
          <button onclick="toggleReadMore(${post.id})" class="text-accent text-[13px] font-medium ml-1 hover:underline read-more-btn">আরো পড়ুন</button>
        </p>`;
    } else {
      contentHTML = `<p class="px-4 pb-3 text-[14px] text-brand-text leading-relaxed" id="postContent-${post.id}">${escapeHTML(post.content)}</p>`;
    }
  }

  // Follow button — hidden on own posts
  const followBtnHTML = isOwn ? '' : `
    <button
      id="followBtn-${post.id}"
      onclick="toggleFollow(this, '${post.author}')"
      class="follow-btn text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-accent text-accent hover:bg-accent hover:text-white transition-all duration-150">
      + ফলো
    </button>`;

  // 3-dot menu — edit/delete only for own posts
  const menuActionsHTML = isOwn
    ? `<button onclick="handlePostMenuAction('edit', ${post.id})" class="w-full text-left px-4 py-2.5 text-[13px] text-brand-text hover:bg-brand-bg flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 1 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          এডিট করুন
        </button>
        <button onclick="handlePostMenuAction('delete', ${post.id})" class="w-full text-left px-4 py-2.5 text-[13px] text-red-500 hover:bg-red-50 flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          ডিলিট করুন
        </button>`
    : `<button onclick="handlePostMenuAction('report', ${post.id})" class="w-full text-left px-4 py-2.5 text-[13px] text-red-500 hover:bg-red-50 flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
          রিপোর্ট করুন
        </button>`;

  return `
  <div class="post-item post-card bg-white border border-brand-border rounded-xl shadow-post mb-4 overflow-hidden" data-post-id="${post.id}" data-own="${isOwn}">
    <!-- Header -->
    <div class="px-4 pt-4 pb-3 flex items-start justify-between">
      <div class="flex items-center gap-3">
        <span onclick="navigateToProfile('${post.author}')" class="block shrink-0 cursor-pointer">
          <div class="${grad} w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-[15px] hover:opacity-85 transition-opacity">${post.initial}</div>
        </span>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span onclick="navigateToProfile('${post.author}')" class="font-semibold text-[14px] text-brand-text leading-tight hover:underline cursor-pointer">${post.author}</span>
            ${followBtnHTML}
          </div>
          <p class="text-[11px] text-brand-light" id="postTime-${post.id}">${post.time}</p>
        </div>
      </div>
      <!-- 3-dot menu -->
      <div class="relative">
        <button onclick="togglePostMenu(${post.id})" class="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-brand-bg text-brand-light transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
        </button>
        <div id="postMenu-${post.id}" class="post-menu hidden absolute right-0 top-8 bg-white border border-brand-border rounded-xl shadow-lg z-10 min-w-[140px] py-1 overflow-hidden">
          <button onclick="handlePostMenuAction('save', ${post.id})" class="w-full text-left px-4 py-2.5 text-[13px] text-brand-text hover:bg-brand-bg flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            সেভ করুন
          </button>
          ${menuActionsHTML}
        </div>
      </div>
    </div>

    <!-- Content -->
    ${contentHTML}

    <!-- Image (with lightbox) -->
    ${post.image ? `<img src="${post.image}" alt="post" class="w-full max-h-80 object-cover border-y border-brand-border cursor-pointer hover:opacity-95 transition-opacity" onclick="openLightbox('${post.image}')">` : ''}

    <!-- Stats row -->
    <div class="px-4 py-2 flex items-center justify-between text-[12px] text-brand-light border-b border-brand-border">
      <span>❤️ <span id="likeCount-${post.id}">${post.likes}</span> জন</span>
      <button onclick="toggleComment(${post.id})" class="hover:underline"><span id="commentCount-${post.id}">${post.comments}</span> মন্তব্য</button>
    </div>

    <!-- Action Buttons -->
    <div class="px-2 py-1 flex items-center divide-x divide-brand-border">
      <button
        id="likeBtn-${post.id}"
        onclick="toggleLike(this, ${post.id})"
        class="like-btn flex-1 flex items-center justify-center gap-2 py-2 text-[13px] font-medium text-brand-muted hover:text-red-500 hover:bg-red-50 rounded-lg transition-all duration-150 border-none bg-transparent cursor-pointer ${post.liked ? 'liked' : ''}">
        ${likeSVG(post.liked)}
        লাইক
      </button>
      <button
        onclick="toggleComment(${post.id})"
        class="flex-1 flex items-center justify-center gap-2 py-2 text-[13px] font-medium text-brand-muted hover:text-accent hover:bg-accent-light rounded-lg transition-all duration-150 border-none bg-transparent cursor-pointer">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        মন্তব্য
      </button>
      <button
        onclick="openShareModal(${post.id})"
        class="flex-1 flex items-center justify-center gap-2 py-2 text-[13px] font-medium text-brand-muted hover:text-green-600 hover:bg-green-50 rounded-lg transition-all duration-150 border-none bg-transparent cursor-pointer">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
        শেয়ার
      </button>
      <button
        id="saveBtn-${post.id}"
        onclick="toggleSave(this, ${post.id})"
        class="save-btn flex-1 flex items-center justify-center gap-2 py-2 text-[13px] font-medium text-brand-muted hover:text-indigo-500 hover:bg-indigo-50 rounded-lg transition-all duration-150 border-none bg-transparent cursor-pointer">
        ${bookmarkSVG(false)}
        সেভ
      </button>
    </div>

    <!-- Comment Box -->
    <div id="commentBox-${post.id}" class="comment-box border-t border-brand-border px-4 py-3">
      <!-- Comment list -->
      <div id="commentList-${post.id}" class="comment-list flex flex-col gap-3 mb-3"></div>

      <!-- Comment input -->
      <div class="flex items-center gap-2.5">
        <div class="avatar-grad-1 w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-[12px] shrink-0" id="commentAvatar-${post.id}">?</div>
        <div class="flex-1 flex items-center bg-brand-bg border border-brand-border rounded-full px-3.5 py-2 gap-2 focus-within:border-accent focus-within:bg-white transition-all">
          <input
            type="text"
            id="commentInput-${post.id}"
            placeholder="মন্তব্য করুন…"
            maxlength="300"
            onkeydown="handleCommentKey(event, ${post.id})"
            class="flex-1 bg-transparent border-none text-[13px] text-brand-text placeholder:text-brand-light font-hind focus:outline-none">
          <button onclick="submitComment(${post.id})" id="commentSendBtn-${post.id}" class="text-accent hover:text-accent-hover transition-colors">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

/* ── Prepend a newly created post to top of feed ── */
function prependPost(post) {
  const container = document.getElementById('posts');
  if (!container) return;
  const div = document.createElement('div');
  div.innerHTML = buildPostHTML(post);
  const postEl = div.firstElementChild;
  postEl.style.animation = 'slideUp 0.3s ease';
  container.prepend(postEl);

  // Update comment avatar with current user's initial
  const user    = window._currentUser;
  const initial = user ? (user.displayName || user.email || '?').charAt(0).toUpperCase() : '?';
  const el = document.getElementById('commentAvatar-' + post.id);
  if (el) el.textContent = initial;
}

/* ── Like toggle ── */
function toggleLike(btn, postId) {
  btn.classList.toggle('liked');
  const countEl = document.getElementById('likeCount-' + postId);
  let count = parseInt(countEl.textContent);
  if (btn.classList.contains('liked')) {
    countEl.textContent = count + 1;
    btn.innerHTML = likeSVG(true) + ' লাইক';
    btn.style.transform = 'scale(1.15)';
    setTimeout(() => btn.style.transform = '', 200);
  } else {
    countEl.textContent = count - 1;
    btn.innerHTML = likeSVG(false) + ' লাইক';
  }
}

/* ── Save / Bookmark toggle ── */
function toggleSave(btn, postId) {
  btn.classList.toggle('saved');
  const isSaved = btn.classList.contains('saved');
  btn.innerHTML = bookmarkSVG(isSaved) + ' সেভ';
  btn.style.transform = 'scale(1.15)';
  setTimeout(() => btn.style.transform = '', 200);
  showToast(isSaved ? '✅ পোস্ট সেভ করা হয়েছে' : '🗑️ সেভ থেকে সরানো হয়েছে');
}

/* ── Toggle comment box ── */
function toggleComment(postId) {
  const box = document.getElementById('commentBox-' + postId);
  box.classList.toggle('open');
  if (box.classList.contains('open')) {
    box.querySelector('input').focus();
  }
}

/* ── Submit comment ── */
function submitComment(postId) {
  const input = document.getElementById('commentInput-' + postId);
  const text = input.value.trim();
  if (!text) return;

  const user = window._currentUser;
  const author = user ? (user.displayName || 'আপনি') : 'আপনি';
  const initial = author.charAt(0).toUpperCase();

  const comment = {
    id: Date.now(),
    author,
    authorInitial: initial,
    text,
    time: 'এইমাত্র',
    replies: [],
  };

  if (!postComments[postId]) postComments[postId] = [];
  postComments[postId].push(comment);

  const list = document.getElementById('commentList-' + postId);
  const div = document.createElement('div');
  div.innerHTML = buildCommentHTML(comment, postId);
  list.appendChild(div.firstElementChild);

  const countEl = document.getElementById('commentCount-' + postId);
  if (countEl) countEl.textContent = parseInt(countEl.textContent) + 1;

  input.value = '';
  list.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ── Enter key to submit comment ── */
function handleCommentKey(event, postId) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submitComment(postId);
  }
}

/* ════════════════════════════════════════
   DELETE COMMENT
════════════════════════════════════════ */
function deleteComment(postId, commentId) {
  // Only allow deleting own comments
  const user   = window._currentUser;
  const myName = user ? (user.displayName || user.email || '') : '';
  const comment = postComments[postId]?.find(c => c.id === commentId);
  if (comment && myName && comment.author !== myName) {
    showToast('⚠️ শুধু নিজের মন্তব্য মুছতে পারবেন');
    return;
  }

  // Remove from store
  if (postComments[postId]) {
    postComments[postId] = postComments[postId].filter(c => c.id !== commentId);
  }

  // Animate out & remove from DOM
  const commentEl = document.querySelector(`[data-comment-id="${commentId}"]`);
  if (commentEl) {
    commentEl.style.opacity = '0';
    commentEl.style.transform = 'translateX(-10px)';
    commentEl.style.transition = 'all 0.2s ease';
    setTimeout(() => commentEl.remove(), 200);
  }

  // Update count
  const countEl = document.getElementById('commentCount-' + postId);
  if (countEl) {
    const current = parseInt(countEl.textContent);
    if (current > 0) countEl.textContent = current - 1;
  }

  showToast('🗑️ মন্তব্য মুছে ফেলা হয়েছে');
}

/* ════════════════════════════════════════
   REPLY TO COMMENT
════════════════════════════════════════ */
function startReply(postId, commentId) {
  // Hide all other reply boxes first
  document.querySelectorAll('.reply-input-box').forEach(box => {
    if (box.id !== 'replyBox-' + commentId) box.classList.add('hidden');
  });

  const replyBox = document.getElementById('replyBox-' + commentId);
  if (!replyBox) return;
  replyBox.classList.toggle('hidden');

  if (!replyBox.classList.contains('hidden')) {
    replyBox.querySelector('input')?.focus();
  }
}

function cancelReply(commentId) {
  const replyBox = document.getElementById('replyBox-' + commentId);
  if (replyBox) {
    replyBox.classList.add('hidden');
    const input = replyBox.querySelector('input');
    if (input) input.value = '';
  }
}

function handleReplyKey(event, postId, commentId) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submitReply(postId, commentId);
  }
  if (event.key === 'Escape') {
    cancelReply(commentId);
  }
}

function submitReply(postId, commentId) {
  const input = document.getElementById('replyInput-' + commentId);
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  const user = window._currentUser;
  const author = user ? (user.displayName || 'আপনি') : 'আপনি';
  const initial = author.charAt(0).toUpperCase();

  const reply = {
    id: Date.now(),
    author,
    authorInitial: initial,
    text,
    time: 'এইমাত্র',
  };

  // Save reply in store
  if (postComments[postId]) {
    const comment = postComments[postId].find(c => c.id === commentId);
    if (comment) {
      if (!comment.replies) comment.replies = [];
      comment.replies.push(reply);
    }
  }

  // Render reply
  const repliesContainer = document.getElementById('replies-' + commentId);
  if (repliesContainer) {
    const div = document.createElement('div');
    div.innerHTML = buildReplyHTML(reply);
    repliesContainer.appendChild(div.firstElementChild);
    repliesContainer.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Clear & hide reply box
  input.value = '';
  cancelReply(commentId);
  showToast('💬 উত্তর পাঠানো হয়েছে');
}

/* ── Read more / less toggle ── */
function toggleReadMore(postId) {
  const el = document.getElementById('postContent-' + postId);
  const shortEl = el.querySelector('.content-short');
  const fullEl  = el.querySelector('.content-full');
  const btn     = el.querySelector('.read-more-btn');
  const isExpanded = fullEl.classList.contains('hidden');
  shortEl.classList.toggle('hidden', isExpanded);
  fullEl.classList.toggle('hidden', !isExpanded);
  btn.textContent = isExpanded ? 'কম দেখুন' : 'আরো পড়ুন';
}

/* ── 3-dot post menu ── */
function togglePostMenu(postId) {
  document.querySelectorAll('.post-menu').forEach(m => {
    if (m.id !== 'postMenu-' + postId) m.classList.add('hidden');
  });
  document.getElementById('postMenu-' + postId).classList.toggle('hidden');
}

function handlePostMenuAction(action, postId) {
  document.getElementById('postMenu-' + postId).classList.add('hidden');
  if (action === 'delete') {
    const postEl = document.querySelector(`[data-post-id="${postId}"]`);
    if (postEl) {
      postEl.style.opacity = '0';
      postEl.style.transform = 'translateY(-8px)';
      postEl.style.transition = 'all 0.25s ease';
      setTimeout(() => postEl.remove(), 250);
      showToast('🗑️ পোস্ট ডিলিট হয়েছে');
    }
  } else if (action === 'report') {
    showToast('⚠️ রিপোর্ট করা হয়েছে, ধন্যবাদ');
  } else if (action === 'save') {
    const saveBtn = document.getElementById('saveBtn-' + postId);
    if (saveBtn) toggleSave(saveBtn, postId);
  } else if (action === 'edit') {
    openEditModal(postId);  // ← এখন আসল এডিট modal খোলে
  }
}

/* ════════════════════════════════════════
   EDIT POST MODAL  ✨ নতুন ফিচার
════════════════════════════════════════ */
function openEditModal(postId) {
  const currentText = postContentStore[postId] || '';

  // Remove any old modal
  document.getElementById('editModal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'editModal';
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;
    display:flex;align-items:center;justify-content:center;padding:16px;
    animation:fadeIn 0.2s ease;
  `;

  modal.innerHTML = `
    <div style="
      background:#fff;border-radius:20px;width:100%;max-width:480px;
      padding:20px;animation:scaleIn 0.22s ease;box-shadow:0 20px 60px rgba(0,0,0,0.2);
    ">
      <!-- Modal Header -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <p style="font-weight:700;font-size:16px;color:#1a1a1a;">✏️ পোস্ট এডিট করুন</p>
        <button onclick="document.getElementById('editModal').remove()"
          style="background:none;border:none;cursor:pointer;font-size:22px;color:#888;line-height:1;">✕</button>
      </div>

      <!-- Textarea -->
      <textarea
        id="editPostTextarea"
        maxlength="1000"
        style="
          width:100%;min-height:140px;border:1.5px solid #e5e7eb;border-radius:12px;
          padding:12px 14px;font-size:14px;color:#1a1a1a;font-family:inherit;
          resize:vertical;outline:none;transition:border-color 0.2s;line-height:1.6;
          box-sizing:border-box;
        "
        onfocus="this.style.borderColor='#6366f1'"
        onblur="this.style.borderColor='#e5e7eb'"
        oninput="updateEditCharCount()"
        placeholder="পোস্ট লিখুন…"
      >${currentText}</textarea>

      <!-- Char counter -->
      <p id="editCharCount" style="text-align:right;font-size:11px;color:#9ca3af;margin:6px 2px 16px;">
        ${currentText.length}/1000
      </p>

      <!-- Buttons -->
      <div style="display:flex;gap:10px;">
        <button onclick="document.getElementById('editModal').remove()"
          style="
            flex:1;padding:11px;border:1.5px solid #e5e7eb;border-radius:12px;
            background:#fff;color:#555;font-size:14px;font-weight:600;cursor:pointer;
            transition:background 0.15s;
          "
          onmouseover="this.style.background='#f5f5f5'"
          onmouseout="this.style.background='#fff'">
          বাতিল
        </button>
        <button onclick="saveEditedPost(${postId})"
          style="
            flex:1;padding:11px;border:none;border-radius:12px;
            background:#6366f1;color:#fff;font-size:14px;font-weight:600;cursor:pointer;
            transition:background 0.15s;
          "
          onmouseover="this.style.background='#4f46e5'"
          onmouseout="this.style.background='#6366f1'">
          সেভ করুন
        </button>
      </div>
    </div>`;

  // Close on backdrop click
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  document.body.appendChild(modal);

  // Auto-focus & move cursor to end
  const textarea = document.getElementById('editPostTextarea');
  textarea.focus();
  textarea.setSelectionRange(textarea.value.length, textarea.value.length);
}

function updateEditCharCount() {
  const textarea = document.getElementById('editPostTextarea');
  const counter  = document.getElementById('editCharCount');
  if (!textarea || !counter) return;
  const len = textarea.value.length;
  counter.textContent = `${len}/1000`;
  counter.style.color = len > 900 ? '#ef4444' : '#9ca3af';
}

function saveEditedPost(postId) {
  const textarea = document.getElementById('editPostTextarea');
  if (!textarea) return;
  const newText = textarea.value.trim();
  if (!newText) {
    textarea.style.borderColor = '#ef4444';
    textarea.placeholder = 'পোস্ট খালি রাখা যাবে না!';
    return;
  }

  // Update store
  postContentStore[postId] = newText;

  // Update DOM — handle both plain and read-more versions
  const MAX_CHARS = 180;
  const contentEl = document.getElementById('postContent-' + postId);

  if (contentEl) {
    if (newText.length > MAX_CHARS) {
      const short = escapeHTML(newText.slice(0, MAX_CHARS));
      const full  = escapeHTML(newText);
      contentEl.innerHTML = `
        <span class="content-short">${short}<span style="color:#9ca3af;">…</span></span>
        <span class="content-full hidden">${full}</span>
        <button onclick="toggleReadMore(${postId})" class="text-accent text-[13px] font-medium ml-1 hover:underline read-more-btn">আরো পড়ুন</button>`;
    } else {
      contentEl.textContent = newText;
    }
  }

  // Mark as edited in time label
  const timeEl = document.getElementById('postTime-' + postId);
  if (timeEl && !timeEl.textContent.includes('(সম্পাদিত)')) {
    timeEl.textContent += ' (সম্পাদিত)';
  }

  document.getElementById('editModal')?.remove();
  showToast('✅ পোস্ট আপডেট হয়েছে');
}

/* ── Lightbox ── */
function openLightbox(src) {
  let overlay = document.getElementById('lightboxOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'lightboxOverlay';
    overlay.style.cssText = `
      position:fixed;inset:0;background:rgba(0,0,0,0.88);z-index:9999;
      display:flex;align-items:center;justify-content:center;cursor:zoom-out;
      animation:fadeIn 0.2s ease;
    `;
    overlay.onclick = () => overlay.remove();
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `<img src="${src}" style="max-width:92vw;max-height:90vh;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,0.5);animation:scaleIn 0.2s ease;" alt="lightbox">`;
  overlay.style.display = 'flex';
}

/* ── Share modal ── */
function openShareModal(postId) {
  const link = `${window.location.origin}/post/${postId}`;
  let modal = document.getElementById('shareModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'shareModal';
    modal.style.cssText = `
      position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;
      display:flex;align-items:flex-end;justify-content:center;
      animation:fadeIn 0.2s ease;
    `;
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div style="background:#fff;border-radius:20px 20px 0 0;width:100%;max-width:480px;padding:20px;animation:slideUp 0.25s ease;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <p style="font-weight:700;font-size:15px;color:#1a1a1a;">পোস্ট শেয়ার করুন</p>
        <button onclick="document.getElementById('shareModal').remove()" style="background:none;border:none;cursor:pointer;font-size:20px;color:#888;">✕</button>
      </div>
      <div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
        <button onclick="shareVia('facebook','${link}')" style="flex:1;min-width:80px;padding:12px 8px;background:#1877f2;color:#fff;border:none;border-radius:12px;cursor:pointer;font-size:13px;font-weight:600;">📘 Facebook</button>
        <button onclick="shareVia('whatsapp','${link}')" style="flex:1;min-width:80px;padding:12px 8px;background:#25d366;color:#fff;border:none;border-radius:12px;cursor:pointer;font-size:13px;font-weight:600;">💬 WhatsApp</button>
        <button onclick="shareVia('twitter','${link}')" style="flex:1;min-width:80px;padding:12px 8px;background:#1da1f2;color:#fff;border:none;border-radius:12px;cursor:pointer;font-size:13px;font-weight:600;">🐦 Twitter</button>
      </div>
      <div style="display:flex;gap:8px;align-items:center;background:#f5f5f5;border-radius:10px;padding:10px 14px;">
        <span style="flex:1;font-size:12px;color:#666;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${link}</span>
        <button onclick="copyLink('${link}')" style="background:#6366f1;color:#fff;border:none;border-radius:8px;padding:6px 14px;cursor:pointer;font-size:12px;font-weight:600;white-space:nowrap;">কপি করুন</button>
      </div>
    </div>`;
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
}

function shareVia(platform, link) {
  const urls = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
    whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(link)}`,
    twitter:  `https://twitter.com/intent/tweet?url=${encodeURIComponent(link)}`,
  };
  window.open(urls[platform], '_blank');
  document.getElementById('shareModal')?.remove();
}

function copyLink(link) {
  navigator.clipboard.writeText(link).then(() => {
    showToast('🔗 লিংক কপি হয়েছে!');
    document.getElementById('shareModal')?.remove();
  });
}

/* ── Navigate to profile section ── */
function navigateToProfile(authorName) {
  navTo('profile', null);

  const nameEl = document.getElementById('profileName');
  if (nameEl) nameEl.textContent = authorName;

  const user    = window._currentUser;
  const myName  = user ? (user.displayName || user.email || '') : '';
  const isOwn   = myName && (myName === authorName);

  const ownActions = document.getElementById('profileOwnActions');
  const followBtn  = document.getElementById('profileFollowBtn');

  if (isOwn) {
    // Own profile — show edit/share, hide follow
    if (ownActions) ownActions.classList.remove('hidden');
    if (followBtn)  followBtn.classList.add('hidden');
  } else {
    // Other user's profile
    if (ownActions) ownActions.classList.add('hidden');
    if (followBtn) {
      followBtn.classList.remove('hidden');
      const isFollowing = followedUsers.has(authorName);
      followBtn.textContent = isFollowing ? '✓ ফলোয়িং' : 'ফলো করুন';
    }
  }

  if (window.Profile) {
    if (isOwn) {
      Profile.loadUser(user);
    } else {
      Profile.loadOtherUser({ displayName: authorName }, false);
    }
    Profile.onEnter();
  }
}

/* ── Follow toggle ── */
const followedUsers = new Set();

function toggleFollow(btn, author) {
  if (followedUsers.has(author)) {
    followedUsers.delete(author);
    btn.textContent = '+ ফলো';
    btn.classList.remove('bg-accent', 'text-white');
    btn.classList.add('text-accent', 'border-accent');
    showToast(`${author}-কে আনফলো করা হয়েছে`);
  } else {
    followedUsers.add(author);
    btn.textContent = '✓ ফলোয়িং';
    btn.classList.add('bg-accent', 'text-white');
    btn.classList.remove('text-accent', 'border-accent');
    showToast(`${author}-কে ফলো করা হয়েছে! 🎉`);
  }
}

/* ── Toast notification ── */
function showToast(msg) {
  let toast = document.getElementById('toastNotif');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toastNotif';
    toast.style.cssText = `
      position:fixed;bottom:80px;left:50%;transform:translateX(-50%);
      background:#1a1a1a;color:#fff;padding:10px 20px;border-radius:30px;
      font-size:13px;font-weight:500;z-index:99999;white-space:nowrap;
      box-shadow:0 4px 20px rgba(0,0,0,0.25);pointer-events:none;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  toast.style.transition = 'opacity 0.3s ease';
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.style.opacity = '0', 2200);
}

/* ── Close menus on outside click ── */
document.addEventListener('click', (e) => {
  if (!e.target.closest('.post-menu') && !e.target.closest('[onclick*="togglePostMenu"]')) {
    document.querySelectorAll('.post-menu').forEach(m => m.classList.add('hidden'));
  }
});

/* ── Inject keyframe animations ── */
(function injectStyles() {
  if (document.getElementById('postJsStyles')) return;
  const style = document.createElement('style');
  style.id = 'postJsStyles';
  style.textContent = `
    @keyframes fadeIn    { from { opacity:0 } to { opacity:1 } }
    @keyframes scaleIn   { from { transform:scale(0.88); opacity:0 } to { transform:scale(1); opacity:1 } }
    @keyframes slideUp   { from { transform:translateY(40px); opacity:0 } to { transform:translateY(0); opacity:1 } }
    @keyframes commentIn { from { transform:translateY(6px); opacity:0 } to { transform:translateY(0); opacity:1 } }
    .animate-comment-in  { animation: commentIn 0.22s ease; }
    .like-btn, .save-btn { transition: transform 0.15s ease; }
    .reply-input-box     { animation: commentIn 0.18s ease; }
  `;
  document.head.appendChild(style);
})();

/* ── Sample posts data ── */
const samplePosts = [
  {
    id: 1001,
    author: 'Rina Akter',
    initial: 'R',
    avatarClass: 'avatar-grad-2',
    time: '১০ মিনিট আগে',
    content: 'আজকে ঢাকায় বৃষ্টি অসাধারণ! 🌧️ সবাই কেমন আছেন? BD Zone-এ সবাইকে স্বাগতম! 😊',
    image: null,
    likes: 24,
    comments: 5,
    liked: false,
  },
  {
    id: 1002,
    author: 'Karim Hossain',
    initial: 'K',
    avatarClass: 'avatar-grad-3',
    time: '৩০ মিনিট আগে',
    content: 'নতুন ব্যবসা শুরু করেছি! যারা ডিজিটাল মার্কেটিং সার্ভিস চান তারা DM করুন। বাংলাদেশের সেরা প্রাইসে কাজ করে দেব! 💼🚀',
    image: null,
    likes: 41,
    comments: 12,
    liked: true,
  },
  {
    id: 1003,
    author: 'Sumaiya Islam',
    initial: 'S',
    avatarClass: 'avatar-grad-4',
    time: '২ ঘন্টা আগে',
    content: 'আজকের সূর্যাস্ত দেখুন! কক্সবাজার থেকে তোলা। প্রকৃতির এই সৌন্দর্য সত্যিই অতুলনীয় 🌅',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&q=80',
    likes: 87,
    comments: 19,
    liked: false,
  },
  {
    id: 1004,
    author: 'Nadia Rahman',
    initial: 'N',
    avatarClass: 'avatar-grad-5',
    time: '৪ ঘন্টা আগে',
    content: 'রান্নাঘরে নতুন রেসিপি ট্রাই করলাম — চিকেন ভর্তা with special twist! আপনাদের কি রেসিপি শেয়ার করব? 🍽️ এই রেসিপিটা আমার নানীর কাছ থেকে শেখা, একটু ভিন্নভাবে বানালাম। উপকরণ খুব সহজ কিন্তু স্বাদটা একদম আলাদা। সবাই একবার ট্রাই করে দেখুন, হতাশ হবেন না!',
    image: null,
    likes: 33,
    comments: 8,
    liked: false,
  },
];

/* ── Load posts with skeleton removal ── */
function loadFeed() {
  setTimeout(() => {
    const skeletons = document.getElementById('skeletons');
    if (skeletons) skeletons.remove();

    const container = document.getElementById('posts');
    if (!container) return;

    samplePosts.forEach(post => {
      const div = document.createElement('div');
      div.innerHTML = buildPostHTML(post);
      container.appendChild(div.firstElementChild);
    });

    // Update comment avatars after posts render
    _updateAllCommentAvatars();

    const feedEnd = document.getElementById('feedEnd');
    if (feedEnd) feedEnd.classList.remove('hidden');
  }, 1200);
}

/* ── Update all comment input avatars with current user initial ── */
function _updateAllCommentAvatars() {
  const user    = window._currentUser;
  const initial = user ? (user.displayName || user.email || '?').charAt(0).toUpperCase() : '?';
  document.querySelectorAll('[id^="commentAvatar-"]').forEach(el => {
    el.textContent = initial;
  });
}

/* ── _feedAddPost — called by Feed.html submitPost() ── */
window._feedAddPost = function(content, imgData) {
  const user    = window._currentUser;
  const name    = user ? (user.displayName || user.email || 'আমি') : 'আমি';
  const initial = name.charAt(0).toUpperCase();

  const post = {
    id:          Date.now(),
    author:      name,
    initial:     initial,
    avatarClass: 'avatar-grad-1',
    time:        'এইমাত্র',
    content:     content,
    image:       imgData || null,
    likes:       0,
    comments:    0,
    liked:       false,
    isOwn:       true,  // mark as own post
  };

  prependPost(post);
  showToast('✅ পোস্ট সফলভাবে শেয়ার হয়েছে!');

  // Hide the "no more posts" end indicator (new post added)
  const feedEnd = document.getElementById('feedEnd');
  if (feedEnd) feedEnd.classList.add('hidden');
};

/* ── Init: wait for firebaseReady, fallback to DOMContentLoaded ── */
let _feedLoaded = false;
function _initFeed() {
  if (_feedLoaded) return;
  _feedLoaded = true;
  loadFeed();
}

window.addEventListener('firebaseReady', () => {
  _initFeed();
  // Also update avatars already rendered
  _updateAllCommentAvatars();
});

document.addEventListener('DOMContentLoaded', () => {
  // Slight delay: give Firebase a chance to resolve first
  setTimeout(_initFeed, 100);
});
