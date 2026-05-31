/* ════════════════════════════════════════════════════
   Messages.js  —  Messages / Chat section
   ✅ v1: Typing Indicator, Timestamp, Status, Emoji Picker, Enter Send
   ✅ v2: Message Reactions, Reply-to-Message, Image/File Send, Online Status Header
   ✅ v3: Firebase Firestore real-time chat — same pattern as Feed.html
          • Real messages send/receive from Firestore
          • Real-time onSnapshot listener per chat thread
          • Firestore থেকে thread list (users collection)
          • Offline fallback — Firebase ছাড়াও কাজ করে
   Depends on: Feed.html SPA structure + firebaseconfig.js
════════════════════════════════════════════════════ */

const Messages = (() => {

  /* ══════════════════════════════
     STATE
  ══════════════════════════════ */
  let _activeThread    = null;
  let _chatHistory     = {};
  let _initialized     = false;
  let _emojiOpen       = false;
  let _replyingTo      = null;
  let _longPressTimer  = null;
  let _unsubChat       = null;   // Firestore real-time listener cleanup
  let _currentUid      = null;   // logged-in user uid

  /* ── Firebase refs (set by module block) ── */
  let _db = null;

  /* ══════════════════════════════
     CONSTANTS
  ══════════════════════════════ */
  const REACTION_EMOJIS = ['❤️','😂','😮','😢','👏','🔥','👍','😍'];

  const EMOJIS = [
    '😀','😂','😍','😎','😢','😡','👍','👎','❤️','🔥',
    '🎉','🙏','😊','🤔','😴','🥳','😇','🤣','💯','✨',
    '😅','🤗','😬','🥺','😏','😤','🤩','😭','🫶','💪',
    '👋','🤝','✌️','👀','💀','🫠','🤯','😈','🎯','🚀',
  ];

  const ALLOWED_TYPES = ['image/jpeg','image/png','image/gif','image/webp','application/pdf','text/plain'];
  const MAX_FILE_MB   = 10;

  /* ══════════════════════════════
     THREAD DATA (static fallback)
  ══════════════════════════════ */
  const THREADS = [
    { id: 'rina',    initial: 'R', grad: 'avatar-grad-2', name: 'Rina Akter',    lastMsg: 'আপনি কেমন আছেন?',       time: '২ মি',  unread: 2, online: true,  lastSeen: null },
    { id: 'karim',   initial: 'K', grad: 'avatar-grad-3', name: 'Karim Hossain', lastMsg: 'ঠিক আছে, পরে কথা হবে!', time: '১৫ মি', unread: 0, online: true,  lastSeen: null },
    { id: 'sumaiya', initial: 'S', grad: 'avatar-grad-4', name: 'Sumaiya Islam', lastMsg: 'ছবিটা সুন্দর হয়েছে!',   time: '১ ঘ',   unread: 1, online: false, lastSeen: Date.now() - 55 * 60000 },
    { id: 'nadia',   initial: 'N', grad: 'avatar-grad-5', name: 'Nadia Rahman',  lastMsg: 'হ্যাঁ, যাওয়া যাবে।',    time: '৩ ঘ',   unread: 0, online: false, lastSeen: Date.now() - 3  * 3600000 },
    { id: 'arif',    initial: 'A', grad: 'avatar-grad-1', name: 'Arif Hasan',    lastMsg: 'ধন্যবাদ ভাই! 🙏',       time: 'গতকাল', unread: 0, online: false, lastSeen: Date.now() - 20 * 3600000 },
  ];

  /* static fallback messages */
  function _ago(m) { return Date.now() - m * 60000; }
  const DEFAULT_MSGS = {
    rina:    [
      { mine:false, text:'হ্যালো! কেমন আছেন?',  ts:_ago(14), reactions:{}, replyTo:null, file:null },
      { mine:true,  text:'ভালো আছি, আপনি?',     ts:_ago(12), status:'seen', reactions:{'❤️':1}, replyTo:null, file:null },
      { mine:false, text:'আপনি কেমন আছেন?',     ts:_ago(2),  reactions:{}, replyTo:null, file:null },
    ],
    karim:   [
      { mine:true,  text:'কাল কি সময় হবে?',       ts:_ago(20), status:'seen', reactions:{}, replyTo:null, file:null },
      { mine:false, text:'হ্যাঁ হবে।',             ts:_ago(18), reactions:{}, replyTo:null, file:null },
      { mine:false, text:'ঠিক আছে, পরে কথা হবে!', ts:_ago(15), reactions:{'👍':1}, replyTo:null, file:null },
    ],
    sumaiya: [
      { mine:false, text:'এই ছবিটা দেখলেন?',    ts:_ago(70), reactions:{}, replyTo:null, file:null },
      { mine:true,  text:'হ্যাঁ দেখলাম!',        ts:_ago(65), status:'seen', reactions:{}, replyTo:null, file:null },
      { mine:false, text:'ছবিটা সুন্দর হয়েছে!', ts:_ago(60), reactions:{'😍':2}, replyTo:null, file:null },
    ],
    nadia:   [
      { mine:true,  text:'কাল পার্কে যাবেন?',  ts:_ago(185), status:'delivered', reactions:{}, replyTo:null, file:null },
      { mine:false, text:'হ্যাঁ, যাওয়া যাবে।', ts:_ago(180), reactions:{}, replyTo:null, file:null },
    ],
    arif:    [
      { mine:false, text:'ভাই সাহায্য করার জন্য ধন্যবাদ।', ts:_ago(1450), reactions:{}, replyTo:null, file:null },
      { mine:true,  text:'কোনো ব্যাপার না!',                ts:_ago(1445), status:'seen', reactions:{}, replyTo:null, file:null },
      { mine:false, text:'ধন্যবাদ ভাই! 🙏',                ts:_ago(1440), reactions:{'🙏':1}, replyTo:null, file:null },
    ],
  };

  /* ══════════════════════════════
     FIREBASE HELPERS
  ══════════════════════════════ */

  /* Firestore chat document id — always sorted so A-B == B-A */
  function _chatId(uid1, uid2) {
    return [uid1, uid2].sort().join('_');
  }

  /* Firestore থেকে real-time messages listen করো */
  async function _listenFirestoreChat(threadId) {
    if (!_db || !_currentUid) return;

    // Previous listener বন্ধ করো
    if (_unsubChat) { _unsubChat(); _unsubChat = null; }

    try {
      const { collection, query, orderBy, onSnapshot }
        = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

      const chatDocId = _chatId(_currentUid, threadId);
      const msgsRef   = collection(_db, 'chats', chatDocId, 'messages');
      const q         = query(msgsRef, orderBy('ts', 'asc'));

      _unsubChat = onSnapshot(q, snap => {
        if (snap.empty) return; // fallback data থাকবে

        const msgs = [];
        snap.forEach(d => {
          const data = d.data();
          msgs.push({
            id       : d.id,
            mine     : data.senderId === _currentUid,
            text     : data.text     || null,
            ts       : data.ts?.toMillis?.() || Date.now(),
            status   : data.senderId === _currentUid ? (data.status || 'sent') : undefined,
            reactions: data.reactions || {},
            replyTo  : data.replyTo  || null,
            file     : data.file     || null,
          });
        });

        _chatHistory[threadId] = msgs;

        // শুধু active thread এ render করো
        if (_activeThread === threadId) {
          _renderMessages(threadId);
          // সর্বশেষ message thread list এ দেখাও
          const lastMsg = msgs[msgs.length - 1];
          if (lastMsg) {
            const t = THREADS.find(x => x.id === threadId);
            if (t) { t.lastMsg = lastMsg.text || '📎 ফাইল'; t.time = 'এখন'; }
            _renderThreads(THREADS);
          }
        }
      }, err => {
        console.warn('[Messages] Firestore listen error:', err.message);
      });

    } catch (e) {
      console.warn('[Messages] Firebase listen failed:', e.message);
    }
  }

  /* Firestore-এ message save করো */
  async function _saveToFirestore(threadId, msgData) {
    if (!_db || !_currentUid) return;
    try {
      const { collection, addDoc, serverTimestamp }
        = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

      const chatDocId = _chatId(_currentUid, threadId);
      await addDoc(collection(_db, 'chats', chatDocId, 'messages'), {
        senderId  : _currentUid,
        text      : msgData.text     || null,
        file      : msgData.file     || null,
        replyTo   : msgData.replyTo  || null,
        reactions : {},
        status    : 'sent',
        ts        : serverTimestamp(),
      });
    } catch (e) {
      console.warn('[Messages] Firestore save failed:', e.message);
    }
  }

  /* Firestore-এ reaction update করো */
  async function _saveReactionToFirestore(threadId, msgId, reactions) {
    if (!_db || !_currentUid || !msgId) return;
    try {
      const { doc, updateDoc }
        = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

      const chatDocId = _chatId(_currentUid, threadId);
      await updateDoc(doc(_db, 'chats', chatDocId, 'messages', msgId), { reactions });
    } catch (e) {
      console.warn('[Messages] Reaction save failed:', e.message);
    }
  }

  /* Firestore থেকে users load করে THREADS আপডেট করো */
  async function _loadFirestoreUsers() {
    if (!_db || !_currentUid) return;
    try {
      const { collection, getDocs, limit, query }
        = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

      const snap = await getDocs(query(collection(_db, 'users'), limit(20)));
      const GRADS = ['avatar-grad-1','avatar-grad-2','avatar-grad-3','avatar-grad-4','avatar-grad-5'];
      function gradFor(uid) {
        let h = 0;
        for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
        return GRADS[h % GRADS.length];
      }

      // নতুন users THREADS এ যোগ করো (existing গুলো রাখো)
      const existingIds = new Set(THREADS.map(t => t.id));
      snap.forEach(d => {
        if (d.id === _currentUid) return; // নিজেকে বাদ
        if (existingIds.has(d.id)) return; // duplicate বাদ
        const data = d.data();
        const name = data.displayName || data.name || data.email || 'ব্যবহারকারী';
        THREADS.push({
          id      : d.id,
          initial : name.charAt(0).toUpperCase(),
          grad    : gradFor(d.id),
          name    : name,
          lastMsg : 'কথোপকথন শুরু করুন',
          time    : '',
          unread  : 0,
          online  : false,
          lastSeen: null,
          firebaseUser: true,
        });
      });

      _renderThreads(THREADS);
    } catch (e) {
      console.warn('[Messages] Users load failed:', e.message);
    }
  }

  /* ══════════════════════════════
     HELPERS
  ══════════════════════════════ */
  function _formatTime(ts) {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
  }

  function _lastSeenText(t) {
    if (t.online) return `<span style="color:#22c55e;font-weight:600;">● Online</span>`;
    if (!t.lastSeen) return `<span style="color:#9ca3af;">Last seen recently</span>`;
    const diff = Math.floor((Date.now() - t.lastSeen) / 1000);
    let label;
    if (diff < 3600)       label = `${Math.floor(diff/60)} মিনিট আগে`;
    else if (diff < 86400) label = `${Math.floor(diff/3600)} ঘন্টা আগে`;
    else                   label = `${Math.floor(diff/86400)} দিন আগে`;
    return `<span style="color:#9ca3af;">Last seen ${label}</span>`;
  }

  function _statusIcon(status) {
    if (!status) return '';
    return {
      sent:      `<span title="Sent"      style="color:rgba(255,255,255,0.55);font-size:10px;margin-left:3px;">✓</span>`,
      delivered: `<span title="Delivered" style="color:rgba(255,255,255,0.80);font-size:10px;margin-left:3px;">✓✓</span>`,
      seen:      `<span title="Seen"      style="color:#7dd3fc;font-size:10px;margin-left:3px;">👁</span>`,
    }[status] || '';
  }

  function _reactionBar(reactions, msgIndex) {
    const entries = Object.entries(reactions).filter(([,c]) => c > 0);
    if (!entries.length) return '';
    return `
      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;">
        ${entries.map(([emoji, count]) => `
          <button onclick="Messages.toggleReaction(${msgIndex},'${emoji}')" style="
            background:rgba(0,0,0,0.06);border:1px solid rgba(0,0,0,0.10);
            border-radius:20px;padding:2px 7px;font-size:12px;cursor:pointer;
            display:flex;align-items:center;gap:3px;line-height:1.4;transition:background 0.15s;
          " onmouseover="this.style.background='rgba(0,0,0,0.12)'"
             onmouseout="this.style.background='rgba(0,0,0,0.06)'"
          >${emoji} <span style="font-size:10px;color:#555;">${count}</span></button>
        `).join('')}
      </div>
    `;
  }

  function _filePreview(file) {
    if (!file) return '';
    if (file.type && file.type.startsWith('image/')) {
      return `
        <img src="${file.dataUrl}" alt="${file.name}"
          style="max-width:220px;max-height:180px;border-radius:10px;display:block;margin-bottom:4px;cursor:pointer;"
          onclick="Messages._openImagePreview('${file.dataUrl}')"
        >
      `;
    }
    const icon = file.type === 'application/pdf' ? '📄' : '📎';
    const kb = ((file.size || 0) / 1024).toFixed(1);
    return `
      <div style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,0.15);
        border-radius:10px;padding:8px 12px;margin-bottom:4px;max-width:220px;">
        <span style="font-size:22px;">${icon}</span>
        <div style="min-width:0;">
          <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px;">${file.name}</div>
          <div style="font-size:10px;opacity:0.7;">${kb} KB</div>
        </div>
      </div>
    `;
  }

  /* ══════════════════════════════
     INJECT GLOBAL STYLES (once)
  ══════════════════════════════ */
  function _injectStyles() {
    if (document.getElementById('messages-styles')) return;
    const s = document.createElement('style');
    s.id = 'messages-styles';
    s.textContent = `
      @keyframes typingBounce {
        0%,60%,100% { transform:translateY(0);   opacity:.4; }
        30%          { transform:translateY(-5px); opacity:1;  }
      }
      @keyframes reactionPop {
        0%   { transform:scale(0.5); opacity:0; }
        70%  { transform:scale(1.2); opacity:1; }
        100% { transform:scale(1);   opacity:1; }
      }
      .msg-reaction-menu {
        position:absolute; z-index:200;
        background:#fff; border:1px solid #e5e7eb;
        border-radius:30px; padding:6px 10px;
        box-shadow:0 6px 24px rgba(0,0,0,0.13);
        display:flex; gap:4px;
        animation:reactionPop 0.2s ease;
      }
      .msg-reaction-menu button {
        background:none;border:none;cursor:pointer;
        font-size:22px;padding:3px;border-radius:50%;
        transition:transform 0.15s;line-height:1;
      }
      .msg-reaction-menu button:hover { transform:scale(1.35); }
      .reply-bar {
        display:flex;align-items:center;gap:8px;
        padding:8px 12px;
        background:#f9fafb;
        border-top:1px solid #e5e7eb;
        border-bottom:1px solid #e5e7eb;
        font-size:12px;
      }
      .reply-bar-content {
        flex:1;min-width:0;
        border-left:3px solid #6c63ff;
        padding-left:8px;line-height:1.4;
      }
      .img-lightbox {
        position:fixed;inset:0;z-index:9999;
        background:rgba(0,0,0,0.9);
        display:flex;align-items:center;justify-content:center;
        cursor:zoom-out;
      }
      .img-lightbox img { max-width:90vw;max-height:90vh;border-radius:8px; }
    `;
    document.head.appendChild(s);
  }

  /* ══════════════════════════════
     RENDER — THREAD LIST
  ══════════════════════════════ */
  function _renderThreads(threads) {
    const el = document.getElementById('messageThreads');
    if (!el) return;
    if (!threads.length) {
      el.innerHTML = `<div class="px-4 py-8 text-center text-[13px] text-[#64748b]">কোনো কথোপকথন নেই</div>`;
      return;
    }
    el.innerHTML = threads.map(t => `
      <div class="flex items-center gap-3 px-4 py-3.5 hover:bg-[#f1f5f9] transition-colors cursor-pointer border-b border-[#e2e8f0] last:border-0"
           onclick="Messages.openChat('${t.id}')">
        <div class="relative shrink-0">
          <div class="${t.grad} w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-[15px]">${t.initial}</div>
          ${t.online ? '<span class="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white"></span>' : ''}
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between">
            <p class="font-semibold text-[14px] text-[#0f172a] font-rajdhani">${t.name}</p>
            <span class="text-[11px] text-[#64748b] shrink-0 ml-2">${t.time}</span>
          </div>
          <p class="text-[12px] text-[#64748b] truncate mt-0.5">${t.lastMsg}</p>
        </div>
        ${t.unread > 0 ? `<span class="shrink-0 w-5 h-5 bg-[#1d4ed8] rounded-full flex items-center justify-center text-white text-[10px] font-bold">${t.unread}</span>` : ''}
      </div>
    `).join('');
  }

  /* ══════════════════════════════
     RENDER — CHAT BUBBLES
  ══════════════════════════════ */
  function _renderMessages(threadId) {
    const msgs = _chatHistory[threadId] || DEFAULT_MSGS[threadId] || [];
    _chatHistory[threadId] = msgs;

    const el = document.getElementById('chatMessages');
    if (!el) return;

    el.innerHTML = msgs.map((m, i) => {
      const isMine  = m.mine;
      const hasFile = !!m.file;
      const hasText = !!m.text;

      return `
        <div class="flex ${isMine ? 'justify-end' : 'justify-start'} fade-in"
             style="animation-delay:${i * 0.03}s;margin-bottom:6px;position:relative;"
             data-msg-index="${i}"
             data-msg-id="${m.id || ''}"
             onmouseenter="Messages._showReactionBtn(${i}, ${isMine})"
             onmouseleave="Messages._hideReactionBtn(${i})"
        >
          <div style="max-width:78%;display:flex;flex-direction:column;align-items:${isMine ? 'flex-end' : 'flex-start'};gap:2px;">

            ${m.replyTo ? `
              <div style="max-width:100%;padding:5px 10px;border-radius:10px;font-size:11px;
                background:${isMine ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)'};
                border-left:3px solid ${isMine ? 'rgba(255,255,255,0.6)' : '#6c63ff'};
                color:${isMine ? 'rgba(255,255,255,0.85)' : '#555'};
                margin-bottom:2px;line-height:1.4;word-break:break-word;">
                <span style="font-weight:600;">${m.replyTo.mine ? 'আপনি' : 'তারা'}:</span>
                ${(m.replyTo.file ? '📎 ' + m.replyTo.file.name : (m.replyTo.text || '')).slice(0, 60)}
              </div>
            ` : ''}

            <div class="${isMine
                ? 'bg-[#1d4ed8] text-white rounded-br-sm'
                : 'bg-white border border-[#e2e8f0] text-[#0f172a] rounded-bl-sm shadow-[0_2px_12px_rgba(0,0,0,0.06)]'}"
              style="padding:${hasFile && !hasText ? '4px' : '10px 14px'};
                border-radius:18px;font-size:13px;line-height:1.5;
                word-break:break-word;position:relative;">
              ${hasFile ? _filePreview(m.file) : ''}
              ${hasText ? `<span>${m.text}</span>` : ''}
            </div>

            <div style="display:flex;align-items:center;gap:3px;padding:0 4px;flex-wrap:wrap;">
              <span style="font-size:10px;color:#9ca3af;">${_formatTime(m.ts)}</span>
              ${isMine ? _statusIcon(m.status) : ''}
            </div>
            ${_reactionBar(m.reactions || {}, i)}
          </div>

          <!-- Hover reaction button -->
          <div id="react-btn-${i}" style="display:none;position:absolute;
            ${isMine ? 'left:-36px' : 'right:-36px'};top:50%;transform:translateY(-50%);">
            <button onclick="Messages._openReactionMenu(event,${i})" style="
              background:#f3f4f6;border:none;cursor:pointer;
              font-size:18px;padding:4px;border-radius:50%;
              transition:background 0.15s;line-height:1;"
              onmouseover="this.style.background='#e5e7eb'"
              onmouseout="this.style.background='#f3f4f6'"
            >🙂</button>
          </div>
        </div>
      `;
    }).join('');

    // Mobile long-press for reactions
    el.querySelectorAll('[data-msg-index]').forEach(row => {
      const idx = parseInt(row.dataset.msgIndex, 10);
      row.addEventListener('touchstart', () => {
        _longPressTimer = setTimeout(() => _openReactionMenuMobile(idx), 600);
      }, { passive: true });
      row.addEventListener('touchend',  () => clearTimeout(_longPressTimer), { passive: true });
      row.addEventListener('touchmove', () => clearTimeout(_longPressTimer), { passive: true });
    });

    el.scrollTop = el.scrollHeight;
  }

  /* ══════════════════════════════
     REACTION MENU
  ══════════════════════════════ */
  function _removeReactionMenu() {
    document.querySelectorAll('.msg-reaction-menu').forEach(m => m.remove());
  }

  function _buildReactionMenuHTML(msgIndex) {
    return REACTION_EMOJIS.map(e =>
      `<button onclick="Messages.toggleReaction(${msgIndex},'${e}');Messages._removeMenu()" title="${e}">${e}</button>`
    ).join('');
  }

  function _showReactionBtn(i) {
    const btn = document.getElementById(`react-btn-${i}`);
    if (btn) btn.style.display = 'block';
  }
  function _hideReactionBtn(i) {
    const btn = document.getElementById(`react-btn-${i}`);
    if (btn) btn.style.display = 'none';
  }

  function _openReactionMenu(e, msgIndex) {
    e.stopPropagation();
    _removeReactionMenu();
    const menu = document.createElement('div');
    menu.className = 'msg-reaction-menu';
    menu.innerHTML = _buildReactionMenuHTML(msgIndex);
    const rect = e.currentTarget.getBoundingClientRect();
    menu.style.top  = `${rect.top + window.scrollY - 56}px`;
    menu.style.left = `${Math.max(8, rect.left - 80)}px`;
    document.body.appendChild(menu);
    setTimeout(() => {
      document.addEventListener('click', _removeReactionMenu, { once: true });
    }, 0);
  }

  function _openReactionMenuMobile(msgIndex) {
    _removeReactionMenu();
    const menu = document.createElement('div');
    menu.className = 'msg-reaction-menu';
    menu.style.cssText += ';position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);';
    menu.innerHTML = _buildReactionMenuHTML(msgIndex);
    document.body.appendChild(menu);
    setTimeout(() => {
      document.addEventListener('click', _removeReactionMenu, { once: true });
    }, 0);
  }

  /* ══════════════════════════════
     REPLY BAR
  ══════════════════════════════ */
  function _showReplyBar(msg, index) {
    _replyingTo = { ...msg, index };
    let bar = document.getElementById('reply-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'reply-bar';
      bar.className = 'reply-bar';
      const wrapper = document.getElementById('chat-input-wrapper');
      wrapper?.parentElement?.insertBefore(bar, wrapper);
    }
    const preview = msg.file ? `📎 ${msg.file.name}` : (msg.text || '').slice(0, 70);
    bar.innerHTML = `
      <div class="reply-bar-content">
        <span style="font-weight:600;color:#6c63ff;">${msg.mine ? 'আপনি' : 'তারা'}</span><br>
        <span style="color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;max-width:240px;">${preview}</span>
      </div>
      <button onclick="Messages.cancelReply()" style="background:none;border:none;cursor:pointer;font-size:18px;color:#9ca3af;padding:2px;line-height:1;">✕</button>
    `;
    document.getElementById('chatInput')?.focus();
  }

  function _hideReplyBar() {
    _replyingTo = null;
    document.getElementById('reply-bar')?.remove();
  }

  /* ══════════════════════════════
     TYPING INDICATOR
  ══════════════════════════════ */
  function _showTyping() {
    const el = document.getElementById('chatMessages');
    if (!el) return;
    _hideTyping();
    const ind = document.createElement('div');
    ind.id = 'typing-indicator';
    ind.className = 'flex justify-start fade-in';
    ind.style.marginBottom = '8px';
    ind.innerHTML = `
      <div style="background:#fff;border:1px solid #e5e7eb;
        border-radius:18px;border-bottom-left-radius:4px;
        padding:10px 16px;box-shadow:0 1px 3px rgba(0,0,0,0.08);
        display:flex;align-items:center;gap:5px;">
        <span style="font-size:11px;color:#9ca3af;margin-right:4px;">টাইপ করছে</span>
        ${[0,150,300].map(d =>
          `<span style="width:6px;height:6px;background:#9ca3af;border-radius:50%;display:inline-block;
          animation:typingBounce 1s ${d}ms infinite ease-in-out;"></span>`
        ).join('')}
      </div>
    `;
    el.appendChild(ind);
    el.scrollTop = el.scrollHeight;
  }
  function _hideTyping() { document.getElementById('typing-indicator')?.remove(); }

  /* ══════════════════════════════
     EMOJI PICKER
  ══════════════════════════════ */
  function _buildEmojiPicker() {
    if (document.getElementById('emoji-picker')) return;
    const picker = document.createElement('div');
    picker.id = 'emoji-picker';
    picker.style.cssText = `
      display:none;position:absolute;bottom:calc(100% + 8px);left:0;right:0;
      background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:12px;
      box-shadow:0 8px 32px rgba(0,0,0,0.12);z-index:100;
    `;
    picker.innerHTML = `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px;">
      ${EMOJIS.map(e => `
        <button onclick="Messages.insertEmoji('${e}')"
          style="background:none;border:none;cursor:pointer;font-size:20px;
                 padding:5px;border-radius:8px;transition:background 0.15s;line-height:1;"
          onmouseover="this.style.background='#f3f4f6'"
          onmouseout="this.style.background='none'"
        >${e}</button>`).join('')}
    </div>`;
    const wrapper = document.getElementById('chat-input-wrapper');
    if (wrapper) { wrapper.style.position = 'relative'; wrapper.appendChild(picker); }
  }
  function _toggleEmojiPicker() {
    _emojiOpen = !_emojiOpen;
    const p = document.getElementById('emoji-picker');
    if (p) p.style.display = _emojiOpen ? 'block' : 'none';
  }
  function _closeEmojiPicker() {
    _emojiOpen = false;
    const p = document.getElementById('emoji-picker');
    if (p) p.style.display = 'none';
  }

  /* ══════════════════════════════
     HEADER — online status
  ══════════════════════════════ */
  function _updateHeader(t) {
    const avatarEl = document.getElementById('chatAvatar');
    const nameEl   = document.getElementById('chatName');
    if (avatarEl) {
      avatarEl.textContent = t.initial;
      avatarEl.className   = `w-9 h-9 rounded-full ${t.grad} flex items-center justify-center text-white text-[13px] font-bold shrink-0`;
    }
    if (nameEl) nameEl.textContent = t.name;

    let statusEl = document.getElementById('chatStatus');
    if (!statusEl && nameEl?.parentElement) {
      statusEl = document.createElement('p');
      statusEl.id = 'chatStatus';
      statusEl.style.cssText = 'font-size:11px;margin:1px 0 0;line-height:1;';
      nameEl.parentElement.appendChild(statusEl);
    }
    if (statusEl) statusEl.innerHTML = _lastSeenText(t);
  }

  /* ══════════════════════════════
     FILE ATTACHMENT
  ══════════════════════════════ */
  function _buildFileInput() {
    if (document.getElementById('msg-file-input')) return;
    const fi = document.createElement('input');
    fi.type   = 'file';
    fi.id     = 'msg-file-input';
    fi.accept = 'image/*,.pdf,.txt';
    fi.style.display = 'none';
    fi.addEventListener('change', _onFileSelected);
    document.body.appendChild(fi);
  }

  function _onFileSelected(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';

    if (!ALLOWED_TYPES.includes(file.type)) {
      alert('এই ধরনের ফাইল সাপোর্ট করে না। (ছবি, PDF বা TXT পাঠান)');
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      alert(`ফাইল ${MAX_FILE_MB}MB এর বেশি হতে পারবে না।`);
      return;
    }

    const reader = new FileReader();
    reader.onload = ev => {
      _sendFileMessage({ name: file.name, size: file.size, dataUrl: ev.target.result, type: file.type });
    };
    reader.readAsDataURL(file);
  }

  function _sendFileMessage(fileObj) {
    if (!_activeThread) return;
    if (!_chatHistory[_activeThread])
      _chatHistory[_activeThread] = [...(DEFAULT_MSGS[_activeThread] || [])];

    const replySnapshot = _replyingTo
      ? { text: _replyingTo.text, mine: _replyingTo.mine, file: _replyingTo.file }
      : null;
    _hideReplyBar();

    const sentIndex = _chatHistory[_activeThread].length;
    const msg = {
      mine: true, text: null, ts: Date.now(),
      status: 'sent', reactions: {}, replyTo: replySnapshot, file: fileObj,
    };
    _chatHistory[_activeThread].push(msg);

    const t = THREADS.find(x => x.id === _activeThread);
    if (t) { t.lastMsg = `📎 ${fileObj.name}`; t.time = 'এখন'; }

    _renderMessages(_activeThread);
    _renderThreads(THREADS);

    // Firestore save (file as dataUrl — production এ Storage use করা উচিত)
    _saveToFirestore(_activeThread, msg);

    setTimeout(() => {
      if (_chatHistory[_activeThread]?.[sentIndex])
        (_chatHistory[_activeThread][sentIndex].status = 'delivered', _renderMessages(_activeThread));
    }, 600);

    // Simulated reply (শুধু static threads এর জন্য)
    if (!THREADS.find(x => x.id === _activeThread)?.firebaseUser) {
      setTimeout(() => { if (_activeThread) _showTyping(); }, 800);
      setTimeout(() => {
        if (!_activeThread) return;
        _hideTyping();
        if (_chatHistory[_activeThread]?.[sentIndex])
          _chatHistory[_activeThread][sentIndex].status = 'seen';
        const replies = ['সুন্দর! 😍','ওহ! 👀','দেখলাম! ✅','👍 পেয়েছি।'];
        _chatHistory[_activeThread].push({
          mine: false,
          text: replies[Math.floor(Math.random() * replies.length)],
          ts: Date.now(), reactions: {}, replyTo: null, file: null,
        });
        _renderMessages(_activeThread);
        _renderThreads(THREADS);
      }, 1800);
    }
  }

  /* ══════════════════════════════
     IMAGE LIGHTBOX
  ══════════════════════════════ */
  function _openImagePreview(src) {
    const lb = document.createElement('div');
    lb.className = 'img-lightbox';
    lb.innerHTML = `<img src="${src}" alt="preview">`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }

  /* ══════════════════════════════
     PUBLIC API
  ══════════════════════════════ */
  return {

    onEnter() {
      _injectStyles();
      if (!_initialized) {
        _renderThreads(THREADS);
        _initialized = true;
        // Firebase users load করো (auth ready হলে)
        if (_currentUid) _loadFirestoreUsers();
      }
    },

    search(q) {
      _renderThreads(
        q ? THREADS.filter(t => t.name.toLowerCase().includes(q.toLowerCase())) : THREADS
      );
    },

    openChat(threadId) {
      _activeThread = threadId;
      const t = THREADS.find(x => x.id === threadId);
      if (!t) return;

      _updateHeader(t);
      _hideReplyBar();
      t.unread = 0;
      _renderThreads(THREADS);

      document.getElementById('chatPanel')?.classList.remove('hidden');

      // Firestore real-time listener চালু করো
      if (_db && _currentUid) {
        _listenFirestoreChat(threadId);
      } else {
        // Static fallback
        _renderMessages(threadId);
      }

      _buildEmojiPicker();
      _buildFileInput();

      document.addEventListener('click', e => {
        if (!e.target.closest('#emoji-picker') && !e.target.closest('#emoji-btn'))
          _closeEmojiPicker();
      }, { capture: true });

      setTimeout(() => document.getElementById('chatInput')?.focus(), 100);
    },

    closeChat() {
      _closeEmojiPicker();
      _hideTyping();
      _hideReplyBar();
      // Firestore listener বন্ধ করো
      if (_unsubChat) { _unsubChat(); _unsubChat = null; }
      document.getElementById('chatPanel')?.classList.add('hidden');
      _activeThread = null;
    },

    toggleEmoji()      { _toggleEmojiPicker(); },
    insertEmoji(emoji) {
      const input = document.getElementById('chatInput');
      if (!input) return;
      const s = input.selectionStart, e = input.selectionEnd;
      input.value = input.value.slice(0, s) + emoji + input.value.slice(e);
      input.selectionStart = input.selectionEnd = s + emoji.length;
      input.focus();
    },

    openFilePicker() { document.getElementById('msg-file-input')?.click(); },

    replyTo(index) {
      const msgs = _chatHistory[_activeThread] || DEFAULT_MSGS[_activeThread] || [];
      if (msgs[index]) _showReplyBar(msgs[index], index);
    },
    cancelReply() { _hideReplyBar(); },

    toggleReaction(msgIndex, emoji) {
      const msgs = _chatHistory[_activeThread] || DEFAULT_MSGS[_activeThread] || [];
      if (!msgs[msgIndex]) return;
      if (!msgs[msgIndex].reactions) msgs[msgIndex].reactions = {};
      const cur = msgs[msgIndex].reactions[emoji] || 0;
      msgs[msgIndex].reactions[emoji] = cur > 0 ? 0 : 1;
      _chatHistory[_activeThread] = msgs;
      _renderMessages(_activeThread);
      // Firestore sync
      _saveReactionToFirestore(_activeThread, msgs[msgIndex].id, msgs[msgIndex].reactions);
    },

    _showReactionBtn  : _showReactionBtn,
    _hideReactionBtn  : _hideReactionBtn,
    _openReactionMenu : _openReactionMenu,
    _removeMenu       : _removeReactionMenu,
    _openImagePreview : _openImagePreview,

    handleKey(e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.sendMsg(); }
    },

    sendMsg() {
      if (!_activeThread) return;
      const input = document.getElementById('chatInput');
      const text  = (input?.value ?? '').trim();
      if (!text) return;

      _closeEmojiPicker();
      if (!_chatHistory[_activeThread])
        _chatHistory[_activeThread] = [...(DEFAULT_MSGS[_activeThread] || [])];

      const replySnapshot = _replyingTo
        ? { text: _replyingTo.text, mine: _replyingTo.mine, file: _replyingTo.file }
        : null;
      _hideReplyBar();

      const sentIndex = _chatHistory[_activeThread].length;
      const msg = {
        mine: true, text, ts: Date.now(),
        status: 'sent', reactions: {}, replyTo: replySnapshot, file: null,
      };
      _chatHistory[_activeThread].push(msg);

      const t = THREADS.find(x => x.id === _activeThread);
      if (t) { t.lastMsg = text; t.time = 'এখন'; }
      if (input) input.value = '';
      _renderMessages(_activeThread);
      _renderThreads(THREADS);

      // Firestore-এ save করো
      _saveToFirestore(_activeThread, msg);

      setTimeout(() => {
        if (_chatHistory[_activeThread]?.[sentIndex])
          (_chatHistory[_activeThread][sentIndex].status = 'delivered', _renderMessages(_activeThread));
      }, 600);

      // Simulated auto-reply (শুধু static fallback threads এর জন্য)
      if (!t?.firebaseUser) {
        setTimeout(() => { if (_activeThread) _showTyping(); }, 800);
        setTimeout(() => {
          if (!_activeThread) return;
          _hideTyping();
          if (_chatHistory[_activeThread]?.[sentIndex])
            _chatHistory[_activeThread][sentIndex].status = 'seen';
          const replies = ['😊 বুঝলাম!','ঠিক আছে!','হ্যাঁ বুঝলাম।','দারুণ!','আচ্ছা।','👍 ওকে!','হুম, ঠিকই।'];
          const reply = replies[Math.floor(Math.random() * replies.length)];
          _chatHistory[_activeThread].push({
            mine: false, text: reply, ts: Date.now(),
            reactions: {}, replyTo: null, file: null,
          });
          const thread = THREADS.find(x => x.id === _activeThread);
          if (thread) { thread.lastMsg = reply; thread.time = 'এখন'; }
          _renderMessages(_activeThread);
          _renderThreads(THREADS);
        }, 1800);
      }
    },

    /* ── Firebase module থেকে set হয় ── */
    _setDb(db)   { _db = db; },
    _setUid(uid) {
      _currentUid = uid;
      // Auth ready হলে Firebase users load করো
      if (_initialized) _loadFirestoreUsers();
    },
  };

})();

window.Messages = Messages;

/* ════════════════════════════════════════════════════
   FIREBASE MODULE — Feed.html এর মতো same pattern
════════════════════════════════════════════════════ */
(async () => {
  try {
    const { db, auth } = await import('./firebaseconfig.js');
    const { onAuthStateChanged }
      = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');

    if (db) Messages._setDb(db);

    onAuthStateChanged(auth, user => {
      if (!user) return;
      window._currentUser = user;
      Messages._setUid(user.uid);
    });

  } catch (e) {
    console.warn('[Messages] Firebase load failed, offline mode:', e.message);
  }
})();

/*
  Firestore rules (chats collection):
  match /chats/{chatId}/messages/{msgId} {
    allow read, write: if request.auth != null
      && chatId.split('_').hasAny([request.auth.uid]);
  }
*/
