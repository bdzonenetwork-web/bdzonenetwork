/* ════════════════════════════════════════════════════
   Profile.js  —  Profile section (v3 — Firebase Full)
   ✅ 1. Bio inline edit → Firestore-এ save
   ✅ 2. Cover photo & avatar → ImgBB upload + Firestore URL save
   ✅ 3. Saved posts tab (reads from post.js savedPosts set)
   ✅ 4. Liked tab — real liked posts from SAMPLE_POSTS
   ✅ 5. Media grid — real images from posts
   ✅ 6. Follow/Unfollow button (other user view)
   ✅ 7. Empty state for Posts tab
   ✅ 8. Profile share button (copy link)
   ✅ 9. Firebase Auth — real name, email, photoURL
   ✅ 10. Firestore — bio, followers, following load & save
   ✅ 11. ImgBB — avatar & cover upload (URL saved in Firestore)
   Depends on: Feed.html SPA structure + post.js + firebaseconfig.js
════════════════════════════════════════════════════ */

/* ── Firebase refs — module block এ set হবে (Feed.html এর মতো pattern) ── */
let auth, db, IMGBB_API_KEY;
let onAuthStateChanged, updateProfile;
let doc, getDoc, setDoc, updateDoc, onSnapshot, increment;

/* ══════════════════════════════════════════════
   ImgBB Upload Helper
   ফাইল নিয়ে ImgBB-তে আপলোড করে URL ফেরত দেয়
══════════════════════════════════════════════ */
async function _uploadToImgBB(file) {
  // Bug fix: API key ready না থাকলে early throw
  if (!IMGBB_API_KEY) throw new Error('ImgBB API key নেই — firebaseconfig.js এ IMGBB_API_KEY export করুন');

  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(
    `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
    { method: 'POST', body: formData }
  );
  if (!res.ok) throw new Error(`ImgBB HTTP error: ${res.status}`);

  const json = await res.json();
  if (!json.success) throw new Error('ImgBB upload failed: ' + (json.error?.message || 'unknown'));

  return json.data.url; // permanent direct image URL
}

const Profile = (() => {

  /* ── State ── */
  let _currentTab   = 'posts';
  let _user         = null;           // Firebase Auth user object
  let _userData     = {};             // Firestore user document data
  let _stats        = { posts: 0, followers: 0, following: 0 };
  let _isOwnProfile = true;
  let _isFollowing  = false;
  let _bio          = 'BD Zone Network-এ স্বাগতম 🇧🇩';
  let _unsubscribe  = null;           // Firestore real-time listener cleanup

  /* ── Saved posts state (syncs with post.js) ── */
  function _getSavedPosts() {
    const savedIds = window._savedPostIds;
    if (!savedIds || !savedIds.size) return [];
    return SAMPLE_POSTS.filter(p => savedIds.has(p.id));
  }

  /* ── Liked posts state ── */
  function _getLikedPosts() {
    return SAMPLE_POSTS.filter(p => p.liked);
  }

  /* ── Sample post data (replace with Firestore posts collection) ── */
  const SAMPLE_POSTS = [
    {
      id: 2001,
      author: '', initial: '', avatarClass: 'avatar-grad-1',
      time: '২ ঘন্টা আগে',
      content: 'আজকে সন্ধ্যায় ঢাকার রাস্তায় হাঁটতে হাঁটতে এই চিন্তা মাথায় এলো — জীবনটা অনেক বড়, কিন্তু সময়টা অনেক ছোট। প্রতিটা মুহূর্তকে কাজে লাগাতে হবে। 💭',
      image: null, likes: 24, comments: 5, liked: false, saved: false,
    },
    {
      id: 2002,
      author: '', initial: '', avatarClass: 'avatar-grad-1',
      time: 'গতকাল',
      content: 'জীবনটা আসলে অনেক সুন্দর, শুধু একটু থেমে দেখতে হয়। 🌿',
      image: null, likes: 47, comments: 12, liked: false, saved: false,
    },
    {
      id: 2003,
      author: '', initial: '', avatarClass: 'avatar-grad-1',
      time: '৩ দিন আগে',
      content: 'বৃষ্টির দিনে চা আর বই — এর চেয়ে ভালো কম্বো আর নেই! ☕📚',
      image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&q=80',
      likes: 89, comments: 21, liked: true, saved: true,
    },
  ];

  const GRAD_COLORS = [
    'linear-gradient(135deg,#667eea,#764ba2)',
    'linear-gradient(135deg,#f093fb,#f5576c)',
    'linear-gradient(135deg,#4facfe,#00f2fe)',
    'linear-gradient(135deg,#43e97b,#38f9d7)',
    'linear-gradient(135deg,#fa709a,#fee140)',
    'linear-gradient(135deg,#1d4ed8,#7c3aed)',
  ];

  /* ── Other users data ── */
  const OTHER_USERS = {
    rina: {
      id: 'rina', name: 'Rina Akter', initial: 'R', grad: 'avatar-grad-2',
      bio: 'ফটোগ্রাফি ❤️ ঢাকা থেকে। জীবনের সুন্দর মুহূর্তগুলো ক্যামেরায় ধরে রাখি।',
      location: 'ঢাকা, বাংলাদেশ', stats: { posts: 47, followers: 320, following: 185 },
      coverGrad: 'linear-gradient(135deg,#f093fb,#f5576c)',
      posts: [
        { id: 'r1', time: '২ ঘন্টা আগে', content: 'আজকে ঢাকার রাস্তায় অসাধারণ একটা সূর্যাস্ত দেখলাম! 🌇 #ঢাকা #ফটোগ্রাফি', likes: 47, comments: 8, liked: false, saved: false, image: null },
        { id: 'r2', time: '৩ দিন আগে', content: 'প্রেম মানে শুধু ভালোবাসা নয়, প্রেম মানে বোঝাবুঝি। 💕 #প্রেম', likes: 302, comments: 34, liked: false, saved: false, image: null },
      ],
    },
    karim: {
      id: 'karim', name: 'Karim Hossain', initial: 'K', grad: 'avatar-grad-3',
      bio: 'ক্রিকেট পাগল 🏏 চট্টগ্রাম থেকে। বাংলাদেশ ক্রিকেটের #১ ভক্ত!',
      location: 'চট্টগ্রাম, বাংলাদেশ', stats: { posts: 83, followers: 1200, following: 430 },
      coverGrad: 'linear-gradient(135deg,#4facfe,#00f2fe)',
      posts: [
        { id: 'k1', time: '৫ ঘন্টা আগে', content: 'বাংলাদেশ ক্রিকেট দলকে অভিনন্দন! 🏆 আজকের ম্যাচটা অসাধারণ ছিল। #ক্রিকেট', likes: 134, comments: 22, liked: false, saved: false, image: null },
        { id: 'k2', time: '৩ দিন আগে', content: 'চট্টগ্রামের সমুদ্র সৈকতে সন্ধ্যার ছবি। মন জুড়িয়ে গেল! 🌊', likes: 156, comments: 18, liked: false, saved: false, image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&q=80' },
      ],
    },
    sumaiya: {
      id: 'sumaiya', name: 'Sumaiya Islam', initial: 'S', grad: 'avatar-grad-4',
      bio: 'প্রকৃতি প্রেমী 🌿 সিলেট থেকে। চা বাগান আর সবুজে মন ডুবিয়ে রাখি।',
      location: 'সিলেট, বাংলাদেশ', stats: { posts: 62, followers: 880, following: 310 },
      coverGrad: 'linear-gradient(135deg,#43e97b,#38f9d7)',
      posts: [
        { id: 's1', time: '৮ ঘন্টা আগে', content: 'সিলেটের চা বাগানে একটা দুর্দান্ত সকাল! প্রকৃতির কাছে থাকলে মন ভালো হয়। #প্রকৃতি', likes: 88, comments: 14, liked: false, saved: false, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80' },
      ],
    },
    nadia: {
      id: 'nadia', name: 'Nadia Rahman', initial: 'N', grad: 'avatar-grad-5',
      bio: 'রান্না ও ভ্রমণ 🍜✈️ রাজশাহী থেকে। নতুন রেসিপি ট্রাই করতে ভালোবাসি।',
      location: 'রাজশাহী, বাংলাদেশ', stats: { posts: 39, followers: 450, following: 220 },
      coverGrad: 'linear-gradient(135deg,#fa709a,#fee140)',
      posts: [
        { id: 'n1', time: '১ দিন আগে', content: 'আজকে বাসায় বিরিয়ানি রান্না করলাম! রেসিপি চাইলে কমেন্ট করুন। 🍛 #খাবার', likes: 210, comments: 45, liked: false, saved: false, image: null },
      ],
    },
    arif: {
      id: 'arif', name: 'Arif Hasan', initial: 'A', grad: 'avatar-grad-1',
      bio: 'Tech & Code 💻 খুলনা থেকে। Software developer, open-source lover.',
      location: 'খুলনা, বাংলাদেশ', stats: { posts: 55, followers: 670, following: 290 },
      coverGrad: 'linear-gradient(135deg,#667eea,#764ba2)',
      posts: [
        { id: 'a1', time: '১ দিন আগে', content: 'বাংলাদেশে টেক কমিউনিটি দিন দিন বড় হচ্ছে! গর্বিত। 💻 #প্রযুক্তি', likes: 65, comments: 9, liked: false, saved: false, image: null },
      ],
    },
  };

  let _viewingUser = null;

  function _postJsReady() {
    return typeof buildPostHTML === 'function' && typeof toggleLike === 'function';
  }

  /* ══════════════════════════════════════════════
     🔥 FIREBASE: Firestore থেকে user data লোড
  ══════════════════════════════════════════════ */
  async function _loadUserDataFromFirestore(uid) {
    try {
      const userRef  = doc(db, 'users', uid);
      const snapshot = await getDoc(userRef);

      if (snapshot.exists()) {
        _userData = snapshot.data();
        _bio      = _userData.bio || _bio;

        _stats = {
          posts:     _userData.postsCount     || SAMPLE_POSTS.length,
          followers: _userData.followersCount || 0,
          following: _userData.followingCount || 0,
        };
      } else {
        // প্রথমবার — Firestore-এ ডকুমেন্ট তৈরি করো
        const newData = {
          uid,
          name:           _user.displayName || '',
          email:          _user.email       || '',
          photoURL:       _user.photoURL    || '',
          coverURL:       '',
          bio:            _bio,
          postsCount:     SAMPLE_POSTS.length,
          followersCount: 0,
          followingCount: 0,
          createdAt:      new Date().toISOString(),
        };
        await setDoc(userRef, newData);
        _userData = newData;
      }

      _updateStats();
      _applyUserDataToUI();

      // Real-time listener — Firestore পরিবর্তন হলে UI আপডেট
      // Bug fix: onSnapshot ready আছে কি না check করো
      if (_unsubscribe) _unsubscribe();
      if (typeof onSnapshot !== 'function') return;
      _unsubscribe = onSnapshot(userRef, snap => {
        if (!snap.exists() || !_isOwnProfile) return;
        const d = snap.data();
        _stats = {
          posts:     d.postsCount     || _stats.posts,
          followers: d.followersCount || 0,
          following: d.followingCount || 0,
        };
        _updateStats();
      });

    } catch (err) {
      console.error('Firestore user load error:', err);
      // fallback — Auth data দিয়ে দেখাও
      _applyUserDataToUI();
    }
  }

  /* ── Firebase Auth + Firestore data UI-তে apply ── */
  function _applyUserDataToUI() {
    if (!_user) return;

    const displayName = _user.displayName || _userData.name || 'ব্যবহারকারী';
    const email       = _user.email       || _userData.email || '';
    const photoURL    = _user.photoURL    || _userData.photoURL || '';
    const coverURL    = _userData.coverURL || '';

    // নাম
    const nameEl = document.getElementById('profileName');
    if (nameEl) nameEl.textContent = displayName;

    // ইমেইল (যদি কোনো #profileEmail element থাকে)
    const emailEl = document.getElementById('profileEmail');
    if (emailEl) emailEl.textContent = email;

    // Avatar — photoURL থাকলে ছবি, না হলে initial
    const avatarImg     = document.getElementById('profileAvatarImg');
    const avatarInitial = document.getElementById('profileAvatarInitial');
    if (photoURL && avatarImg) {
      avatarImg.src = photoURL;
      avatarImg.classList.remove('hidden');
      if (avatarInitial) avatarInitial.classList.add('hidden');
    } else {
      if (avatarImg) avatarImg.classList.add('hidden');
      if (avatarInitial) {
        avatarInitial.textContent = displayName.charAt(0).toUpperCase();
        avatarInitial.classList.remove('hidden');
      }
    }

    // Cover photo
    const coverEl = document.getElementById('profileCoverImg');
    if (coverEl && coverURL) {
      coverEl.style.backgroundImage    = `url(${coverURL})`;
      coverEl.style.backgroundSize     = 'cover';
      coverEl.style.backgroundPosition = 'center';
    }

    // Bio
    _bio = _userData.bio || _bio;
    const bioEl = document.getElementById('profileBioText');
    if (bioEl) {
      bioEl.innerHTML = `<span class="text-[13px] text-brand-muted cursor-pointer hover:text-brand-text transition-colors" id="bioClickable">${_bio}</span>`;
      const clickable = document.getElementById('bioClickable');
      if (clickable && _isOwnProfile) {
        clickable.addEventListener('click', () => _startBioEdit());
      }
    }
  }

  /* ══════════════════════════════════════════════
     1. BIO INLINE EDIT → Firestore save
  ══════════════════════════════════════════════ */
  function _initBioEdit() {
    const bioEl    = document.getElementById('profileBioText');
    const editBtn  = document.getElementById('editBioBtn');
    if (!bioEl) return;

    _renderBio(bioEl);
    if (editBtn && _isOwnProfile) {
      editBtn.onclick = () => _startBioEdit();
    }
  }

  function _startBioEdit() {
    if (!_isOwnProfile) return;
    const bioEl = document.getElementById('profileBioText');
    if (!bioEl) return;

    // Bug fix: bio এ quote থাকলে HTML ভেঙে যেত — escapeAttr দিয়ে safe করো
    const _safeBio = _bio.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    bioEl.innerHTML = `
      <div class="flex items-center gap-2 mt-1">
        <input
          id="bioInput"
          type="text"
          value="${_safeBio}"
          maxlength="120"
          class="flex-1 text-[13px] border border-blue-400 rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-300 text-brand-text bg-white"
        />
        <button id="bioSaveBtn" class="text-[12px] bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg font-semibold transition-colors">সেভ</button>
        <button id="bioCancelBtn" class="text-[12px] border border-brand-border hover:bg-gray-50 px-3 py-1.5 rounded-lg text-brand-muted transition-colors">বাদ</button>
      </div>
    `;
    const input = document.getElementById('bioInput');
    input.focus(); input.select();

    document.getElementById('bioSaveBtn').addEventListener('click',   () => _saveBio(input.value.trim()));
    document.getElementById('bioCancelBtn').addEventListener('click', () => _renderBio(bioEl));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter')  _saveBio(input.value.trim());
      if (e.key === 'Escape') _renderBio(bioEl);
    });
  }

  async function _saveBio(val) {
    const bioEl = document.getElementById('profileBioText');
    // Bug fix: val === '' হলেও valid — trim করা empty string মানে user bio মুছতে চায়
    if (typeof val === 'string') _bio = val || 'BD Zone Network-এ স্বাগতম 🇧🇩';
    _renderBio(bioEl);

    // Firestore-এ update
    if (_user) {
      try {
        await updateDoc(doc(db, 'users', _user.uid), { bio: _bio });
        _showToast('বায়ো আপডেট হয়েছে ✓');
      } catch (err) {
        console.error('Bio save error:', err);
        _showToast('বায়ো সেভ হয়নি, আবার চেষ্টা করুন');
      }
    }
  }

  function _renderBio(bioEl) {
    if (!bioEl) return;
    bioEl.innerHTML = `
      <span class="text-[13px] text-brand-muted cursor-pointer hover:text-brand-text transition-colors" id="bioClickable">${_bio}</span>
    `;
    const clickable = document.getElementById('bioClickable');
    if (clickable && _isOwnProfile) {
      clickable.addEventListener('click', _startBioEdit);
    }
  }

  /* ══════════════════════════════════════════════
     2. COVER PHOTO & AVATAR → ImgBB Upload + Firestore URL save
  ══════════════════════════════════════════════ */
  function _initPhotoUploads() {
    // Cover photo
    const coverEditBtn = document.getElementById('coverEditBtn');
    const coverInput   = document.getElementById('coverPhotoInput');
    const coverImg     = document.getElementById('profileCoverImg');

    if (coverEditBtn && coverInput) {
      coverEditBtn.onclick = () => coverInput.click();
      // Bug fix: duplicate listener গার্ড
      if (coverInput.dataset.listenerAttached) return;
      coverInput.dataset.listenerAttached = '1';
      coverInput.addEventListener('change', async e => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          alert('শুধু ছবি আপলোড করা যাবে।'); return;
        }
        coverEditBtn.textContent = 'আপলোড হচ্ছে…';
        coverEditBtn.disabled = true;

        try {
          // তাৎক্ষণিক local preview
          const reader = new FileReader();
          reader.onload = ev => {
            if (coverImg) {
              coverImg.style.backgroundImage    = `url(${ev.target.result})`;
              coverImg.style.backgroundSize     = 'cover';
              coverImg.style.backgroundPosition = 'center';
            }
          };
          reader.readAsDataURL(file);

          if (_user) {
            // ImgBB-তে আপলোড করো
            const url = await _uploadToImgBB(file);

            // Firestore-এ URL সেভ করো
            await updateDoc(doc(db, 'users', _user.uid), { coverURL: url });
            _userData.coverURL = url;

            // coverImg-এ permanent URL সেট
            if (coverImg) {
              coverImg.style.backgroundImage    = `url(${url})`;
              coverImg.style.backgroundSize     = 'cover';
              coverImg.style.backgroundPosition = 'center';
            }
            _showToast('কভার ফটো আপডেট হয়েছে ✓');
          }
        } catch (err) {
          console.error('Cover upload error:', err);
          _showToast('আপলোড হয়নি, আবার চেষ্টা করুন');
        } finally {
          coverEditBtn.textContent = '✏️';
          coverEditBtn.disabled = false;
          coverInput.value = '';
        }
      });
    }

    // Avatar
    const avatarEditBtn = document.getElementById('avatarEditBtn');
    const avatarInput   = document.getElementById('avatarPhotoInput');
    const avatarEl      = document.getElementById('profileAvatarImg');
    const avatarInitial = document.getElementById('profileAvatarInitial');

    if (avatarEditBtn && avatarInput) {
      avatarEditBtn.onclick = () => avatarInput.click();
      // Bug fix: duplicate listener গার্ড
      if (avatarInput.dataset.listenerAttached) return;
      avatarInput.dataset.listenerAttached = '1';
      avatarInput.addEventListener('change', async e => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          alert('শুধু ছবি আপলোড করা যাবে।'); return;
        }
        avatarEditBtn.textContent = '…';
        avatarEditBtn.disabled = true;

        try {
          // তাৎক্ষণিক local preview
          const reader = new FileReader();
          reader.onload = ev => {
            if (avatarEl) {
              avatarEl.src = ev.target.result;
              avatarEl.classList.remove('hidden');
            }
            if (avatarInitial) avatarInitial.classList.add('hidden');
          };
          reader.readAsDataURL(file);

          if (_user) {
            // ImgBB-তে আপলোড করো
            const url = await _uploadToImgBB(file);

            // Firebase Auth profile-এ photoURL আপডেট
            await updateProfile(_user, { photoURL: url });

            // Firestore-এ URL সেভ করো
            await updateDoc(doc(db, 'users', _user.uid), { photoURL: url });
            _userData.photoURL = url;

            // permanent URL সেট
            if (avatarEl) avatarEl.src = url;
            _showToast('প্রোফাইল ছবি আপডেট হয়েছে ✓');
          }
        } catch (err) {
          console.error('Avatar upload error:', err);
          _showToast('আপলোড হয়নি, আবার চেষ্টা করুন');
        } finally {
          avatarEditBtn.textContent = '📷';
          avatarEditBtn.disabled = false;
          avatarInput.value = '';
        }
      });
    }
  }

  /* ══════════════════════════════════════════════
     6. FOLLOW / UNFOLLOW BUTTON
  ══════════════════════════════════════════════ */
  function _initFollowBtn() {
    const btn = document.getElementById('profileFollowBtn');
    if (!btn || _isOwnProfile) {
      if (btn) btn.classList.add('hidden');
      return;
    }
    btn.classList.remove('hidden');
    _renderFollowState(btn);

    // Bug fix: listener duplicate বন্ধ করতে cloneNode
    const freshBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(freshBtn, btn);
    freshBtn.addEventListener('click', () => {
      _isFollowing = !_isFollowing;
      _stats.followers += _isFollowing ? 1 : -1;
      _updateStats();
      _renderFollowState(freshBtn);
    });
  }

  function _renderFollowState(btn) {
    if (_isFollowing) {
      btn.textContent = 'আনফলো করুন';
      btn.className   = 'px-5 py-2 rounded-full border border-brand-border text-[13px] font-semibold text-brand-muted hover:bg-red-50 hover:border-red-300 hover:text-red-500 transition-all';
    } else {
      btn.textContent = 'ফলো করুন';
      btn.className   = 'px-5 py-2 rounded-full bg-blue-500 hover:bg-blue-600 text-white text-[13px] font-semibold transition-all shadow-sm';
    }
  }

  /* ══════════════════════════════════════════════
     8. PROFILE SHARE BUTTON
  ══════════════════════════════════════════════ */
  function _initShareBtn() {
    const btn = document.getElementById('profileShareBtn');
    if (!btn) return;

    // Bug fix: duplicate listener গার্ড
    if (btn.dataset.shareAttached) return;
    btn.dataset.shareAttached = '1';
    btn.addEventListener('click', async () => {
      const username  = _user?.displayName || 'user';
      const shareUrl  = `${window.location.origin}${window.location.pathname}#profile/${encodeURIComponent(username)}`;
      const shareData = { title: `${username} — BD Zone Network`, url: shareUrl };

      if (navigator.share && navigator.canShare?.(shareData)) {
        try { await navigator.share(shareData); return; }
        catch (e) { /* fallback */ }
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        _showToast('প্রোফাইল লিংক কপি হয়েছে! 🔗');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        _showToast('প্রোফাইল লিংক কপি হয়েছে! 🔗');
      }
    });
  }

  function _showToast(msg) {
    const existing = document.getElementById('profileToast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'profileToast';
    toast.textContent = msg;
    toast.style.cssText = `
      position:fixed; bottom:80px; left:50%; transform:translateX(-50%);
      background:#1e293b; color:#fff; padding:10px 20px; border-radius:24px;
      font-size:13px; font-family:inherit; z-index:9999;
      box-shadow:0 4px 20px rgba(0,0,0,0.25);
      animation: toastIn .25s ease both;
    `;
    if (!document.getElementById('profileToastStyle')) {
      const s = document.createElement('style');
      s.id = 'profileToastStyle';
      s.textContent = `@keyframes toastIn{from{opacity:0;transform:translateX(-50%) translateY(10px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}`;
      document.head.appendChild(s);
    }
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  /* ══════════════════════════════════════════════
     RENDER HELPERS
  ══════════════════════════════════════════════ */
  function _renderPosts() {
    if (SAMPLE_POSTS.length === 0) {
      return _emptyState('📝', 'এখনো কোনো পোস্ট নেই', 'আপনার প্রথম পোস্ট করুন এবং বন্ধুদের সাথে শেয়ার করুন!');
    }
    const displayName = _user?.displayName || 'আপনি';
    const initial     = displayName.charAt(0).toUpperCase();
    const photoURL    = _user?.photoURL || '';

    if (!_postJsReady()) {
      return SAMPLE_POSTS.map(p => `
        <div class="bg-white border border-brand-border rounded-xl shadow-post mb-3 p-4 post-card">
          <div class="flex items-center gap-3 mb-3">
            ${photoURL
              ? `<img src="${photoURL}" class="w-9 h-9 rounded-full object-cover border border-brand-border shrink-0" alt=""/>`
              : `<div class="avatar-grad-1 w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-[14px] shrink-0">${initial}</div>`
            }
            <div>
              <p class="font-semibold text-[13px] text-brand-text font-rajdhani">${displayName}</p>
              <p class="text-[11px] text-brand-muted">${p.time}</p>
            </div>
          </div>
          <p class="text-[14px] text-brand-text leading-relaxed mb-3">${p.content}</p>
          ${p.image ? `<img src="${p.image}" class="w-full rounded-xl mb-3 max-h-64 object-cover border border-brand-border" alt="">` : ''}
          <div class="flex items-center justify-between text-[12px] text-brand-muted pt-2 border-t border-brand-border">
            <span>${p.time}</span>
            <div class="flex items-center gap-3">
              <span>❤️ ${p.likes}</span>
              <span>💬 ${p.comments}</span>
            </div>
          </div>
        </div>
      `).join('');
    }
    return SAMPLE_POSTS.map(p => buildPostHTML({
      ...p, author: displayName, initial,
      avatarURL: photoURL,
    })).join('');
  }

  function _renderSaved() {
    const saved = _getSavedPosts();
    if (saved.length === 0) {
      return _emptyState('🔖', 'কোনো সেভ করা পোস্ট নেই', 'পোস্টের উপর সেভ বাটন চাপলে এখানে দেখাবে');
    }
    const displayName = _user?.displayName || 'আপনি';
    const initial     = displayName.charAt(0).toUpperCase();
    const photoURL    = _user?.photoURL || '';
    if (!_postJsReady()) {
      return saved.map(p => `
        <div class="bg-white border border-brand-border rounded-xl shadow-post mb-3 p-4 post-card">
          <p class="text-[14px] text-brand-text leading-relaxed mb-3">${p.content}</p>
          <span class="text-[12px] text-brand-muted">${p.time}</span>
        </div>
      `).join('');
    }
    return saved.map(p => buildPostHTML({ ...p, author: displayName, initial, avatarURL: photoURL })).join('');
  }

  function _renderLiked() {
    const liked = _getLikedPosts();
    if (liked.length === 0) {
      return _emptyState('❤️', 'কোনো পছন্দ নেই', 'আপনি যে পোস্টগুলো পছন্দ করবেন এখানে দেখাবে');
    }
    const displayName = _user?.displayName || 'আপনি';
    const initial     = displayName.charAt(0).toUpperCase();
    const photoURL    = _user?.photoURL || '';
    if (!_postJsReady()) {
      return liked.map(p => `
        <div class="bg-white border border-brand-border rounded-xl shadow-post mb-3 p-4 post-card">
          <p class="text-[14px] text-brand-text leading-relaxed mb-3">${p.content}</p>
          <span class="text-[12px] text-brand-muted">${p.time}</span>
        </div>
      `).join('');
    }
    return liked.map(p => buildPostHTML({ ...p, author: displayName, initial, avatarURL: photoURL })).join('');
  }

  function _renderMedia() {
    const imagePosts = SAMPLE_POSTS.filter(p => p.image);
    if (imagePosts.length === 0) {
      return _emptyState('🖼️', 'কোনো মিডিয়া নেই', 'ছবি সহ পোস্ট করলে এখানে দেখাবে');
    }
    const gridItems        = [...imagePosts];
    const placeholderCount = Math.max(0, 9 - gridItems.length);
    return `
      <div class="grid grid-cols-3 gap-2">
        ${gridItems.map((p, i) => `
          <div class="profile-grid-item cursor-pointer overflow-hidden rounded-lg"
               style="background:${GRAD_COLORS[i % GRAD_COLORS.length]}; background-image:url(${p.image}); background-size:cover; background-position:center;"
               title="${p.content.substring(0, 40)}…">
          </div>
        `).join('')}
        ${Array.from({length: placeholderCount}, (_, i) => `
          <div class="profile-grid-item flex items-center justify-center opacity-40 rounded-lg"
               style="background:${GRAD_COLORS[(imagePosts.length + i) % GRAD_COLORS.length]};">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
          </div>
        `).join('')}
      </div>
    `;
  }

  function _emptyState(icon, title, subtitle) {
    return `
      <div class="text-center py-14">
        <div class="text-4xl mb-3">${icon}</div>
        <p class="text-[15px] font-semibold text-brand-text font-rajdhani mb-1">${title}</p>
        <p class="text-[13px] text-brand-muted">${subtitle}</p>
      </div>
    `;
  }

  function _updateStats() {
    const p  = document.getElementById('profilePosts');
    const fl = document.getElementById('profileFollowers');
    const fw = document.getElementById('profileFollowing');
    if (p)  p.textContent  = _stats.posts;
    if (fl) fl.textContent = _stats.followers;
    if (fw) fw.textContent = _stats.following;
  }

  function _initPostsAfterRender(posts) {
    if (!_postJsReady()) return;
    const displayName = _user?.displayName || 'আপনি';
    const initial     = displayName.charAt(0).toUpperCase();
    (posts || SAMPLE_POSTS).forEach(p => {
      const avatarEl = document.getElementById('commentAvatar-' + p.id);
      if (avatarEl) avatarEl.textContent = initial;
    });
  }

  /* ══════════════════════════════════════════════
     VIEW OTHER USER'S PROFILE
  ══════════════════════════════════════════════ */
  function _renderOtherProfile(u) {
    const coverEl = document.getElementById('profileCoverImg');
    if (coverEl) {
      coverEl.style.backgroundImage = '';
      coverEl.style.background = u.coverGrad;
    }

    const avatarEl      = document.getElementById('profileAvatar');
    const avatarInitial = document.getElementById('profileAvatarInitial');
    const avatarImg     = document.getElementById('profileAvatarImg');
    if (avatarEl) {
      avatarEl.className = `${u.grad} w-20 h-20 rounded-full border-4 border-white shadow-md flex items-center justify-center text-white font-bold text-[28px] overflow-hidden`;
    }
    if (avatarInitial) { avatarInitial.textContent = u.initial; avatarInitial.classList.remove('hidden'); }
    if (avatarImg)     { avatarImg.src = ''; avatarImg.classList.add('hidden'); }

    const nameEl = document.getElementById('profileName');
    if (nameEl) nameEl.textContent = u.name;

    // ইমেইল লুকাও — অন্যের ইমেইল দেখা যাবে না
    const emailEl = document.getElementById('profileEmail');
    if (emailEl) emailEl.textContent = '';

    const bioEl = document.getElementById('profileBioText');
    if (bioEl) bioEl.innerHTML = `
      <span class="text-[13px] text-brand-muted">${u.bio}</span>
      <span class="block text-[12px] text-brand-muted mt-0.5">
        <svg style="display:inline;vertical-align:-2px;" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        ${u.location}
      </span>
    `;

    _stats = { ...u.stats };
    _updateStats();

    const ownActions    = document.getElementById('profileOwnActions');
    const followBtn     = document.getElementById('profileFollowBtn');
    const coverEditBtn  = document.getElementById('coverEditBtn');
    const avatarEditBtn = document.getElementById('avatarEditBtn');
    if (ownActions)    ownActions.style.display  = 'none';
    if (coverEditBtn)  coverEditBtn.style.display = 'none';
    if (avatarEditBtn) avatarEditBtn.style.display = 'none';

    if (followBtn) {
      followBtn.classList.remove('hidden');
      _renderFollowState(followBtn);
      const newBtn = followBtn.cloneNode(true);
      followBtn.parentNode.replaceChild(newBtn, followBtn);
      newBtn.addEventListener('click', () => {
        _isFollowing = !_isFollowing;
        _stats.followers += _isFollowing ? 1 : -1;
        _updateStats();
        _renderFollowState(newBtn);
      });
    }

    _currentTab = 'posts';
    document.querySelectorAll('.profile-tab-btn').forEach(b => {
      b.classList.remove('active');
      if (b.getAttribute('onclick')?.includes("'posts'")) b.classList.add('active');
    });

    const content = document.getElementById('profileTabContent');
    if (content) {
      content.innerHTML = u.posts.length === 0
        ? _emptyState('📝', 'কোনো পোস্ট নেই', 'এখনো কোনো পোস্ট করা হয়নি।')
        : u.posts.map(p => `
            <div class="bg-white border border-brand-border rounded-xl shadow-post mb-3 p-4 post-card">
              <div class="flex items-center gap-3 mb-3">
                <div class="${u.grad} w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-[14px] shrink-0">${u.initial}</div>
                <div>
                  <p class="font-semibold text-[13px] text-brand-text font-rajdhani">${u.name}</p>
                  <p class="text-[11px] text-brand-muted">${p.time}</p>
                </div>
              </div>
              <p class="text-[14px] text-brand-text leading-relaxed mb-3">${p.content}</p>
              ${p.image ? `<img src="${p.image}" class="w-full rounded-xl mb-3 max-h-64 object-cover border border-brand-border" alt="">` : ''}
              <div class="flex items-center gap-4 pt-2.5 border-t border-brand-border text-[13px] text-brand-muted">
                <span class="flex items-center gap-1.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                  ${p.likes}
                </span>
                <span class="flex items-center gap-1.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  ${p.comments}
                </span>
              </div>
            </div>
          `).join('');
    }
  }

  function _restoreOwnProfile() {
    _viewingUser  = null;
    _isOwnProfile = true;
    _isFollowing  = false;

    // Listener থামাও এবং আবার চালু করো
    if (_unsubscribe) _unsubscribe();

    const avatarEl = document.getElementById('profileAvatar');
    if (avatarEl) avatarEl.className = 'avatar-grad-1 w-20 h-20 rounded-full border-4 border-white shadow-md flex items-center justify-center text-white font-bold text-[28px] overflow-hidden';

    const coverEl = document.getElementById('profileCoverImg');
    if (coverEl) {
      if (_userData.coverURL) {
        coverEl.style.backgroundImage    = `url(${_userData.coverURL})`;
        coverEl.style.backgroundSize     = 'cover';
        coverEl.style.backgroundPosition = 'center';
      } else {
        coverEl.style.backgroundImage = '';
        coverEl.style.background = 'linear-gradient(135deg,#1d4ed8,#7c3aed)';
      }
    }

    const ownActions    = document.getElementById('profileOwnActions');
    const followBtn     = document.getElementById('profileFollowBtn');
    const coverEditBtn  = document.getElementById('coverEditBtn');
    const avatarEditBtn = document.getElementById('avatarEditBtn');
    if (ownActions)    ownActions.style.display  = '';
    if (followBtn)     followBtn.classList.add('hidden');
    if (coverEditBtn)  coverEditBtn.style.display = '';
    if (avatarEditBtn) avatarEditBtn.style.display = '';

    // নাম ও বায়ো পুনরুদ্ধার
    if (_user) {
      const nameEl = document.getElementById('profileName');
      if (nameEl) nameEl.textContent = _user.displayName || 'আপনি';
    }
    const bioEl = document.getElementById('profileBioText');
    if (bioEl) _renderBio(bioEl);

    _stats = {
      posts:     _userData.postsCount     || SAMPLE_POSTS.length,
      followers: _userData.followersCount || 0,
      following: _userData.followingCount || 0,
    };
    _updateStats();

    // Firestore listener আবার চালু — db ও onSnapshot ready থাকলেই
    if (_user && db && typeof onSnapshot === 'function' && typeof doc === 'function') {
      _unsubscribe = onSnapshot(doc(db, 'users', _user.uid), snap => {
        if (!snap.exists() || !_isOwnProfile) return;
        const d = snap.data();
        _stats = {
          posts:     d.postsCount     || _stats.posts,
          followers: d.followersCount || 0,
          following: d.followingCount || 0,
        };
        _updateStats();
      });
    }
  }

  /* ══════════════════════════════════════════════
     INJECT HIDDEN FILE INPUTS
  ══════════════════════════════════════════════ */
  function _injectFileInputs() {
    if (!document.getElementById('coverPhotoInput')) {
      const ci = document.createElement('input');
      ci.type = 'file'; ci.accept = 'image/*';
      ci.id = 'coverPhotoInput'; ci.style.display = 'none';
      document.body.appendChild(ci);
    }
    if (!document.getElementById('avatarPhotoInput')) {
      const ai = document.createElement('input');
      ai.type = 'file'; ai.accept = 'image/*';
      ai.id = 'avatarPhotoInput'; ai.style.display = 'none';
      document.body.appendChild(ai);
    }
  }

  /* ══════════════════════════════════════════════
     PUBLIC API
  ══════════════════════════════════════════════ */
  return {

    onEnter() {
      _injectFileInputs();
      // Bug fix: _restoreOwnProfile এ Firestore call আছে — Firebase ready হলেই call করো
      if (!_isOwnProfile) _restoreOwnProfile();
      Profile.setTab(_currentTab, null);
      _updateStats();
      _initBioEdit();
      _initPhotoUploads();
      _initFollowBtn();
      _initShareBtn();
    },

    /* ── 🔥 Firebase Auth থেকে user লোড ── */
    loadUser(user) {
      _user = user;
      window._currentUser = user;

      if (user) {
        // প্রথমে Auth data দিয়ে নাম/ছবি দেখাও (fast)
        _applyUserDataToUI();
        // তারপর Firestore থেকে bio/stats লোড করো
        _loadUserDataFromFirestore(user.uid);
      }
    },

    loadOtherUser(user, isFollowing = false) {
      _user         = user;
      _isOwnProfile = false;
      _isFollowing  = isFollowing;
      // Bug fix: window._currentUser overwrite করা যাবে না — logged-in user এর ref রাখো
      // window._currentUser অপরিবর্তিত রাখো
      _stats = { posts: SAMPLE_POSTS.length, followers: 340, following: 120 };
      setTimeout(_updateStats, 300);
    },

    resetToOwnProfile() {
      _isOwnProfile = true;
      _isFollowing  = false;
    },

    setTab(tab, btn) {
      _currentTab = tab;
      document.querySelectorAll('.profile-tab-btn').forEach(b => b.classList.remove('active'));
      if (btn) {
        btn.classList.add('active');
      } else {
        document.querySelectorAll('.profile-tab-btn').forEach(b => {
          if (b.getAttribute('onclick')?.includes(`'${tab}'`)) b.classList.add('active');
        });
      }

      const content = document.getElementById('profileTabContent');
      if (!content) return;

      let html = '', posts = null;
      if (tab === 'posts') { html = _renderPosts(); posts = SAMPLE_POSTS; }
      if (tab === 'media') { html = _renderMedia(); }
      if (tab === 'liked') { html = _renderLiked(); posts = _getLikedPosts(); }
      if (tab === 'saved') { html = _renderSaved(); posts = _getSavedPosts(); }

      content.style.animation = 'none';
      content.innerHTML = html;
      requestAnimationFrame(() => {
        content.style.animation = 'sectionIn 0.25s ease both';
        // Bug fix: empty array হলে _initPostsAfterRender call অপ্রয়োজনীয়
        if (posts && posts.length > 0) _initPostsAfterRender(posts);
      });
    },

    addPost(post) {
      const displayName = _user?.displayName || 'আপনি';
      const initial     = displayName.charAt(0).toUpperCase();
      SAMPLE_POSTS.unshift({
        ...post,
        author: displayName,
        initial,
        avatarClass: 'avatar-grad-1',
        avatarURL: _user?.photoURL || '',
        liked: false,
        saved: false,
      });
      _stats.posts = SAMPLE_POSTS.length;
      _updateStats();

      // Firestore postsCount আপডেট
      if (_user) {
        updateDoc(doc(db, 'users', _user.uid), {
          postsCount: increment(1),
        }).catch(err => console.error('postsCount update error:', err));
      }

      if (_currentTab === 'posts' && _postJsReady()) {
        const content = document.getElementById('profileTabContent');
        if (content) {
          const div  = document.createElement('div');
          div.innerHTML = buildPostHTML({
            ...post, author: displayName, initial,
            avatarClass: 'avatar-grad-1',
            avatarURL: _user?.photoURL || '',
          });
          const card = div.firstElementChild;
          content.prepend(card);
          const avatarEl = document.getElementById('commentAvatar-' + post.id);
          if (avatarEl) avatarEl.textContent = initial;
        }
      }
    },

    onPostSaved(postId, isSaved) {
      const post = SAMPLE_POSTS.find(p => p.id === postId);
      if (post) post.saved = isSaved;
      if (_currentTab === 'saved') Profile.setTab('saved', null);
    },

    onPostLiked(postId, isLiked) {
      const post = SAMPLE_POSTS.find(p => p.id === postId);
      if (post) post.liked = isLiked;
      if (_currentTab === 'liked') Profile.setTab('liked', null);
    },

    getPosts() { return SAMPLE_POSTS; },

    viewUser(userId) {
      const u = OTHER_USERS[userId];
      if (!u) return;
      _viewingUser  = u;
      _isOwnProfile = false;
      _isFollowing  = typeof Search !== 'undefined'
        ? Search._isFollowed?.(userId) ?? false
        : false;
      _renderOtherProfile(u);
    },

    showOwnProfile() {
      _restoreOwnProfile();
      Profile.onEnter();
    },
  };

})();

window.Profile = Profile;

/* ════════════════════════════════════════════════════
   FIREBASE MODULE — Feed.html এর মতো same pattern
   top-level import নেই — dynamic import ব্যবহার করা হয়েছে
════════════════════════════════════════════════════ */
(async () => {
  try {
    /* ── firebaseconfig.js থেকে import ── */
    const config = await import('./firebaseconfig.js');
    auth           = config.auth;
    db             = config.db;
    IMGBB_API_KEY  = config.IMGBB_API_KEY || '';

    /* ── Firebase Auth ── */
    const authModule = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
    onAuthStateChanged = authModule.onAuthStateChanged;
    updateProfile      = authModule.updateProfile;

    /* ── Firebase Firestore ── */
    const fsModule = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
    doc         = fsModule.doc;
    getDoc      = fsModule.getDoc;
    setDoc      = fsModule.setDoc;
    updateDoc   = fsModule.updateDoc;
    onSnapshot  = fsModule.onSnapshot;
    increment   = fsModule.increment;

    /* ── Auth state listener — Feed.html এর onAuthStateChanged এর মতো ── */
    onAuthStateChanged(auth, user => {
      if (user) {
        window._currentUser = user;
        Profile.loadUser(user);
      }
    });

  } catch (e) {
    console.warn('[Profile] Firebase load failed:', e.message);
  }
})();

/* ──────────────────────────────────────────────
   firebaseconfig.js-এ এই export থাকতে হবে:

   export const auth          = getAuth(app);
   export const db            = getFirestore(app);
   export const IMGBB_API_KEY = "your-imgbb-api-key";

   Firestore rules (users collection):
   match /users/{uid} {
     allow read: if request.auth != null;
     allow write: if request.auth.uid == uid;
   }
────────────────────────────────────────────── */
