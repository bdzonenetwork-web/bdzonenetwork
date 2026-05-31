/* ═══════════════════════════════════════════════════════════════
   CREATE.JS  —  BD Zone · Post Creation Module
   ───────────────────────────────────────────────────────────────
   Responsibilities:
     • Modal open / close with animation & body-scroll lock
     • Character counter with soft & hard limits
     • Multi-image preview (up to 4 files) with remove support
     • Audience selector state management
     • Post submission with optimistic UI & loading state
     • Keyboard accessibility (Escape closes, Ctrl+Enter submits)
     • Auto-resize textarea
     • Toast feedback on success / validation error
     • Firebase Firestore — real post save (same pattern as Feed.html)
     • Firebase Storage — image upload support
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ─────────────────────────────────────────────────────────────
   Constants
───────────────────────────────────────────────────────────────*/
const CREATE = (() => {

  const CHAR_SOFT_LIMIT = 280;
  const CHAR_HARD_LIMIT = 500;
  const MAX_IMAGES      = 4;

  /* ── Internal state ── */
  const state = {
    images    : [],   // [{ dataURL, file }]
    isOpen    : false,
    isPosting : false,
  };

  /* ── Firebase refs (set by module block below) ── */
  let _db      = null;
  let _storage = null;

  /* ── DOM refs (resolved lazily on first open) ── */
  let _refs = null;
  function refs() {
    if (_refs) return _refs;
    _refs = {
      modal         : document.getElementById('createPostModal'),
      textarea      : document.getElementById('postContent'),
      charCount     : document.getElementById('charCount'),
      charBar       : document.getElementById('charBar'),
      imgInput      : document.getElementById('imgFileInput'),
      imgGrid       : document.getElementById('imgPreviewGrid'),
      imgWrap       : document.getElementById('imgPreviewWrap'),
      submitBtn     : document.getElementById('submitPostBtn'),
      audienceSelect: document.getElementById('audienceSelect'),
      modalAvatar   : document.getElementById('modalAvatar'),
      modalUserName : document.getElementById('modalUserName'),
    };
    return _refs;
  }

  /* ═══════════════════════════════════════════════════════════
     OPEN / CLOSE
  ═══════════════════════════════════════════════════════════ */
  function open() {
    if (state.isOpen) return;
    state.isOpen = true;

    const r = refs();
    r.modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      r.modal.querySelector('.modal-sheet')?.classList.add('modal-sheet--open');
      setTimeout(() => r.textarea?.focus(), 220);
    });
  }

  function close() {
    if (!state.isOpen || state.isPosting) return;
    state.isOpen = false;

    const r     = refs();
    const sheet = r.modal.querySelector('.modal-sheet');

    if (sheet) {
      sheet.classList.remove('modal-sheet--open');
      sheet.classList.add('modal-sheet--closing');
      setTimeout(() => {
        r.modal.classList.add('hidden');
        sheet.classList.remove('modal-sheet--closing');
        _reset();
      }, 260);
    } else {
      r.modal.classList.add('hidden');
      _reset();
    }

    document.body.style.overflow = '';
  }

  function _reset() {
    const r = refs();
    if (r.textarea)  { r.textarea.value = ''; _autoResize(r.textarea); }
    if (r.charCount) r.charCount.textContent = '0';
    if (r.charBar)   { r.charBar.style.width = '0%'; r.charBar.className = 'char-bar'; }
    _clearImages();
  }

  /* ═══════════════════════════════════════════════════════════
     CHARACTER COUNTER  &  AUTO-RESIZE TEXTAREA
  ═══════════════════════════════════════════════════════════ */
  function _onTextInput(e) {
    const val = e.target.value;
    const len = val.length;
    const r   = refs();

    if (len > CHAR_HARD_LIMIT) {
      e.target.value = val.slice(0, CHAR_HARD_LIMIT);
      return _onTextInput({ target: e.target });
    }

    if (r.charCount) {
      r.charCount.textContent = len;
      r.charCount.className   = 'char-count' +
        (len >= CHAR_HARD_LIMIT ? ' char-count--over' :
         len >= CHAR_SOFT_LIMIT ? ' char-count--warn' : '');
    }

    if (r.charBar) {
      const pct = Math.min((len / CHAR_HARD_LIMIT) * 100, 100);
      r.charBar.style.width = pct + '%';
      r.charBar.className   = 'char-bar' +
        (len >= CHAR_HARD_LIMIT ? ' char-bar--over' :
         len >= CHAR_SOFT_LIMIT ? ' char-bar--warn' : '');
    }

    _autoResize(e.target);
  }

  function _autoResize(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }

  /* ═══════════════════════════════════════════════════════════
     IMAGE HANDLING  (multi-image, up to MAX_IMAGES)
  ═══════════════════════════════════════════════════════════ */
  function handleImageInput(input) {
    if (!input?.files?.length) return;
    const remaining = MAX_IMAGES - state.images.length;
    if (remaining <= 0) {
      _showToast(`সর্বোচ্চ ${MAX_IMAGES}টি ছবি যোগ করা যাবে।`, 'warn');
      return;
    }

    const files = Array.from(input.files).slice(0, remaining);
    files.forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        state.images.push({ dataURL: e.target.result, file });
        _renderImageGrid();
      };
      reader.readAsDataURL(file);
    });

    input.value = '';
  }

  function _renderImageGrid() {
    const r = refs();
    if (!r.imgGrid || !r.imgWrap) return;

    if (state.images.length === 0) {
      r.imgWrap.classList.add('hidden');
      r.imgGrid.innerHTML = '';
      return;
    }

    r.imgWrap.classList.remove('hidden');
    r.imgGrid.innerHTML = '';
    r.imgGrid.className = `img-grid img-grid--${Math.min(state.images.length, 4)}`;

    state.images.forEach((img, idx) => {
      const wrap  = document.createElement('div');
      wrap.className = 'img-thumb';

      const image = document.createElement('img');
      image.src   = img.dataURL;
      image.alt   = `ছবি ${idx + 1}`;

      const btn   = document.createElement('button');
      btn.type    = 'button';
      btn.className = 'img-remove-btn';
      btn.setAttribute('aria-label', 'ছবি সরান');
      btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="3">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>`;
      btn.addEventListener('click', () => _removeImage(idx));

      wrap.append(image, btn);
      r.imgGrid.append(wrap);
    });
  }

  function _removeImage(idx) {
    state.images.splice(idx, 1);
    _renderImageGrid();
  }

  function _clearImages() {
    state.images = [];
    _renderImageGrid();
  }

  /* Legacy single-image helpers (backward compat with Feed.html) */
  function previewImage(input) { handleImageInput(input); }
  function removeImage()       { _clearImages(); }

  /* ═══════════════════════════════════════════════════════════
     FIREBASE STORAGE — image upload
  ═══════════════════════════════════════════════════════════ */
  async function _uploadImages(uid) {
    if (!_storage || state.images.length === 0) return [];

    const { ref, uploadBytes, getDownloadURL }
      = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js');

    const urls = [];
    for (const imgObj of state.images) {
      try {
        const path    = `posts/${uid}/${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const imgRef  = ref(_storage, path);
        const snap    = await uploadBytes(imgRef, imgObj.file);
        const url     = await getDownloadURL(snap.ref);
        urls.push(url);
      } catch (e) {
        console.warn('[create.js] image upload failed, using dataURL:', e.message);
        urls.push(imgObj.dataURL); // fallback: dataURL
      }
    }
    return urls;
  }

  /* ═══════════════════════════════════════════════════════════
     SUBMIT  —  Firestore write + optimistic UI
  ═══════════════════════════════════════════════════════════ */
  async function submit() {
    if (state.isPosting) return;

    const r       = refs();
    const content = r.textarea?.value.trim() ?? '';
    const hasImg  = state.images.length > 0;

    /* Validation */
    if (!content && !hasImg) {
      r.textarea?.focus();
      _shake(r.textarea);
      _showToast('কিছু লিখুন অথবা ছবি যোগ করুন।', 'warn');
      return;
    }
    if (content.length > CHAR_HARD_LIMIT) {
      _showToast(`পোস্ট ${CHAR_HARD_LIMIT} অক্ষরের বেশি হতে পারবে না।`, 'error');
      return;
    }

    /* Loading state */
    state.isPosting = true;
    const btn = r.submitBtn;
    if (btn) {
      btn.disabled          = true;
      btn.dataset.origText  = btn.textContent;
      btn.innerHTML         = _spinnerHTML() + ' পোস্ট হচ্ছে…';
    }

    /* User info */
    const user     = window._currentUser;
    const uid      = user?.uid ?? 'anonymous';
    const name     = user
      ? (user.displayName || user.email?.split('@')[0] || 'ব্যবহারকারী')
      : 'আপনি';
    const initial  = name.charAt(0).toUpperCase();
    const audience = r.audienceSelect?.value ?? 'public';

    try {
      /* ── Upload images to Storage (if any) ── */
      const imageURLs = await _uploadImages(uid);

      /* ── Build Firestore document ── */
      const postData = {
        authorId    : uid,
        authorName  : name,
        content     : content,
        images      : imageURLs,
        audience    : audience,
        likesCount  : 0,
        commentsCount: 0,
        createdAt   : null, // set below with serverTimestamp
      };

      let firestoreId = null;

      if (_db) {
        const { collection, addDoc, serverTimestamp }
          = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

        postData.createdAt = serverTimestamp();
        const docRef  = await addDoc(collection(_db, 'posts'), postData);
        firestoreId   = docRef.id;
      }

      /* ── Optimistic UI — prepend to feed immediately ── */
      const localPost = {
        id          : firestoreId ?? Date.now(),
        author      : name,
        initial     : initial,
        avatarClass : _randomAvatarClass(),
        time        : 'এইমাত্র',
        content     : content,
        images      : imageURLs.length ? imageURLs : state.images.map(i => i.dataURL),
        image       : (imageURLs[0] ?? state.images[0]?.dataURL) ?? null,
        audience    : audience,
        likes       : 0,
        comments    : 0,
        liked       : false,
      };

      if (typeof prependPost === 'function')           prependPost(localPost);
      else if (typeof window._feedAddPost === 'function') window._feedAddPost(content);

      close();
      _showToast('পোস্ট সফলভাবে শেয়ার হয়েছে! 🎉', 'success');

    } catch (err) {
      console.error('[create.js] submit error:', err);
      _showToast('পোস্ট করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      state.isPosting = false;
      if (btn) {
        btn.disabled  = false;
        btn.innerHTML = btn.dataset.origText || 'পোস্ট করুন';
      }
    }
  }

  /* ═══════════════════════════════════════════════════════════
     KEYBOARD SHORTCUTS
  ═══════════════════════════════════════════════════════════ */
  function _bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (!state.isOpen) return;

      /* Escape → close */
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }

      /* Ctrl / Cmd + Enter → submit */
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════
     TOAST NOTIFICATION
  ═══════════════════════════════════════════════════════════ */
  function _showToast(msg, type = 'info') {
    document.getElementById('create-toast')?.remove();

    const icons = { success: '✅', warn: '⚠️', error: '❌', info: 'ℹ️' };

    const toast = document.createElement('div');
    toast.id    = 'create-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.className = `create-toast create-toast--${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] ?? 'ℹ️'}</span>
                       <span class="toast-msg">${_escapeHTML(msg)}</span>`;

    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('create-toast--visible'));

    setTimeout(() => {
      toast.classList.remove('create-toast--visible');
      setTimeout(() => toast.remove(), 400);
    }, type === 'success' ? 3000 : 2200);
  }

  /* ═══════════════════════════════════════════════════════════
     HELPERS
  ═══════════════════════════════════════════════════════════ */
  function _shake(el) {
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    el.addEventListener('animationend', () => el.classList.remove('shake'), { once: true });
  }

  function _spinnerHTML() {
    return `<svg class="spinner" width="14" height="14" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2.5">
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83
               M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
    </svg>`;
  }

  const _AVATAR_CLASSES = [
    'avatar-grad-1','avatar-grad-2','avatar-grad-3',
    'avatar-grad-4','avatar-grad-5',
  ];
  function _randomAvatarClass() {
    return _AVATAR_CLASSES[Math.floor(Math.random() * _AVATAR_CLASSES.length)];
  }

  function _escapeHTML(str) {
    return String(str)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ═══════════════════════════════════════════════════════════
     INJECT STYLES
  ═══════════════════════════════════════════════════════════ */
  function _injectStyles() {
    if (document.getElementById('create-js-styles')) return;
    const s = document.createElement('style');
    s.id    = 'create-js-styles';
    s.textContent = `
      /* ── Modal sheet animation ── */
      .modal-sheet {
        transform: translateY(40px); opacity: 0;
        transition: transform 0.26s cubic-bezier(0.34,1.56,0.64,1),
                    opacity   0.22s ease;
      }
      .modal-sheet--open    { transform: translateY(0); opacity: 1; }
      .modal-sheet--closing { transform: translateY(40px); opacity: 0; }

      /* ── Character counter ── */
      .char-count       { color:#94a3b8; font-size:12px; font-weight:500; }
      .char-count--warn { color:#f59e0b; }
      .char-count--over { color:#ef4444; font-weight:700; }

      /* ── Character progress bar ── */
      .char-bar {
        height:3px; border-radius:999px; background:#1d4ed8;
        transition:width 0.15s ease, background 0.2s; width:0%;
      }
      .char-bar--warn { background:#f59e0b; }
      .char-bar--over { background:#ef4444; }

      /* ── Multi-image grid ── */
      .img-grid { display:grid; gap:6px; margin-top:10px; }
      .img-grid--1 { grid-template-columns:1fr; }
      .img-grid--2 { grid-template-columns:1fr 1fr; }
      .img-grid--3 { grid-template-columns:1fr 1fr; }
      .img-grid--3 .img-thumb:first-child { grid-column:1 / -1; }
      .img-grid--4 { grid-template-columns:1fr 1fr; }

      .img-thumb {
        position:relative; border-radius:10px; overflow:hidden;
        aspect-ratio:1; background:#e2e8f0;
        animation:fadeInUp 0.22s ease both;
      }
      .img-thumb img { width:100%; height:100%; object-fit:cover; display:block; }

      .img-remove-btn {
        position:absolute; top:5px; right:5px;
        width:22px; height:22px; border-radius:50%;
        background:rgba(0,0,0,0.55); color:white; border:none;
        display:flex; align-items:center; justify-content:center;
        cursor:pointer; transition:background 0.15s; z-index:2;
      }
      .img-remove-btn:hover { background:rgba(239,68,68,0.85); }

      /* ── Submit spinner ── */
      .spinner {
        display:inline-block; vertical-align:middle;
        animation:spinAnim 0.7s linear infinite; margin-right:4px;
      }
      @keyframes spinAnim { to { transform:rotate(360deg); } }

      /* ── Shake validation ── */
      @keyframes shakeFx {
        0%,100% { transform:translateX(0); }
        20%,60% { transform:translateX(-6px); }
        40%,80% { transform:translateX(6px); }
      }
      .shake { animation:shakeFx 0.38s ease; }

      /* ── Toast ── */
      .create-toast {
        position:fixed; bottom:80px; left:50%; z-index:9999;
        transform:translateX(-50%) translateY(20px);
        opacity:0; pointer-events:none;
        display:flex; align-items:center; gap:8px;
        padding:10px 18px; border-radius:999px;
        font-size:13px; font-weight:500; font-family:inherit;
        box-shadow:0 8px 28px rgba(0,0,0,0.16);
        transition:opacity 0.3s ease,
                   transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
        white-space:nowrap; max-width:calc(100vw - 32px);
        background:#1e293b; color:#fff;
      }
      .create-toast--success { background:#166534; color:#dcfce7; }
      .create-toast--warn    { background:#92400e; color:#fef3c7; }
      .create-toast--error   { background:#991b1b; color:#fee2e2; }
      .create-toast--visible { opacity:1; transform:translateX(-50%) translateY(0); }
      .toast-icon { font-size:14px; flex-shrink:0; }

      /* ── Fade-in-up for images ── */
      @keyframes fadeInUp {
        from { opacity:0; transform:translateY(8px); }
        to   { opacity:1; transform:translateY(0); }
      }
    `;
    document.head.appendChild(s);
  }

  /* ═══════════════════════════════════════════════════════════
     INIT
  ═══════════════════════════════════════════════════════════ */
  _injectStyles();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      const ta = document.getElementById('postContent');
      if (ta) ta.addEventListener('input', _onTextInput);
    });
  } else {
    const ta = document.getElementById('postContent');
    if (ta) ta.addEventListener('input', _onTextInput);
  }

  _bindKeyboard();

  /* ── Public API ── */
  return {
    open,
    close,
    submit,
    handleImageInput,
    previewImage,   // legacy
    removeImage,    // legacy
    showToast : _showToast,

    /* Called by Firebase module block below */
    _setDb(db)           { _db      = db; },
    _setStorage(storage) { _storage = storage; },
  };

})();

/* ─────────────────────────────────────────────────────────────
   Global shims — Feed.html calls these directly from HTML
───────────────────────────────────────────────────────────────*/
function openCreatePost()    { CREATE.open(); }
function closeCreatePost()   { CREATE.close(); }
function submitPost()        { CREATE.submit(); }
function previewImage(input) { CREATE.handleImageInput(input); }
function removeImage()       { CREATE.removeImage(); }

/* ═══════════════════════════════════════════════════════════════
   FIREBASE MODULE — Feed.html এর মতো same pattern
   Firestore + Storage inject করে CREATE module এ
═══════════════════════════════════════════════════════════════ */
(async () => {
  try {
    const { db, storage } = await import('./firebaseconfig.js');
    const { auth }        = await import('./firebaseconfig.js');
    const { onAuthStateChanged }
      = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');

    /* db সবসময় দরকার */
    if (db)      CREATE._setDb(db);

    /* storage optional — firebaseconfig.js তে না থাকলেও চলবে */
    if (storage) CREATE._setStorage(storage);

    /* Auth state — user ready হলে modal avatar আপডেট */
    onAuthStateChanged(auth, (user) => {
      if (!user) return;
      window._currentUser = user;

      const name    = user.displayName || user.email?.split('@')[0] || 'ব্যবহারকারী';
      const initial = name.charAt(0).toUpperCase();

      const avatarEl = document.getElementById('modalAvatar');
      const nameEl   = document.getElementById('modalUserName');
      if (avatarEl) avatarEl.textContent = initial;
      if (nameEl)   nameEl.textContent   = name;
    });

  } catch (e) {
    console.warn('[create.js] Firebase load failed, offline mode:', e.message);
    /* Firebase ছাড়াও কাজ করবে — শুধু Firestore save হবে না */
  }
})();
