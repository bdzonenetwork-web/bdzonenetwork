/* ════════════════════════════════════════
   STORIES.JS — Stories section (Updated)
   Features:
   ✅ Pause on Hold
   ✅ Add Story (Upload photo/text)
   ✅ Reply & Emoji React
   ✅ Timestamp
   ✅ Transition animation
   ✅ Story count indicator
   ✅ keydown listener cleanup
════════════════════════════════════════ */

/* ─── Stories Data ─── */
const storiesData = [
  {
    initial: 'R',
    grad: 'avatar-grad-2',
    name: 'Rina',
    seen: false,
    timestamp: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
    content: { type: 'text', text: '☀️ Good Morning!', bg: 'linear-gradient(135deg,#f093fb,#f5576c)' },
  },
  {
    initial: 'K',
    grad: 'avatar-grad-3',
    name: 'Karim',
    seen: false,
    timestamp: Date.now() - 5 * 60 * 60 * 1000, // 5 hours ago
    content: { type: 'text', text: '⚽ Match day!', bg: 'linear-gradient(135deg,#4facfe,#00f2fe)' },
  },
  {
    initial: 'S',
    grad: 'avatar-grad-4',
    name: 'Sumaiya',
    seen: false,
    timestamp: Date.now() - 30 * 60 * 1000, // 30 mins ago
    content: { type: 'text', text: '🌸 Spring vibes', bg: 'linear-gradient(135deg,#a18cd1,#fbc2eb)' },
  },
  {
    initial: 'N',
    grad: 'avatar-grad-5',
    name: 'Nadia',
    seen: true,
    timestamp: Date.now() - 20 * 60 * 60 * 1000, // 20 hours ago
    content: { type: 'text', text: '🎶 Music mood', bg: 'linear-gradient(135deg,#f6d365,#fda085)' },
  },
  {
    initial: 'A',
    grad: 'avatar-grad-1',
    name: 'Arif',
    seen: true,
    timestamp: Date.now() - 3 * 60 * 60 * 1000,
    content: { type: 'text', text: '💻 Coding all night', bg: 'linear-gradient(135deg,#0f2027,#203a43,#2c5364)' },
  },
];

/* ─── Emoji Reactions ─── */
const REACTIONS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];

/* ─── Story Viewer State ─── */
let currentStoryIndex = 0;
let progressTimer     = null;
let isPaused          = false;
let pauseStart        = 0;
let elapsed           = 0;
const STORY_DURATION  = 6000; // 6 seconds

/* ════════════════════════════════════════
   TIMESTAMP HELPER
════════════════════════════════════════ */
function timeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60)          return `${diff} সেকেন্ড আগে`;
  if (diff < 3600)        return `${Math.floor(diff / 60)} মিনিট আগে`;
  if (diff < 86400)       return `${Math.floor(diff / 3600)} ঘন্টা আগে`;
  return `${Math.floor(diff / 86400)} দিন আগে`;
}

/* ════════════════════════════════════════
   BUILD STORIES LIST
════════════════════════════════════════ */
function buildStoriesHTML() {
  const container = document.querySelector('.stories-scroll');
  if (!container) return;

  // ── Rebuild "আপনার স্টোরি" (own story) button fresh with Firebase user name
  const user    = window._currentUser;
  const uName   = user?.displayName || user?.email || 'আমি';
  const initial = uName.charAt(0).toUpperCase();

  const ownStoryDiv = document.createElement('div');
  ownStoryDiv.className = 'flex flex-col items-center gap-1.5 shrink-0 cursor-pointer';
  ownStoryDiv.id = 'own-story-btn';
  ownStoryDiv.innerHTML = `
    <div class="w-14 h-14 rounded-full bg-white border-2 border-brand-border shadow-sm flex items-center justify-center hover:border-accent transition-colors relative">
      <div class="w-5 h-5 bg-accent rounded-full flex items-center justify-center absolute -bottom-0.5 -right-0.5 border-2 border-white">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </div>
      <span id="storyOwnInitial" class="font-bold text-[18px] avatar-grad-1 w-full h-full rounded-full flex items-center justify-center text-white">${initial}</span>
    </div>
    <span class="text-[10px] text-brand-muted font-medium">আপনার স্টোরি</span>
  `;
  ownStoryDiv.addEventListener('click', openAddStoryModal);

  // Clear and rebuild
  container.innerHTML = '';
  container.appendChild(ownStoryDiv);

  storiesData.forEach((story, index) => {
    const div = document.createElement('div');
    div.className = 'flex flex-col items-center gap-1.5 shrink-0 cursor-pointer';
    div.dataset.storyIndex = index;
    div.innerHTML = `
      <div class="story-ring w-14 h-14 ${story.seen ? 'opacity-60' : ''}" data-ring="${index}">
        <div class="story-ring-inner w-full h-full">
          <div class="${story.grad} w-full h-full rounded-full flex items-center justify-center text-white font-bold text-[16px]">
            ${story.initial}
          </div>
        </div>
      </div>
      <span class="text-[10px] text-brand-muted font-medium">${story.name}</span>
    `;
    div.addEventListener('click', () => openStoryViewer(index));
    container.appendChild(div);
  });
}

/* ════════════════════════════════════════
   SEEN STATE — DOM UPDATE
════════════════════════════════════════ */
function markStoryAsSeen(index) {
  storiesData[index].seen = true;
  const ring = document.querySelector(`[data-ring="${index}"]`);
  if (ring) ring.classList.add('opacity-60');
}

/* ════════════════════════════════════════
   ADD STORY MODAL
════════════════════════════════════════ */
function openAddStoryModal() {
  // Remove existing if any
  document.getElementById('add-story-modal')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'add-story-modal';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 10000;
    background: rgba(0,0,0,0.75);
    display: flex; align-items: center; justify-content: center;
  `;

  overlay.innerHTML = `
    <div style="
      background: #1a1a2e; border-radius: 20px; padding: 28px 24px;
      width: 320px; max-width: 95vw; color: #fff;
      box-shadow: 0 20px 60px rgba(0,0,0,0.6);
      font-family: inherit;
    ">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
        <h3 style="margin:0; font-size:18px; font-weight:700;">নতুন Story যোগ করুন</h3>
        <button id="close-add-modal" style="background:rgba(255,255,255,0.1);border:none;color:#fff;
          width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:16px;">✕</button>
      </div>

      <!-- Type Toggle -->
      <div style="display:flex;gap:8px;margin-bottom:18px;">
        <button id="tab-photo" onclick="switchAddTab('photo')" style="
          flex:1;padding:9px;border-radius:10px;border:none;cursor:pointer;
          background:#6c63ff;color:#fff;font-weight:600;font-size:13px;
        ">📷 ছবি</button>
        <button id="tab-text" onclick="switchAddTab('text')" style="
          flex:1;padding:9px;border-radius:10px;border:none;cursor:pointer;
          background:rgba(255,255,255,0.1);color:#aaa;font-weight:600;font-size:13px;
        ">✏️ টেক্সট</button>
      </div>

      <!-- Photo Tab -->
      <div id="add-tab-photo">
        <label style="
          display:flex;flex-direction:column;align-items:center;justify-content:center;
          border:2px dashed rgba(255,255,255,0.2);border-radius:14px;
          height:140px;cursor:pointer;gap:10px;color:#aaa;
          transition:border-color 0.2s;
        " onmouseover="this.style.borderColor='#6c63ff'" onmouseout="this.style.borderColor='rgba(255,255,255,0.2)'">
          <span style="font-size:36px;">📁</span>
          <span style="font-size:13px;">ছবি বেছে নিন</span>
          <input type="file" accept="image/*" id="story-file-input" style="display:none" onchange="previewStoryImage(event)">
        </label>
        <div id="story-img-preview" style="margin-top:12px;display:none;">
          <img id="preview-img" style="width:100%;border-radius:10px;max-height:160px;object-fit:cover;">
        </div>
      </div>

      <!-- Text Tab -->
      <div id="add-tab-text" style="display:none;">
        <textarea id="story-text-input" placeholder="আপনার story লিখুন..." style="
          width:100%;height:100px;background:rgba(255,255,255,0.07);
          border:1px solid rgba(255,255,255,0.15);border-radius:12px;
          color:#fff;padding:12px;font-size:14px;resize:none;box-sizing:border-box;
          font-family:inherit;outline:none;
        "></textarea>
        <div style="margin-top:10px;">
          <p style="font-size:12px;color:#888;margin:0 0 8px;">Background রঙ:</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${[
              'linear-gradient(135deg,#f093fb,#f5576c)',
              'linear-gradient(135deg,#4facfe,#00f2fe)',
              'linear-gradient(135deg,#a18cd1,#fbc2eb)',
              'linear-gradient(135deg,#f6d365,#fda085)',
              'linear-gradient(135deg,#0f2027,#203a43,#2c5364)',
              'linear-gradient(135deg,#11998e,#38ef7d)',
            ].map((bg, i) => `
              <div onclick="selectStoryBg(this,'${bg}')" data-bg="${bg}" style="
                width:36px;height:36px;border-radius:8px;background:${bg};
                cursor:pointer;border:3px solid transparent;transition:border-color 0.2s;
              "></div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Name (hidden if Firebase user logged in) -->
      <input id="story-name-input" placeholder="আপনার নাম" value="" style="
        width:100%;margin-top:14px;padding:10px 14px;border-radius:10px;
        background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.15);
        color:#fff;font-size:14px;box-sizing:border-box;font-family:inherit;outline:none;
        display: none;
      ">

      <!-- Submit -->
      <button onclick="submitNewStory()" style="
        width:100%;margin-top:16px;padding:12px;border-radius:12px;
        background:linear-gradient(135deg,#6c63ff,#a855f7);border:none;
        color:#fff;font-weight:700;font-size:15px;cursor:pointer;
        transition:opacity 0.2s;
      " onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'">
        ✨ Story যোগ করুন
      </button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.getElementById('close-add-modal').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

  // Store selected bg
  window._selectedStoryBg = 'linear-gradient(135deg,#f093fb,#f5576c)';
  window._selectedTab     = 'photo';
  // Select first bg by default
  const firstBg = overlay.querySelector('[data-bg]');
  if (firstBg) firstBg.style.borderColor = '#fff';
}

window.switchAddTab = function(tab) {
  window._selectedTab = tab;
  document.getElementById('add-tab-photo').style.display = tab === 'photo' ? 'block' : 'none';
  document.getElementById('add-tab-text').style.display  = tab === 'text'  ? 'block' : 'none';
  document.getElementById('tab-photo').style.background  = tab === 'photo' ? '#6c63ff' : 'rgba(255,255,255,0.1)';
  document.getElementById('tab-photo').style.color       = tab === 'photo' ? '#fff' : '#aaa';
  document.getElementById('tab-text').style.background   = tab === 'text'  ? '#6c63ff' : 'rgba(255,255,255,0.1)';
  document.getElementById('tab-text').style.color        = tab === 'text'  ? '#fff' : '#aaa';
};

window.selectStoryBg = function(el, bg) {
  window._selectedStoryBg = bg;
  document.querySelectorAll('#add-story-modal [data-bg]').forEach(d => d.style.borderColor = 'transparent');
  el.style.borderColor = '#fff';
};

window.previewStoryImage = function(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('preview-img').src = ev.target.result;
    document.getElementById('story-img-preview').style.display = 'block';
    window._uploadedImageData = ev.target.result;
  };
  reader.readAsDataURL(file);
};

window.submitNewStory = function() {
  // Use Firebase user's name if available, fallback to input field
  const user       = window._currentUser;
  const fbName     = user?.displayName || user?.email || '';
  const inputName  = document.getElementById('story-name-input')?.value.trim();
  const name       = fbName || inputName || 'আমি';
  const initial    = name.charAt(0).toUpperCase();
  const grads      = ['avatar-grad-1','avatar-grad-2','avatar-grad-3','avatar-grad-4','avatar-grad-5'];
  const grad       = grads[storiesData.length % grads.length];

  let content;
  if (window._selectedTab === 'photo' && window._uploadedImageData) {
    content = { type: 'image', src: window._uploadedImageData, bg: '#000' };
  } else {
    const text = document.getElementById('story-text-input')?.value.trim() || '✨';
    if (!text || text === '✨' && window._selectedTab === 'text' &&
        !document.getElementById('story-text-input')?.value.trim()) {
      showStoryAddError('স্টোরির জন্য কিছু লিখুন অথবা ছবি বেছে নিন');
      return;
    }
    content = { type: 'text', text: text || '✨', bg: window._selectedStoryBg || 'linear-gradient(135deg,#6c63ff,#a855f7)' };
  }

  if (window._selectedTab === 'photo' && !window._uploadedImageData) {
    showStoryAddError('অনুগ্রহ করে একটি ছবি বেছে নিন');
    return;
  }

  storiesData.unshift({
    initial,
    grad,
    name,
    seen: false,
    timestamp: Date.now(),
    content,
  });

  window._uploadedImageData = null; // reset
  document.getElementById('add-story-modal')?.remove();
  buildStoriesHTML(); // Rebuild list
};

/* ════════════════════════════════════════
   STORY VIEWER MODAL
════════════════════════════════════════ */
function createViewerModal() {
  if (document.getElementById('story-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'story-modal';
  modal.style.cssText = `
    display: none;
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: #000;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-family: inherit;
  `;

  modal.innerHTML = `
    <!-- Progress Bars -->
    <div id="story-progress-bars" style="
      position: absolute;
      top: 12px; left: 12px; right: 12px;
      display: flex; gap: 4px; z-index: 10;
    "></div>

    <!-- Header: Avatar + Name + Time + Close -->
    <div style="
      position: absolute; top: 36px; left: 16px; right: 16px;
      display: flex; align-items: center; justify-content: space-between; z-index: 10;
    ">
      <div style="display: flex; align-items: center; gap: 10px;">
        <div id="modal-avatar" style="
          width: 40px; height: 40px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-weight: bold; color: #fff; font-size: 15px;
        "></div>
        <div>
          <div id="modal-name" style="color:#fff; font-weight:600; font-size:14px; line-height:1.2;"></div>
          <div id="modal-time" style="color:rgba(255,255,255,0.6); font-size:11px; margin-top:2px;"></div>
        </div>

        <!-- Story Count -->
        <div id="modal-count" style="
          background:rgba(255,255,255,0.15); color:#fff;
          font-size:11px; font-weight:600;
          padding:3px 9px; border-radius:20px;
          margin-left:4px;
        "></div>
      </div>

      <button id="story-close-btn" style="
        background: rgba(255,255,255,0.15);
        border: none; cursor: pointer;
        color: #fff; font-size: 20px;
        width: 34px; height: 34px; border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        line-height: 1; transition: background 0.2s;
      ">✕</button>
    </div>

    <!-- Story Content (with transition wrapper) -->
    <div id="story-content-wrapper" style="
      width: 100%; max-width: 420px; height: 100%;
      display: flex; align-items: center; justify-content: center;
      transition: opacity 0.25s ease;
    ">
      <div id="story-content" style="
        width: 100%; height: 100%;
        display: flex; align-items: center; justify-content: center;
        font-size: 72px; user-select: none;
        transition: opacity 0.25s;
      "></div>
    </div>

    <!-- Tap Zones: Prev / Next -->
    <div id="tap-prev" style="
      position: absolute; left: 0; top: 0;
      width: 35%; height: 100%; cursor: pointer; z-index: 5;
    "></div>
    <div id="tap-next" style="
      position: absolute; right: 0; top: 0;
      width: 35%; height: 100%; cursor: pointer; z-index: 5;
    "></div>

    <!-- Bottom: Emoji Reactions + Reply -->
    <div id="story-bottom" style="
      position: absolute; bottom: 0; left: 0; right: 0;
      padding: 16px 16px 28px;
      background: linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 100%);
      z-index: 10; display: flex; flex-direction: column; gap: 12px;
    ">
      <!-- Emoji Reactions -->
      <div id="reaction-bar" style="display:flex; gap:10px; justify-content:center;">
        ${REACTIONS.map(emoji => `
          <button onclick="sendReaction('${emoji}')" style="
            background: rgba(255,255,255,0.12);
            border: none; cursor: pointer;
            font-size: 22px; width: 44px; height: 44px;
            border-radius: 50%; display: flex; align-items: center; justify-content: center;
            transition: transform 0.15s, background 0.15s;
          " onmouseover="this.style.transform='scale(1.2)';this.style.background='rgba(255,255,255,0.25)'"
             onmouseout="this.style.transform='scale(1)';this.style.background='rgba(255,255,255,0.12)'"
          >${emoji}</button>
        `).join('')}
      </div>

      <!-- Reply Box -->
      <div style="display:flex; gap:8px; align-items:center;">
        <input id="story-reply-input" placeholder="Reply পাঠান..." style="
          flex: 1; background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.25);
          border-radius: 24px; color: #fff;
          padding: 10px 16px; font-size: 13px;
          outline: none; font-family: inherit;
        "
        onfocus="pauseStory()"
        onblur="resumeStory()"
        onkeydown="if(event.key==='Enter') sendReply()"
        >
        <button onclick="sendReply()" style="
          background: linear-gradient(135deg,#6c63ff,#a855f7);
          border: none; cursor: pointer; color: #fff;
          width: 40px; height: 40px; border-radius: 50%;
          font-size: 18px; display: flex; align-items: center; justify-content: center;
          flex-shrink: 0; transition: opacity 0.2s;
        " onmouseover="this.style.opacity='0.8'" onmouseout="this.style.opacity='1'">➤</button>
      </div>
    </div>

    <!-- Toast notification -->
    <div id="story-toast" style="
      position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
      background:rgba(0,0,0,0.8); color:#fff; padding:10px 20px;
      border-radius:24px; font-size:14px; font-weight:600;
      pointer-events:none; opacity:0; transition:opacity 0.3s;
      z-index:20; white-space:nowrap;
    "></div>
  `;

  document.body.appendChild(modal);

  // Close button
  modal.querySelector('#story-close-btn').addEventListener('click', closeStoryViewer);

  // Tap zones
  modal.querySelector('#tap-prev').addEventListener('click', prevStory);
  modal.querySelector('#tap-next').addEventListener('click', nextStory);

  // ── PAUSE ON HOLD ── (mouse + touch)
  const holdTargets = [
    modal.querySelector('#tap-prev'),
    modal.querySelector('#tap-next'),
    modal.querySelector('#story-content-wrapper'),
  ];
  holdTargets.forEach(el => {
    el.addEventListener('mousedown',  pauseStory);
    el.addEventListener('mouseup',    resumeStory);
    el.addEventListener('mouseleave', resumeStory);
    el.addEventListener('touchstart', pauseStory,  { passive: true });
    el.addEventListener('touchend',   resumeStory, { passive: true });
  });

  // Keyboard navigation
  document.addEventListener('keydown', _boundKeydown);

  // Swipe support
  setupSwipeGesture(modal);
}

// Bound reference for cleanup
function _boundKeydown(e) { handleStoryKeydown(e); }

/* ════════════════════════════════════════
   OPEN / CLOSE VIEWER
════════════════════════════════════════ */
function openStoryViewer(index) {
  createViewerModal();
  currentStoryIndex = index;
  elapsed           = 0;
  isPaused          = false;
  renderStory();

  const modal = document.getElementById('story-modal');
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  // Re-attach keyboard listener (removed on close)
  document.removeEventListener('keydown', _boundKeydown); // prevent duplicate
  document.addEventListener('keydown', _boundKeydown);
}

function closeStoryViewer() {
  stopProgress();
  const modal = document.getElementById('story-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
  document.removeEventListener('keydown', _boundKeydown);
}

/* ════════════════════════════════════════
   RENDER CURRENT STORY (with fade transition)
════════════════════════════════════════ */
function renderStory() {
  const story = storiesData[currentStoryIndex];
  if (!story) { closeStoryViewer(); return; }

  const wrapper = document.getElementById('story-content-wrapper');
  const content = document.getElementById('story-content');

  // Fade out → update → fade in
  if (wrapper) wrapper.style.opacity = '0';

  setTimeout(() => {
    // Avatar & name
    const avatar = document.getElementById('modal-avatar');
    if (avatar) {
      avatar.textContent = story.initial;
      avatar.className   = story.grad;
    }

    const nameEl = document.getElementById('modal-name');
    if (nameEl) nameEl.textContent = story.name;

    const timeEl = document.getElementById('modal-time');
    if (timeEl) timeEl.textContent = timeAgo(story.timestamp);

    const countEl = document.getElementById('modal-count');
    if (countEl) countEl.textContent = `${currentStoryIndex + 1} / ${storiesData.length}`;

    // Content
    if (content) {
      content.innerHTML = '';
      content.style.background = '';

      if (story.content.type === 'image') {
        content.style.background = '#000';
        content.style.padding    = '0';
        const img = document.createElement('img');
        img.src   = story.content.src;
        img.style.cssText = 'width:100%;height:100%;object-fit:cover;';
        content.appendChild(img);
      } else {
        content.style.background = story.content.bg;
        content.style.padding    = '32px';
        content.style.flexDirection = 'column';
        content.style.textAlign  = 'center';
        const txt = document.createElement('div');
        txt.style.cssText = 'color:#fff;font-size:36px;font-weight:700;text-shadow:0 2px 12px rgba(0,0,0,0.4);word-break:break-word;max-width:300px;';
        txt.textContent  = story.content.text;
        content.appendChild(txt);
      }
    }

    // Mark seen & rebuild progress
    markStoryAsSeen(currentStoryIndex);
    buildProgressBars();
    startProgress();

    // Fade in
    if (wrapper) wrapper.style.opacity = '1';

    // Clear reply input
    const replyInput = document.getElementById('story-reply-input');
    if (replyInput) replyInput.value = '';
  }, 150);
}

/* ════════════════════════════════════════
   PROGRESS BAR
════════════════════════════════════════ */
function buildProgressBars() {
  const container = document.getElementById('story-progress-bars');
  if (!container) return;
  container.innerHTML = '';

  storiesData.forEach((_, i) => {
    const track = document.createElement('div');
    track.style.cssText = `
      flex: 1; height: 3px;
      background: rgba(255,255,255,0.35);
      border-radius: 2px; overflow: hidden;
    `;
    const fill = document.createElement('div');
    fill.id = `progress-fill-${i}`;
    fill.style.cssText = `
      height: 100%;
      width: ${i < currentStoryIndex ? '100%' : '0%'};
      background: #fff;
      border-radius: 2px;
    `;
    track.appendChild(fill);
    container.appendChild(track);
  });
}

function startProgress() {
  stopProgress();
  elapsed  = 0;
  isPaused = false;
  animateProgress();
}

function animateProgress() {
  const fill      = document.getElementById(`progress-fill-${currentStoryIndex}`);
  const remaining = STORY_DURATION - elapsed;
  if (!fill || remaining <= 0) return;

  fill.style.transition = `width ${remaining}ms linear`;
  // Force reflow
  fill.getBoundingClientRect();
  fill.style.width = '100%';

  progressTimer = setTimeout(() => {
    if (!isPaused) nextStory();
  }, remaining);
}

function stopProgress() {
  clearTimeout(progressTimer);
  progressTimer = null;
}

/* ════════════════════════════════════════
   PAUSE / RESUME (Hold feature)
════════════════════════════════════════ */
function pauseStory() {
  if (isPaused) return;
  isPaused   = true;
  pauseStart = Date.now();

  // Freeze progress bar
  const fill = document.getElementById(`progress-fill-${currentStoryIndex}`);
  if (fill) {
    const computed = getComputedStyle(fill).width;
    const parent   = fill.parentElement?.offsetWidth || 1;
    const pct      = (parseFloat(computed) / parent) * 100;
    fill.style.transition = 'none';
    fill.style.width      = `${pct}%`;
  }

  stopProgress();
}

function resumeStory() {
  if (!isPaused) return;
  isPaused = false;
  elapsed += Date.now() - pauseStart;

  // Resume animation from where we left off
  animateProgress();
}

/* ════════════════════════════════════════
   NAVIGATION
════════════════════════════════════════ */
function nextStory() {
  stopProgress();
  if (currentStoryIndex < storiesData.length - 1) {
    currentStoryIndex++;
    elapsed  = 0;
    isPaused = false;
    renderStory();
  } else {
    closeStoryViewer();
  }
}

function prevStory() {
  stopProgress();
  if (currentStoryIndex > 0) {
    currentStoryIndex--;
    elapsed  = 0;
    isPaused = false;
    renderStory();
  }
}

/* ════════════════════════════════════════
   REACTIONS & REPLY
════════════════════════════════════════ */
window.sendReaction = function(emoji) {
  showToast(emoji + ' পাঠানো হয়েছে!');
  resumeStory();
};

window.sendReply = function() {
  const input = document.getElementById('story-reply-input');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  showToast('Reply পাঠানো হয়েছে ✓');
  input.value = '';
  input.blur();
};

function showToast(msg) {
  const toast = document.getElementById('story-toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, 2000);
}

/* ════════════════════════════════════════
   KEYBOARD SUPPORT
════════════════════════════════════════ */
function handleStoryKeydown(e) {
  const modal = document.getElementById('story-modal');
  if (!modal || modal.style.display === 'none') return;

  // Don't capture when typing in reply input
  if (document.activeElement?.id === 'story-reply-input') return;

  if (e.key === 'ArrowRight') nextStory();
  if (e.key === 'ArrowLeft')  prevStory();
  if (e.key === 'Escape')     closeStoryViewer();
  if (e.key === ' ')          isPaused ? resumeStory() : pauseStory();
}

/* ════════════════════════════════════════
   SWIPE GESTURE (Mobile)
════════════════════════════════════════ */
function setupSwipeGesture(el) {
  let touchStartX = 0;
  let touchStartY = 0;

  el.addEventListener('touchstart', e => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  el.addEventListener('touchend', e => {
    const dx = touchStartX - e.changedTouches[0].clientX;
    const dy = touchStartY - e.changedTouches[0].clientY;

    // Only horizontal swipes (ignore vertical scrolls)
    if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
    if (dx > 0) nextStory();
    else        prevStory();
  }, { passive: true });
}

/* ════════════════════════════════════════
   ERROR HELPER (Add Story Modal)
════════════════════════════════════════ */
function showStoryAddError(msg) {
  const modal = document.getElementById('add-story-modal');
  if (!modal) return;
  let err = modal.querySelector('#story-add-err');
  if (!err) {
    err = document.createElement('p');
    err.id = 'story-add-err';
    err.style.cssText = 'color:#f87171;font-size:12px;margin:8px 0 0;text-align:center;';
    modal.querySelector('[onclick="submitNewStory()"]')?.before(err);
  }
  err.textContent = msg;
  setTimeout(() => { err.textContent = ''; }, 3000);
}

/* ════════════════════════════════════════
   INIT
════════════════════════════════════════ */
function _initStories() {
  buildStoriesHTML();
  createViewerModal();
}

// Wait for Firebase auth to be ready so user name is available
if (window._currentUser) {
  // Auth already resolved (e.g. script loaded late)
  document.addEventListener('DOMContentLoaded', _initStories);
} else {
  // Listen for firebaseReady event dispatched by Feed.html
  window.addEventListener('firebaseReady', () => {
    _initStories();
  });
  // Fallback: also build on DOMContentLoaded (shows "?" initially, rebuilds on auth)
  document.addEventListener('DOMContentLoaded', _initStories);
}

// Rebuild stories list whenever Profile UI updates (so initial letter stays current)
const _origUpdateProfileUI = window.updateProfileUI;
window.updateProfileUI = function(user) {
  if (typeof _origUpdateProfileUI === 'function') _origUpdateProfileUI(user);
  // Re-render own story initial in the stories bar
  const ownInitial = document.getElementById('storyOwnInitial');
  if (ownInitial) {
    const nm = user?.displayName || user?.email || '?';
    ownInitial.textContent = nm.charAt(0).toUpperCase();
  }
};
