/* ═══════════════════════════════════════════════════════════
   notification.js — BD Zone Notification Module
   ═══════════════════════════════════════════════════════════ */

const Notifications = (() => {

  /* ─── Sample notification data ─── */
  const _data = [
    {
      id: 1,
      avatarClass: 'avatar-grad-2',
      initial: 'R',
      text: '<span class="font-semibold">Rina Akter</span> আপনার পোস্টে like দিয়েছেন',
      time: '২ মিনিট আগে',
      unread: true,
    },
    {
      id: 2,
      avatarClass: 'avatar-grad-3',
      initial: 'K',
      text: '<span class="font-semibold">Karim Hossain</span> আপনাকে follow করেছেন',
      time: '১৫ মিনিট আগে',
      unread: true,
    },
    {
      id: 3,
      avatarClass: 'avatar-grad-4',
      initial: 'S',
      text: '<span class="font-semibold">Sumaiya Islam</span> একটি comment করেছেন',
      time: '১ ঘন্টা আগে',
      unread: false,
    },
  ];

  /* ─── Render list ─── */
  function _render() {
    const list = document.getElementById('notifList');
    if (!list) return;

    list.innerHTML = _data.map(n => `
      <div class="px-4 py-3 flex items-start gap-3 hover:bg-brand-bg transition-colors cursor-pointer ${n.unread ? 'bg-accent-light' : ''}"
           data-notif-id="${n.id}" onclick="Notifications.markRead(${n.id})">
        <div class="w-9 h-9 rounded-full ${n.avatarClass} flex items-center justify-center text-white text-[13px] font-bold shrink-0">
          ${n.initial}
        </div>
        <div>
          <p class="text-[13px] text-brand-text leading-snug">${n.text}</p>
          <p class="text-[11px] text-brand-light mt-0.5">${n.time}</p>
        </div>
      </div>
    `).join('');

    _updateBadge();
  }

  /* ─── Update red badge ─── */
  function _updateBadge() {
    const badge = document.getElementById('notifBadge');
    if (!badge) return;
    const hasUnread = _data.some(n => n.unread);
    badge.style.display = hasUnread ? '' : 'none';
  }

  /* ─── Toggle dropdown ─── */
  function toggle() {
    const dropdown = document.getElementById('notifDropdown');
    const profileMenu = document.getElementById('profileMenu');
    if (!dropdown) return;
    dropdown.classList.toggle('open');
    if (profileMenu) profileMenu.classList.remove('open');
  }

  /* ─── Mark single notification as read ─── */
  function markRead(id) {
    const notif = _data.find(n => n.id === id);
    if (notif) {
      notif.unread = false;
      _render();
    }
  }

  /* ─── Mark all as read ─── */
  function clearAll() {
    _data.forEach(n => (n.unread = false));
    _render();
  }

  /* ─── Add a new notification dynamically ─── */
  function add({ avatarClass, initial, text, time = 'এইমাত্র' }) {
    const id = Date.now();
    _data.unshift({ id, avatarClass, initial, text, time, unread: true });
    _render();
  }

  /* ─── Close dropdown when clicking outside ─── */
  function _initOutsideClick() {
    document.addEventListener('click', (e) => {
      if (
        !e.target.closest('#notifBtn') &&
        !e.target.closest('#notifDropdown')
      ) {
        const dropdown = document.getElementById('notifDropdown');
        if (dropdown) dropdown.classList.remove('open');
      }
    });
  }

  /* ─── Init ─── */
  function init() {
    _render();
    _initOutsideClick();
  }

  /* ─── Public API ─── */
  return { init, toggle, markRead, clearAll, add };

})();

/* ─── Auto-init on DOM ready ─── */
document.addEventListener('DOMContentLoaded', () => Notifications.init());

/* ─── Global helpers (called from inline HTML) ─── */
function toggleNotifications() {
  Notifications.toggle();
}

function clearNotifs() {
  Notifications.clearAll();
}
