(() => {
  'use strict';

  const DEMO_CREDENTIALS = Object.freeze({
    account: 'root',
    password: '123456',
  });

  const EMOJIS = [
    '😀', '😄', '😂', '🥹', '😊', '😍', '🤔', '😴',
    '😭', '😡', '👍', '👏', '🙌', '❤️', '🎉', '🔥',
    '🌟', '☕️', '🍜', '🐱', '🐶', '🌈', '✅', '💡',
  ];

  const $ = (selector, scope = document) => scope.querySelector(selector);

  const dom = {
    loginView: $('#loginView'),
    loginCard: $('#loginCard'),
    loginForm: $('#loginForm'),
    accountField: $('#accountField'),
    passwordField: $('#passwordField'),
    accountInput: $('#accountInput'),
    passwordInput: $('#passwordInput'),
    togglePassword: $('#togglePassword'),
    passwordEyeIcon: $('#passwordEyeIcon'),
    loginError: $('#loginError'),
    loginButton: $('#loginButton'),
    quickLoginBtn: $('#quickLoginBtn'),
    fillDemoBtn: $('#fillDemoBtn'),

    chatView: $('#chatView'),
    chatSidebar: $('#chatSidebar'),
    chatMain: $('#chatMain'),
    railUnreadBadge: $('#railUnreadBadge'),
    messagesRailButton: $('#messagesRailButton'),
    contactsRailButton: $('#contactsRailButton'),
    contactsSidebar: $('#contactsSidebar'),
    contactsMain: $('#contactsMain'),
    contactsSearchInput: $('#contactsSearchInput'),
    contactsSearchClear: $('#contactsSearchClear'),
    contactsToggle: $('#contactsToggle'),
    contactsCount: $('#contactsCount'),
    contactsList: $('#contactsList'),
    contactsEmpty: $('#contactsEmpty'),
    profileButton: $('#profileButton'),
    profileMenu: $('#profileMenu'),
    logoutButton: $('#logoutButton'),
    menuLogoutButton: $('#menuLogoutButton'),
    searchInput: $('#searchInput'),
    clearSearchButton: $('#clearSearchButton'),
    newChatButton: $('#newChatButton'),
    conversationList: $('#conversationList'),
    searchEmpty: $('#searchEmpty'),
    chatTitle: $('#chatTitle'),
    chatPrivacyTag: $('#chatPrivacyTag'),
    chatSubtitle: $('#chatSubtitle'),
    backButton: $('#backButton'),
    chatSearchButton: $('#chatSearchButton'),
    moreButton: $('#moreButton'),
    moreMenu: $('#moreMenu'),
    exportChatButton: $('#exportChatButton'),
    clearChatButton: $('#clearChatButton'),
    contextMenu: $('#contextMenu'),
    contextClearChatButton: $('#contextClearChatButton'),
    messagePane: $('#messagePane'),
    messageList: $('#messageList'),
    emojiButton: $('#emojiButton'),
    emojiPanel: $('#emojiPanel'),
    imageButton: $('#imageButton'),
    fileButton: $('#fileButton'),
    screenshotButton: $('#screenshotButton'),
    micButton: $('#micButton'),
    voiceButton: $('#voiceButton'),
    messageInput: $('#messageInput'),
    sendButton: $('#sendButton'),
    imageInput: $('#imageInput'),
    fileInput: $('#fileInput'),
    lightbox: $('#lightbox'),
    lightboxClose: $('#lightboxClose'),
    lightboxImage: $('#lightboxImage'),
    confirmOverlay: $('#confirmOverlay'),
    confirmTitle: $('#confirmTitle'),
    confirmText: $('#confirmText'),
    cancelConfirmButton: $('#cancelConfirmButton'),
    acceptConfirmButton: $('#acceptConfirmButton'),
    profileDisplayName: $('#profileDisplayName'),
    sidebarUsername: $('#sidebarUsername'),
    toast: $('#toast'),
  };

  /* =========================================================
     头像与人物
     ========================================================= */
  const CAT_AVATAR = `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill="#e9d3b3"/>
      <circle cx="39" cy="8" r="15" fill="#f8e6c8" opacity=".65"/>
      <path d="M8.5 21 11 6l10 7.2h6L37 6l2.5 15v8.7c0 9-6 14.6-15.5 14.6S8.5 38.7 8.5 29.7V21Z" fill="#8d827a"/>
      <path d="M12.2 12.5 13.8 18l-4-1.4 2.4-4.1Z" fill="#c5a99f"/>
      <path d="M35.8 12.5 34.2 18l4-1.4-2.4-4.1Z" fill="#c5a99f"/>
      <ellipse cx="17.7" cy="26" rx="2.5" ry="2.9" fill="#2e2a28"/>
      <ellipse cx="30.3" cy="26" rx="2.5" ry="2.9" fill="#2e2a28"/>
      <circle cx="18.4" cy="25" r=".8" fill="#fff"/>
      <circle cx="31" cy="25" r=".8" fill="#fff"/>
      <path d="m24 30.2 1.7 1.4-1.7 1.4-1.7-1.4 1.7-1.4Z" fill="#d69297"/>
      <path d="M24 33v2.4M24 35.4c-1.3 1.2-2.6 1.2-3.7.2M24 35.4c1.3 1.2 2.6 1.2 3.7.2" fill="none" stroke="#5f5752" stroke-width="1" stroke-linecap="round"/>
      <path d="M8.3 27.5h5M8.3 30.8l4.7.6M39.7 27.5h-5M39.7 30.8l-4.7.6" fill="none" stroke="#c8b8a6" stroke-width=".9" stroke-linecap="round"/>
    </svg>`;

  const FLOWER_AVATAR = `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill="#f2d8dd"/>
      <circle cx="39" cy="9" r="16" fill="#fae9ec" opacity=".8"/>
      <g fill="#fffaf5">
        <ellipse cx="24" cy="14.5" rx="5.2" ry="7.2"/>
        <ellipse cx="24" cy="33.5" rx="5.2" ry="7.2"/>
        <ellipse cx="14.5" cy="24" rx="7.2" ry="5.2"/>
        <ellipse cx="33.5" cy="24" rx="7.2" ry="5.2"/>
      </g>
      <circle cx="24" cy="24" r="5.7" fill="#e8b960"/>
      <circle cx="24" cy="24" r="2.5" fill="#d49a44" opacity=".55"/>
      <path d="M12 38c4.8-2 8.8-1.2 12 2.4-4.8 2-8.8 1.2-12-2.4Z" fill="#80a985"/>
    </svg>`;

  const SUBSCRIBE_AVATAR = `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill="#3e82e9"/>
      <circle cx="39" cy="7" r="17" fill="#6ba4f5" opacity=".5"/>
      <rect x="10" y="13" width="28" height="22" rx="4" fill="#fff"/>
      <path d="m12 16.5 12 8.4 12-8.4" fill="none" stroke="#477fdd" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="m12 32.5 7.4-7.2M36 32.5l-7.4-7.2" fill="none" stroke="#c9dcfa" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`;

  const FILE_AVATAR = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.2 3.2h7.1l4.5 4.6v13H6.2V3.2Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M13.2 3.5v4.6h4.5M9.2 12h5.6M9.2 15.4h4.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

  const SELF = {
    name: 'root',
    initial: 'R',
    avatar: { type: 'self' },
  };

  const PEOPLE = {
    zhenhuan: {
      name: '甄嬛',
      avatar: { type: 'image', src: 'assets/zhenhuan-avatar.jpg' },
    },
    su: { name: '苏晴', avatar: { type: 'letter', text: '苏', theme: 'peach' } },
    chen: { name: '陈一鸣', avatar: { type: 'letter', text: '陈', theme: 'blue' } },
    aj: { name: '阿杰', avatar: { type: 'letter', text: '杰', theme: 'violet' } },
    lin: { name: '林小满', avatar: { type: 'cat' } },
    zhou: { name: '周予安', avatar: { type: 'flower' } },
    mom: { name: '妈妈', avatar: { type: 'letter', text: '妈', theme: 'sage' } },
    subscribe: { name: '订阅号', avatar: { type: 'subscribe' } },
    lu: { name: '小鹿', avatar: { type: 'letter', text: '鹿', theme: 'gold' } },
  };

  const CONTACTS = [
    {
      id: 'zhenhuan',
      name: '甄嬛',
      group: 'Z',
      avatar: PEOPLE.zhenhuan.avatar,
    },
  ];

  const conversations = [
    {
      id: 'zhenhuan',
      name: '甄嬛',
      avatar: { type: 'image', src: 'assets/zhenhuan-avatar.jpg' },
      preview: '暂无消息',
      time: '',
      unread: 0,
      muted: false,
      kind: 'solo',
      privacy: 'AI 角色',
      subtitle: '在线',
      messages: [],
    },
  ];

  let activeId = 'zhenhuan';
  let activeView = 'chat';
  let currentUser = null;
  let isLoggingIn = false;
  let toastTimer = null;
  let pendingConfirm = null;
  let modalReturnFocus = null;
  let lightboxReturnFocus = null;
  let isAiResponding = false;
  let aiAbortController = null;
  let aiTypingRow = null;
  let aiStreamRow = null;
  let aiStreamBubble = null;
  let aiStreamText = '';

  /* =========================================================
     工具函数
     ========================================================= */
  const HTML_ESCAPE = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPE[character]);
  }

  function formatMessageText(value) {
    return escapeHtml(value).replace(/\n/g, '<br>');
  }

  function formatClock(date = new Date()) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '未知大小';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function getActiveConversation() {
    return conversations.find((conversation) => conversation.id === activeId) || conversations[0];
  }

  function isMobileLayout() {
    return window.matchMedia('(max-width: 760px)').matches;
  }

  function avatarMarkup(avatar) {
    if (!avatar) return '<span class="avatar avatar--letter avatar--sage">?</span>';

    switch (avatar.type) {
      case 'self':
        return `<span class="avatar avatar--self" aria-hidden="true"><span>${escapeHtml(SELF.initial || 'R')}</span><i></i></span>`;
      case 'file':
        return `<span class="avatar avatar--file" aria-hidden="true">${FILE_AVATAR}</span>`;
      case 'cat':
        return `<span class="avatar avatar--cat" aria-hidden="true">${CAT_AVATAR}</span>`;
      case 'flower':
        return `<span class="avatar avatar--flower" aria-hidden="true">${FLOWER_AVATAR}</span>`;
      case 'subscribe':
        return `<span class="avatar avatar--subscribe" aria-hidden="true">${SUBSCRIBE_AVATAR}</span>`;
      case 'image':
        return `<span class="avatar avatar--image" aria-hidden="true"><img src="${escapeHtml(avatar.src)}" alt=""></span>`;
      case 'grid':
        return `<span class="avatar avatar--grid" aria-hidden="true">${avatar.cells
          .map((cell) => `<i style="background:${cell.color}">${escapeHtml(cell.text)}</i>`)
          .join('')}</span>`;
      case 'letter':
      default:
        return `<span class="avatar avatar--letter avatar--${escapeHtml(avatar.theme || 'sage')}" aria-hidden="true">${escapeHtml(avatar.text || '?')}</span>`;
    }
  }

  function getMessagePerson(message, conversation) {
    if (message.from === 'me') return SELF;
    return PEOPLE[message.from] || {
      name: conversation.name,
      avatar: conversation.avatar,
    };
  }

  function messagePreview(message) {
    switch (message.kind) {
      case 'image':
        return '[图片]';
      case 'file':
        return `[文件] ${message.name}`;
      case 'voice':
        return `[语音] ${message.duration}″`;
      default:
        return String(message.text || '').replace(/\s+/g, ' ').slice(0, 60);
    }
  }

  function showToast(message) {
    if (!message) return;
    window.clearTimeout(toastTimer);
    dom.toast.textContent = message;
    dom.toast.classList.remove('is-visible');
    void dom.toast.offsetWidth;
    dom.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 2300);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    dom.toast.classList.remove('is-visible');
  }

  /* =========================================================
     登录
     ========================================================= */
  function setLoginError(message, fields = []) {
    dom.loginError.textContent = message || '';
    dom.loginError.classList.toggle('is-visible', Boolean(message));
    dom.accountField.classList.toggle('is-invalid', fields.includes(dom.accountField));
    dom.passwordField.classList.toggle('is-invalid', fields.includes(dom.passwordField));
    dom.accountInput.setAttribute('aria-invalid', String(fields.includes(dom.accountField)));
    dom.passwordInput.setAttribute('aria-invalid', String(fields.includes(dom.passwordField)));
  }

  function clearLoginError() {
    setLoginError('');
  }

  function shakeLoginCard() {
    dom.loginCard.classList.remove('is-shaking');
    void dom.loginCard.offsetWidth;
    dom.loginCard.classList.add('is-shaking');
  }

  function setLoginLoading(loading) {
    isLoggingIn = loading;
    dom.loginButton.disabled = loading;
    dom.accountInput.disabled = loading;
    dom.passwordInput.disabled = loading;
    dom.togglePassword.disabled = loading;
    dom.loginButton.classList.toggle('is-loading', loading);
    dom.loginForm.setAttribute('aria-busy', String(loading));
    const label = $('.login-button-label', dom.loginButton);
    if (label) label.textContent = loading ? '登录中…' : '登录';
  }

  function resetPasswordVisibility() {
    dom.passwordInput.type = 'password';
    dom.passwordEyeIcon.setAttribute('href', '#i-eye');
    dom.togglePassword.setAttribute('aria-label', '显示密码');
    dom.togglePassword.title = '显示密码';
  }

  function formatHistoryTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    const now = new Date();
    const sameDay = date.getFullYear() === now.getFullYear()
      && date.getMonth() === now.getMonth()
      && date.getDate() === now.getDate();
    if (sameDay) return formatClock(date);

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = date.getFullYear() === yesterday.getFullYear()
      && date.getMonth() === yesterday.getMonth()
      && date.getDate() === yesterday.getDate();
    if (isYesterday) return '昨天';

    return `${date.getMonth() + 1}/${date.getDate()}`;
  }

  function localMessageFromHistory(message) {
    return {
      kind: 'text',
      from: message.role === 'user' ? 'me' : 'zhenhuan',
      text: message.content,
    };
  }

  function applyCurrentUser(user) {
    if (!user) return;
    currentUser = user;

    const displayName = (user.displayName || user.username || '用户').trim() || '用户';
    SELF.name = displayName;
    SELF.initial = (displayName.charAt(0) || 'U').toUpperCase();

    document.querySelectorAll('.avatar--self > span').forEach((element) => {
      element.textContent = SELF.initial;
    });
    if (dom.profileDisplayName) dom.profileDisplayName.textContent = displayName;
    if (dom.sidebarUsername) dom.sidebarUsername.textContent = user.username || displayName;
  }

  function applyHistoryPayload(payload) {
    const conversation = getActiveConversation();
    if (!conversation) return;

    const sourceMessages = Array.isArray(payload?.messages) ? payload.messages : [];
    conversation.messages = sourceMessages.map(localMessageFromHistory);
    const last = sourceMessages[sourceMessages.length - 1];
    const lastLocal = conversation.messages[conversation.messages.length - 1];

    conversation.preview = lastLocal ? messagePreview(lastLocal) : '暂无消息';
    conversation.time = last ? formatHistoryTime(last.createdAt) : '';
    conversation.unread = 0;

    renderConversationList();
    renderChat({ scroll: true });
  }

  function handleSessionExpired() {
    abortAiResponse();
    currentUser = null;
    dom.chatView.hidden = true;
    dom.chatView.classList.remove('is-chat-open');
    dom.loginView.hidden = false;
    dom.loginForm.reset();
    resetPasswordVisibility();
    clearLoginError();
    document.title = '微信 · 密码登录';
    showToast('登录状态已失效，请重新登录。');
  }

  async function loadChatHistory() {
    try {
      const response = await fetch('/api/chat/history', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });

      if (response.status === 401) {
        handleSessionExpired();
        return;
      }

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || '聊天记录加载失败。');
      }

      applyHistoryPayload(payload);
    } catch (error) {
      const conversation = getActiveConversation();
      if (conversation) {
        conversation.messages = [];
        conversation.preview = '暂无消息';
        conversation.time = '';
        renderConversationList();
        renderChat({ scroll: false });
      }
      showToast(error.message || '无法加载聊天记录，请确认服务已启动。');
    }
  }

  async function enterChat() {
    hideToast();
    setLoginLoading(false);
    dom.loginView.hidden = true;
    dom.loginView.classList.remove('is-leaving');
    dom.chatView.hidden = false;
    dom.chatView.classList.remove('is-chat-open');
    setMainView('chat');
    dom.messageInput.value = '';
    resizeComposer();
    updateSendButton();

    const conversation = getActiveConversation();
    if (conversation) {
      conversation.messages = [];
      conversation.preview = '正在加载…';
      conversation.time = '';
    }
    renderConversationList();
    dom.messageList.innerHTML = `
      <div class="empty-chat">
        <strong>正在加载聊天记录…</strong>
      </div>`;
    document.title = `${getActiveConversation().name} · 微信`;

    await loadChatHistory();
    document.title = `${getActiveConversation().name} · 微信`;

    if (!dom.chatView.hidden && !isMobileLayout()) {
      window.setTimeout(() => {
        dom.messageInput.focus({ preventScroll: true });
      }, 40);
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    if (isLoggingIn) return;

    const account = dom.accountInput.value.trim();
    const password = dom.passwordInput.value;
    clearLoginError();

    if (!account || !password) {
      const fields = [];
      if (!account) fields.push(dom.accountField);
      if (!password) fields.push(dom.passwordField);
      setLoginError(!account && !password ? '请输入账号和密码。' : !account ? '请输入账号。' : '请输入密码。', fields);
      shakeLoginCard();
      (!account ? dom.accountInput : dom.passwordInput).focus();
      return;
    }

    if (!isBackendAvailable()) {
      setLoginError('请先运行 node server.js，再访问 http://localhost:3000。');
      shakeLoginCard();
      return;
    }

    setLoginLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: account, password }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setLoginLoading(false);
        setLoginError(payload.error || '登录失败，请稍后再试。', [dom.accountField, dom.passwordField]);
        shakeLoginCard();
        dom.passwordInput.focus();
        dom.passwordInput.select();
        return;
      }

      if (!payload.user) {
        throw new Error('服务器返回的账号信息不完整。');
      }

      applyCurrentUser(payload.user);
      dom.loginView.classList.add('is-leaving');
      window.setTimeout(() => {
        void enterChat();
      }, 250);
    } catch (error) {
      setLoginLoading(false);
      setLoginError('无法连接服务器，请确认 MySQL 和 node server.js 已启动。');
      shakeLoginCard();
      console.error('[login]', error.message);
    }
  }

  async function logout() {
    abortAiResponse();
    closeAllMenus();
    closeEmojiPanel();
    closeConfirm();
    closeLightbox();

    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } catch {
      // 即使网络失败，也回到登录页并清除本地状态。
    }

    currentUser = null;
    SELF.name = 'root';
    SELF.initial = 'R';
    document.querySelectorAll('.avatar--self > span').forEach((element) => {
      element.textContent = 'R';
    });
    if (dom.profileDisplayName) dom.profileDisplayName.textContent = 'root';
    if (dom.sidebarUsername) dom.sidebarUsername.textContent = 'root';

    setLoginLoading(false);
    resetPasswordVisibility();
    dom.loginForm.reset();
    clearLoginError();
    dom.messageInput.value = '';
    resizeComposer();
    updateSendButton();
    dom.chatView.hidden = true;
    dom.chatView.classList.remove('is-chat-open');
    dom.loginView.hidden = false;
    dom.loginView.classList.remove('is-leaving');
    activeId = 'zhenhuan';

    const conversation = getActiveConversation();
    if (conversation) {
      conversation.messages = [];
      conversation.preview = '暂无消息';
      conversation.time = '';
      conversation.unread = 0;
    }

    dom.searchInput.value = '';
    dom.clearSearchButton.hidden = true;
    dom.contactsSearchInput.value = '';
    dom.contactsSearchClear.hidden = true;
    setMainView('chat');
    renderConversationList();
    renderChat({ scroll: false });
    document.title = '微信 · 密码登录';
    showToast('已安全退出登录');

    if (!isMobileLayout()) {
      window.setTimeout(() => dom.accountInput.focus({ preventScroll: true }), 80);
    }
  }

  /* =========================================================
     会话列表
     ========================================================= */
  function renderConversationList() {
    const query = dom.searchInput.value.trim().toLowerCase();
    const filtered = conversations.filter((conversation) => {
      if (!query) return true;
      return `${conversation.name} ${conversation.preview}`.toLowerCase().includes(query);
    });

    dom.conversationList.innerHTML = filtered
      .map((conversation) => {
        const isActive = conversation.id === activeId;
        const unread = conversation.unread > 0
          ? `<span class="unread-badge">${conversation.unread > 99 ? '99+' : conversation.unread}</span>`
          : '';
        const muted = conversation.muted
          ? '<svg class="icon mute-icon" aria-hidden="true"><use href="#i-muted"></use></svg>'
          : '';

        return `
          <button
            class="conversation${isActive ? ' is-active' : ''}"
            type="button"
            role="option"
            aria-selected="${isActive}"
            data-conversation-id="${escapeHtml(conversation.id)}"
            title="${escapeHtml(conversation.name)}"
          >
            <span class="conversation-avatar">${avatarMarkup(conversation.avatar)}</span>
            <span class="conversation-body">
              <span class="conversation-row">
                <span class="conversation-name">${escapeHtml(conversation.name)}</span>
                <time class="conversation-time">${escapeHtml(conversation.time)}</time>
              </span>
              <span class="conversation-row">
                <span class="conversation-preview">${escapeHtml(conversation.preview)}</span>
                <span class="conversation-indicators">${muted}${unread}</span>
              </span>
            </span>
          </button>`;
      })
      .join('');

    dom.searchEmpty.hidden = filtered.length > 0;
    dom.clearSearchButton.hidden = !query;

    const unreadConversationCount = conversations.filter((conversation) => conversation.unread > 0).length;
    dom.railUnreadBadge.textContent = unreadConversationCount > 9 ? '9+' : String(unreadConversationCount);
    dom.railUnreadBadge.hidden = unreadConversationCount === 0;
  }

  /* =========================================================
     联系人
     ========================================================= */
  function renderContacts() {
    const query = dom.contactsSearchInput.value.trim().toLowerCase();
    const filtered = CONTACTS.filter((contact) => {
      if (!query) return true;
      return contact.name.toLowerCase().includes(query);
    });

    dom.contactsCount.textContent = String(CONTACTS.length);
    dom.contactsSearchClear.hidden = !query;
    dom.contactsEmpty.hidden = filtered.length > 0;

    if (filtered.length === 0) {
      dom.contactsList.innerHTML = '';
      return;
    }

    const groups = [];
    filtered.forEach((contact) => {
      let group = groups.find((item) => item.label === contact.group);
      if (!group) {
        group = { label: contact.group, contacts: [] };
        groups.push(group);
      }
      group.contacts.push(contact);
    });

    dom.contactsList.innerHTML = groups
      .map((group) => `
        <div class="contacts-group-label">${escapeHtml(group.label)}</div>
        ${group.contacts
          .map((contact) => `
            <button
              class="contact-item"
              type="button"
              data-contact-id="${escapeHtml(contact.id)}"
              title="${escapeHtml(contact.name)}"
            >
              <span class="contact-avatar">${avatarMarkup(contact.avatar)}</span>
              <span class="contact-name">${escapeHtml(contact.name)}</span>
            </button>`)
          .join('')}`)
      .join('');
  }

  function setMainView(view) {
    const showContacts = view === 'contacts';
    activeView = showContacts ? 'contacts' : 'chat';

    dom.chatSidebar.hidden = showContacts;
    dom.chatMain.hidden = showContacts;
    dom.contactsSidebar.hidden = !showContacts;
    dom.contactsMain.hidden = !showContacts;
    dom.messagesRailButton.classList.toggle('is-active', !showContacts);
    dom.contactsRailButton.classList.toggle('is-active', showContacts);

    if (showContacts) {
      closeAllMenus();
      closeEmojiPanel();
      dom.chatView.classList.remove('is-chat-open');
      renderContacts();
      document.title = '联系人 · 微信';
    } else {
      dom.chatView.classList.remove('is-chat-open');
      document.title = `${getActiveConversation().name} · 微信`;
    }
  }

  function clearContactsSearch({ focus = false } = {}) {
    dom.contactsSearchInput.value = '';
    renderContacts();
    if (focus) dom.contactsSearchInput.focus();
  }

  function openContactChat(contactId) {
    const contact = CONTACTS.find((item) => item.id === contactId);
    if (!contact) return;

    dom.contactsSearchInput.value = '';
    dom.contactsSearchClear.hidden = true;
    setMainView('chat');
    selectConversation(contact.id);

    if (!isMobileLayout()) {
      window.setTimeout(() => dom.messageInput.focus({ preventScroll: true }), 90);
    }
  }

  function selectConversation(id) {
    const conversation = conversations.find((item) => item.id === id);
    if (!conversation) return;

    activeId = id;
    conversation.unread = 0;
    closeAllMenus();
    closeEmojiPanel();
    dom.searchInput.value = '';
    dom.clearSearchButton.hidden = true;
    renderConversationList();
    renderChat({ scroll: false });

    if (isMobileLayout()) {
      dom.chatView.classList.add('is-chat-open');
    }

    document.title = `${conversation.name} · 微信`;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => scrollToBottom('auto'));
    });
  }

  /* =========================================================
     消息渲染
     ========================================================= */
  function artMarkup() {
    return `
      <div class="art" role="img" aria-label="登录页视觉稿：绿色主按钮与简洁表单">
        <div class="art-window">
          <div class="art-dots"><i></i><i></i><i></i></div>
          <div class="art-logo"></div>
          <div class="art-line is-title"></div>
          <div class="art-line is-short"></div>
          <div class="art-field"></div>
          <div class="art-field"></div>
          <div class="art-button"></div>
          <div class="art-links"><i></i><i></i><i></i></div>
        </div>
        <span class="art-caption">Password Login · v2</span>
      </div>`;
  }

  function messageContentMarkup(message, conversation) {
    switch (message.kind) {
      case 'image': {
        if (message.src) {
          return `
            <button
              class="message-media"
              type="button"
              data-lightbox-image="${escapeHtml(message.src)}"
              aria-label="查看图片"
            >
              <img src="${escapeHtml(message.src)}" alt="${escapeHtml(message.alt || '聊天图片')}" loading="lazy">
            </button>`;
        }

        return `
          <div class="message-media is-art">
            ${artMarkup()}
          </div>`;
      }

      case 'file': {
        return `
          <button class="file-card" type="button" data-toast="文件下载为演示占位">
            <span class="file-icon">
              <svg class="icon" aria-hidden="true"><use href="#i-file"></use></svg>
              <span>${escapeHtml(message.ext || 'FILE')}</span>
            </span>
            <span class="file-info">
              <span class="file-name">${escapeHtml(message.name)}</span>
              <span class="file-size">${escapeHtml(message.size || '未知大小')}</span>
            </span>
            <span class="file-download" aria-hidden="true">
              <svg class="icon"><use href="#i-download"></use></svg>
            </span>
          </button>`;
      }

      case 'voice': {
        const duration = Number(message.duration) || 0;
        return `
          <button class="bubble voice-bubble" type="button" data-toast="语音播放为演示占位">
            <span class="voice-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
            <span class="voice-duration">${duration}″</span>
          </button>`;
      }

      case 'text':
      default:
        return `<div class="bubble">${formatMessageText(message.text || '')}</div>`;
    }
  }

  function messageMarkup(message, conversation) {
    if (message.kind === 'date') {
      return `<div class="date-separator"><span>${escapeHtml(message.label)}</span></div>`;
    }

    const isOutgoing = message.from === 'me';
    const person = getMessagePerson(message, conversation);
    const showSender = !isOutgoing && conversation.kind === 'group';

    return `
      <div class="message${isOutgoing ? ' is-out' : ''}">
        <div class="message-avatar">${avatarMarkup(person.avatar)}</div>
        <div class="message-main">
          ${showSender ? `<span class="message-sender">${escapeHtml(message.sender || person.name)}</span>` : ''}
          ${messageContentMarkup(message, conversation)}
        </div>
      </div>`;
  }

  function emptyChatMarkup() {
    return `
      <div class="empty-chat">
        <span class="empty-chat-icon" aria-hidden="true">
          <svg class="icon"><use href="#i-chat"></use></svg>
        </span>
        <strong>还没有聊天记录</strong>
        <p>发送一条消息，开始这段对话吧</p>
      </div>`;
  }

  function renderChat({ scroll = false, markLastNew = false } = {}) {
    const conversation = getActiveConversation();
    if (!conversation) return;

    dom.chatTitle.textContent = conversation.name;
    dom.chatPrivacyTag.textContent = conversation.privacy;
    dom.chatPrivacyTag.hidden = !conversation.privacy;
    dom.chatSubtitle.textContent = conversation.subtitle || '';
    dom.chatSubtitle.hidden = !conversation.subtitle;

    if (conversation.messages.length === 0) {
      dom.messageList.innerHTML = emptyChatMarkup();
    } else {
      dom.messageList.innerHTML = conversation.messages
        .map((message) => messageMarkup(message, conversation))
        .join('');

      if (markLastNew) {
        const rows = dom.messageList.querySelectorAll('.message');
        const lastRow = rows[rows.length - 1];
        if (lastRow) lastRow.classList.add('is-new');
      }
    }

    if (scroll) scrollToBottom('auto');
  }

  function scrollToBottom(behavior = 'smooth') {
    const run = () => {
      dom.messagePane.scrollTo({
        top: dom.messagePane.scrollHeight,
        behavior,
      });
    };
    window.requestAnimationFrame(run);
    window.setTimeout(run, 90);
  }

  function appendMessage(message) {
    const conversation = getActiveConversation();
    if (!conversation) return;

    conversation.messages.push(message);
    conversation.preview = messagePreview(message);
    conversation.time = formatClock();
    conversation.unread = 0;
    renderConversationList();
    renderChat({ scroll: true, markLastNew: true });
  }

  /* =========================================================
     AI 对话
     ========================================================= */
  function isBackendAvailable() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  function setAiBusy(busy) {
    isAiResponding = busy;
    const conversation = getActiveConversation();
    dom.chatSubtitle.textContent = busy ? '正在输入…' : (conversation?.subtitle || '');
    dom.chatSubtitle.hidden = !dom.chatSubtitle.textContent;
    dom.messagePane.setAttribute('aria-busy', String(busy));
    updateSendButton();
  }

  function scrollMessagePaneSoon() {
    window.requestAnimationFrame(() => {
      dom.messagePane.scrollTop = dom.messagePane.scrollHeight;
    });
  }

  function showAiTyping() {
    if (aiTypingRow) return;

    const emptyState = dom.messageList.querySelector('.empty-chat');
    if (emptyState) emptyState.remove();

    const row = document.createElement('div');
    row.className = 'message is-new';
    row.innerHTML = `
      <div class="message-avatar">${avatarMarkup(PEOPLE.zhenhuan.avatar)}</div>
      <div class="message-main">
        <div class="bubble typing-bubble" role="status" aria-label="甄嬛正在输入">
          <span></span><span></span><span></span>
        </div>
      </div>`;
    dom.messageList.appendChild(row);
    aiTypingRow = row;
    scrollMessagePaneSoon();
  }

  function startAiStreamRow() {
    if (aiStreamRow) return;

    if (aiTypingRow) {
      aiTypingRow.remove();
      aiTypingRow = null;
    }

    const row = document.createElement('div');
    row.className = 'message is-new';
    row.innerHTML = `
      <div class="message-avatar">${avatarMarkup(PEOPLE.zhenhuan.avatar)}</div>
      <div class="message-main">
        <div class="bubble"></div>
      </div>`;
    dom.messageList.appendChild(row);
    aiStreamRow = row;
    aiStreamBubble = row.querySelector('.bubble');
    scrollMessagePaneSoon();
  }

  function finalizeAiReply(text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return false;

    const conversation = conversations.find((item) => item.id === 'zhenhuan') || getActiveConversation();
    if (!conversation) return false;

    conversation.messages.push({ kind: 'text', from: 'zhenhuan', text: cleanText });
    conversation.preview = messagePreview({ kind: 'text', text: cleanText });
    conversation.time = formatClock();
    conversation.unread = 0;
    renderConversationList();

    if (!aiStreamRow) {
      renderChat({ scroll: true, markLastNew: true });
    }

    aiStreamRow = null;
    aiStreamBubble = null;
    aiStreamText = '';
    return true;
  }

  function parseSseBlock(block) {
    let event = 'message';
    const dataLines = [];

    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return null;

    try {
      return { event, data: JSON.parse(dataLines.join('\n')) };
    } catch {
      return null;
    }
  }

  async function readErrorResponse(response) {
    try {
      const payload = await response.json();
      if (payload && typeof payload.error === 'string' && payload.error) {
        return payload.error;
      }
    } catch {
      // 忽略非 JSON 错误体。
    }
    return 'AI 服务暂时不可用，请稍后再试。';
  }

  function abortAiResponse() {
    if (aiAbortController) {
      aiAbortController.abort();
      aiAbortController = null;
    }

    if (aiTypingRow) {
      aiTypingRow.remove();
      aiTypingRow = null;
    }

    if (aiStreamRow) {
      aiStreamRow.remove();
      aiStreamRow = null;
      aiStreamBubble = null;
    }

    aiStreamText = '';
    isAiResponding = false;
    const conversation = getActiveConversation();
    if (conversation) {
      dom.chatSubtitle.textContent = conversation.subtitle || '';
      dom.chatSubtitle.hidden = !dom.chatSubtitle.textContent;
    }
    dom.messagePane.setAttribute('aria-busy', 'false');
    updateSendButton();
  }

  async function requestAiReply(userText) {
    if (isAiResponding) {
      showToast('甄嬛正在回复，请稍候。');
      return;
    }

    setAiBusy(true);
    aiAbortController = new AbortController();
    aiStreamText = '';
    showAiTyping();

    let finished = false;
    let receivedDone = false;

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText }),
        signal: aiAbortController.signal,
      });

      if (response.status === 401) {
        handleSessionExpired();
        return;
      }

      if (!response.ok) {
        throw new Error(await readErrorResponse(response));
      }

      if (!response.body) {
        throw new Error('当前浏览器不支持流式回复。');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const parsed = parseSseBlock(block);

          if (parsed?.event === 'delta') {
            const delta = parsed.data?.text;
            if (typeof delta === 'string' && delta) {
              startAiStreamRow();
              aiStreamText += delta;
              if (aiStreamBubble) aiStreamBubble.textContent = aiStreamText;
              scrollMessagePaneSoon();
            }
          } else if (parsed?.event === 'error') {
            throw new Error(parsed.data?.error || '甄嬛暂时无法回应，请稍后再试。');
          } else if (parsed?.event === 'done') {
            receivedDone = true;
            if (!aiStreamText && typeof parsed.data?.text === 'string') {
              startAiStreamRow();
              aiStreamText = parsed.data.text;
              if (aiStreamBubble) aiStreamBubble.textContent = aiStreamText;
            }
            break;
          }

          boundary = buffer.indexOf('\n\n');
        }

        if (receivedDone) break;
      }

      buffer += decoder.decode();
      if (!aiStreamText.trim()) {
        throw new Error('甄嬛没有返回内容，请稍后再试。');
      }

      finished = finalizeAiReply(aiStreamText);
      if (!finished) {
        throw new Error('消息保存失败，请刷新后重试。');
      }
      if (!receivedDone) {
        showToast('回复可能未完整接收。');
      }
    } catch (error) {
      if (error.name === 'AbortError') return;

      if (!finished && aiStreamText.trim()) {
        finished = finalizeAiReply(aiStreamText);
        showToast(`${error.message || '连接中断'}，已保留部分回复。`);
      } else if (!finished) {
        showToast(error.message || '甄嬛暂时无法回应，请稍后再试。');
      }
    } finally {
      if (aiTypingRow) {
        aiTypingRow.remove();
        aiTypingRow = null;
      }

      if (!finished && aiStreamRow) {
        aiStreamRow.remove();
        aiStreamRow = null;
        aiStreamBubble = null;
        aiStreamText = '';
      }

      setAiBusy(false);
      aiAbortController = null;

      if (!isMobileLayout()) {
        dom.messageInput.focus({ preventScroll: true });
      }
    }
  }

  /* =========================================================
     搜索
     ========================================================= */
  function clearConversationSearch({ focus = false } = {}) {
    dom.searchInput.value = '';
    dom.clearSearchButton.hidden = true;
    renderConversationList();
    if (focus) dom.searchInput.focus();
  }

  function focusConversationSearch() {
    if (isMobileLayout()) {
      dom.chatView.classList.remove('is-chat-open');
    }
    closeAllMenus();
    closeEmojiPanel();
    window.setTimeout(() => {
      dom.searchInput.focus();
      dom.searchInput.select();
    }, 40);
  }

  /* =========================================================
     菜单与确认框
     ========================================================= */
  function setMenuState(button, menu, open) {
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }

  function closeProfileMenu() {
    setMenuState(dom.profileButton, dom.profileMenu, false);
  }

  function closeMoreMenu() {
    setMenuState(dom.moreButton, dom.moreMenu, false);
  }

  function closeContextMenu() {
    dom.contextMenu.hidden = true;
  }

  function openContextMenuAt(clientX, clientY) {
    closeProfileMenu();
    closeMoreMenu();
    closeEmojiPanel();

    dom.contextMenu.hidden = false;
    const rect = dom.contextMenu.getBoundingClientRect();
    const padding = 8;
    const left = Math.min(
      Math.max(padding, clientX),
      window.innerWidth - rect.width - padding,
    );
    const top = Math.min(
      Math.max(padding, clientY),
      window.innerHeight - rect.height - padding,
    );

    dom.contextMenu.style.left = `${left}px`;
    dom.contextMenu.style.top = `${top}px`;
  }

  function closeAllMenus() {
    closeProfileMenu();
    closeMoreMenu();
    closeContextMenu();
  }

  function toggleProfileMenu() {
    const willOpen = dom.profileMenu.hidden;
    closeMoreMenu();
    closeContextMenu();
    closeEmojiPanel();
    setMenuState(dom.profileButton, dom.profileMenu, willOpen);
  }

  function toggleMoreMenu() {
    const willOpen = dom.moreMenu.hidden;
    closeProfileMenu();
    closeContextMenu();
    closeEmojiPanel();
    setMenuState(dom.moreButton, dom.moreMenu, willOpen);
  }

  function openConfirm({ title, message, confirmLabel = '确定', onConfirm }) {
    modalReturnFocus = document.activeElement;
    pendingConfirm = onConfirm;
    dom.confirmTitle.textContent = title;
    dom.confirmText.textContent = message;
    dom.acceptConfirmButton.textContent = confirmLabel;
    dom.confirmOverlay.hidden = false;
    window.setTimeout(() => dom.cancelConfirmButton.focus(), 30);
  }

  function closeConfirm() {
    if (dom.confirmOverlay.hidden) return;
    dom.confirmOverlay.hidden = true;
    pendingConfirm = null;
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') {
      modalReturnFocus.focus({ preventScroll: true });
    }
    modalReturnFocus = null;
  }

  function openLightbox(src, alt) {
    lightboxReturnFocus = document.activeElement;
    dom.lightboxImage.src = src;
    dom.lightboxImage.alt = alt || '聊天图片预览';
    dom.lightbox.hidden = false;
    window.setTimeout(() => dom.lightboxClose.focus(), 30);
  }

  function closeLightbox() {
    if (dom.lightbox.hidden) return;
    dom.lightbox.hidden = true;
    dom.lightboxImage.removeAttribute('src');
    if (lightboxReturnFocus && typeof lightboxReturnFocus.focus === 'function') {
      lightboxReturnFocus.focus({ preventScroll: true });
    }
    lightboxReturnFocus = null;
  }

  /* =========================================================
     输入区
     ========================================================= */
  function resizeComposer() {
    dom.messageInput.style.height = 'auto';
    if (!dom.messageInput.value) {
      dom.messageInput.style.height = '';
      return;
    }
    dom.messageInput.style.height = `${Math.min(dom.messageInput.scrollHeight, 150)}px`;
  }

  function updateSendButton() {
    const hasContent = dom.messageInput.value.trim().length > 0;
    const canSend = hasContent && !isAiResponding;
    dom.sendButton.disabled = !canSend;
    dom.sendButton.classList.toggle('is-active', canSend);
  }

  function sendTextMessage() {
    const text = dom.messageInput.value.trim();
    if (!text) return;

    if (!isBackendAvailable()) {
      showToast('请先运行 node server.js，再访问 http://localhost:3000');
      return;
    }

    if (isAiResponding) {
      showToast('甄嬛正在回复，请稍候。');
      return;
    }

    appendMessage({ kind: 'text', from: 'me', text });
    dom.messageInput.value = '';
    resizeComposer();
    updateSendButton();
    closeEmojiPanel();
    dom.messageInput.focus({ preventScroll: true });
    void requestAiReply(text);
  }

  function closeEmojiPanel() {
    dom.emojiPanel.hidden = true;
    dom.emojiButton.classList.remove('is-active');
    dom.emojiButton.setAttribute('aria-expanded', 'false');
  }

  function renderEmojiPanel() {
    dom.emojiPanel.innerHTML = EMOJIS
      .map((emoji) => `<button class="emoji-item" type="button" data-emoji="${emoji}" aria-label="表情 ${emoji}">${emoji}</button>`)
      .join('');
  }

  function toggleEmojiPanel() {
    const willOpen = dom.emojiPanel.hidden;
    closeAllMenus();
    dom.emojiPanel.hidden = !willOpen;
    dom.emojiButton.classList.toggle('is-active', willOpen);
    dom.emojiButton.setAttribute('aria-expanded', String(willOpen));
    if (willOpen && isMobileLayout()) {
      window.setTimeout(() => {
        dom.emojiPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 40);
    }
  }

  function insertEmoji(emoji) {
    const input = dom.messageInput;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = `${input.value.slice(0, start)}${emoji}${input.value.slice(end)}`;
    const cursor = start + emoji.length;
    input.focus({ preventScroll: true });
    input.setSelectionRange(cursor, cursor);
    resizeComposer();
    updateSendButton();
  }

  function handleImageFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择图片文件');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      showToast('图片不能超过 12 MB');
      return;
    }

    const src = URL.createObjectURL(file);
    appendMessage({
      kind: 'image',
      from: 'me',
      src,
      alt: file.name || '聊天图片',
    });
    showToast('图片已发送');
  }

  function handleAttachment(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast('文件不能超过 20 MB');
      return;
    }

    const extension = file.name.includes('.')
      ? file.name.split('.').pop().slice(0, 4).toUpperCase()
      : 'FILE';

    appendMessage({
      kind: 'file',
      from: 'me',
      name: file.name,
      size: formatFileSize(file.size),
      ext: extension,
    });
    showToast('文件已添加到聊天');
  }

  /* =========================================================
     导出 / 清空
     ========================================================= */
  function exportCurrentConversation() {
    const conversation = getActiveConversation();
    if (!conversation) return;

    const lines = [
      `聊天记录：${conversation.name}`,
      `导出时间：${new Date().toLocaleString('zh-CN')}`,
      '',
    ];

    conversation.messages.forEach((message) => {
      if (message.kind === 'date') {
        lines.push(`—— ${message.label} ——`);
        return;
      }

      const person = getMessagePerson(message, conversation);
      const sender = message.from === 'me' ? '我' : (message.sender || person.name);

      if (message.kind === 'image') {
        lines.push(`${sender}: [图片]`);
      } else if (message.kind === 'file') {
        lines.push(`${sender}: [文件] ${message.name} (${message.size || '未知大小'})`);
      } else if (message.kind === 'voice') {
        lines.push(`${sender}: [语音] ${message.duration}″`);
      } else {
        lines.push(`${sender}: ${message.text}`);
      }
    });

    const blob = new Blob([`\ufeff${lines.join('\r\n')}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${conversation.name}-聊天记录.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('聊天记录已导出');
  }

  function clearCurrentConversation() {
    const conversation = getActiveConversation();
    if (!conversation) return;

    openConfirm({
      title: '清空聊天记录？',
      message: `“${conversation.name}”中的消息将被清空，此操作无法撤销。`,
      confirmLabel: '清空',
      onConfirm: async () => {
        abortAiResponse();
        try {
          const response = await fetch('/api/chat/history', {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
          });

          if (response.status === 401) {
            handleSessionExpired();
            return;
          }

          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(payload.error || '清空失败，请稍后再试。');
          }

          applyHistoryPayload(payload);
          showToast('聊天记录已清空');
          dom.messageInput.focus({ preventScroll: true });
        } catch (error) {
          showToast(error.message || '聊天记录清空失败，请稍后再试。');
        }
      },
    });
  }

  /* =========================================================
     事件绑定
     ========================================================= */
  dom.loginForm.addEventListener('submit', handleLoginSubmit);

  dom.accountInput.addEventListener('input', clearLoginError);
  dom.passwordInput.addEventListener('input', clearLoginError);

  dom.togglePassword.addEventListener('click', () => {
    const isPassword = dom.passwordInput.type === 'password';
    dom.passwordInput.type = isPassword ? 'text' : 'password';
    dom.passwordEyeIcon.setAttribute('href', isPassword ? '#i-eye-off' : '#i-eye');
    dom.togglePassword.setAttribute('aria-label', isPassword ? '隐藏密码' : '显示密码');
    dom.togglePassword.title = isPassword ? '隐藏密码' : '显示密码';
    dom.passwordInput.focus({ preventScroll: true });
    const length = dom.passwordInput.value.length;
    dom.passwordInput.setSelectionRange(length, length);
  });

  dom.fillDemoBtn.addEventListener('click', () => {
    dom.accountInput.value = DEMO_CREDENTIALS.account;
    dom.passwordInput.value = DEMO_CREDENTIALS.password;
    resetPasswordVisibility();
    clearLoginError();
    dom.fillDemoBtn.blur();
    dom.loginButton.focus();
    showToast('已填入演示账号，点击“登录”继续');
  });

  dom.quickLoginBtn.addEventListener('click', () => {
    showToast('快捷登录为演示占位，请使用密码登录');
  });

  dom.loginCard.addEventListener('animationend', (event) => {
    if (event.animationName === 'card-shake') {
      dom.loginCard.classList.remove('is-shaking');
    }
  });

  dom.messagesRailButton.addEventListener('click', () => setMainView('chat'));
  dom.contactsRailButton.addEventListener('click', () => setMainView('contacts'));

  dom.profileButton.addEventListener('click', toggleProfileMenu);
  dom.moreButton.addEventListener('click', toggleMoreMenu);
  dom.logoutButton.addEventListener('click', logout);
  dom.menuLogoutButton.addEventListener('click', logout);

  dom.contextClearChatButton.addEventListener('click', () => {
    closeContextMenu();
    clearCurrentConversation();
  });

  dom.chatMain.addEventListener('contextmenu', (event) => {
    if (event.target.closest('input, textarea')) return;
    event.preventDefault();
    openContextMenuAt(event.clientX, event.clientY);
  });

  dom.messagePane.addEventListener('scroll', closeContextMenu, { passive: true });

  dom.contactsSearchInput.addEventListener('input', renderContacts);

  dom.contactsSearchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.contactsSearchInput.value) {
      event.preventDefault();
      clearContactsSearch({ focus: true });
    }
  });

  dom.contactsSearchClear.addEventListener('click', () => {
    clearContactsSearch({ focus: true });
  });

  dom.contactsToggle.addEventListener('click', () => {
    const collapsed = dom.contactsSidebar.classList.toggle('is-collapsed');
    dom.contactsToggle.setAttribute('aria-expanded', String(!collapsed));
  });

  dom.contactsList.addEventListener('click', (event) => {
    const target = event.target.closest('[data-contact-id]');
    if (target) openContactChat(target.dataset.contactId);
  });

  dom.exportChatButton.addEventListener('click', () => {
    closeMoreMenu();
    exportCurrentConversation();
  });

  dom.clearChatButton.addEventListener('click', () => {
    closeMoreMenu();
    clearCurrentConversation();
  });

  dom.searchInput.addEventListener('input', renderConversationList);

  dom.searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.searchInput.value) {
      event.preventDefault();
      clearConversationSearch({ focus: true });
    }
  });

  dom.clearSearchButton.addEventListener('click', () => {
    clearConversationSearch({ focus: true });
  });

  dom.newChatButton.addEventListener('click', () => {
    showToast('发起聊天功能为演示占位');
  });

  dom.chatSearchButton.addEventListener('click', focusConversationSearch);

  dom.conversationList.addEventListener('click', (event) => {
    const target = event.target.closest('[data-conversation-id]');
    if (target) selectConversation(target.dataset.conversationId);
  });

  dom.backButton.addEventListener('click', () => {
    dom.chatView.classList.remove('is-chat-open');
    closeAllMenus();
    closeEmojiPanel();
  });

  dom.emojiButton.addEventListener('click', toggleEmojiPanel);

  dom.emojiPanel.addEventListener('click', (event) => {
    const target = event.target.closest('[data-emoji]');
    if (target) insertEmoji(target.dataset.emoji);
  });

  dom.imageButton.addEventListener('click', () => {
    closeEmojiPanel();
    dom.imageInput.click();
  });

  dom.fileButton.addEventListener('click', () => {
    closeEmojiPanel();
    dom.fileInput.click();
  });

  dom.screenshotButton.addEventListener('click', () => {
    showToast('截图功能请在桌面客户端使用');
  });

  dom.micButton.addEventListener('click', () => {
    showToast('语音录制为演示占位');
  });

  dom.voiceButton.addEventListener('click', () => {
    showToast('语音输入为演示占位');
  });

  dom.imageInput.addEventListener('change', () => {
    const [file] = dom.imageInput.files || [];
    handleImageFile(file);
    dom.imageInput.value = '';
  });

  dom.fileInput.addEventListener('change', () => {
    const [file] = dom.fileInput.files || [];
    handleAttachment(file);
    dom.fileInput.value = '';
  });

  dom.messageInput.addEventListener('input', () => {
    updateSendButton();
    resizeComposer();
  });

  dom.messageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      sendTextMessage();
    }
  });

  dom.sendButton.addEventListener('click', sendTextMessage);

  dom.messageList.addEventListener('click', (event) => {
    const target = event.target.closest('[data-lightbox-image]');
    if (!target) return;
    const image = target.querySelector('img');
    openLightbox(target.dataset.lightboxImage, image ? image.alt : '聊天图片预览');
  });

  dom.lightboxClose.addEventListener('click', closeLightbox);
  dom.lightbox.addEventListener('click', (event) => {
    if (event.target === dom.lightbox) closeLightbox();
  });

  dom.cancelConfirmButton.addEventListener('click', closeConfirm);
  dom.acceptConfirmButton.addEventListener('click', () => {
    const action = pendingConfirm;
    dom.confirmOverlay.hidden = true;
    pendingConfirm = null;
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') {
      modalReturnFocus.focus({ preventScroll: true });
    }
    modalReturnFocus = null;
    if (typeof action === 'function') action();
  });

  dom.confirmOverlay.addEventListener('click', (event) => {
    if (event.target === dom.confirmOverlay) closeConfirm();
  });

  document.addEventListener('mousedown', (event) => {
    if (!dom.contextMenu.hidden && !dom.contextMenu.contains(event.target)) {
      closeContextMenu();
    }
  });

  document.addEventListener('click', (event) => {
    const toastTarget = event.target.closest('[data-toast]');
    if (toastTarget) showToast(toastTarget.dataset.toast);

    if (!dom.contextMenu.hidden && !dom.contextMenu.contains(event.target)) {
      closeContextMenu();
    }

    if (
      !dom.profileMenu.hidden
      && !dom.profileMenu.contains(event.target)
      && !dom.profileButton.contains(event.target)
    ) {
      closeProfileMenu();
    }

    if (
      !dom.moreMenu.hidden
      && !dom.moreMenu.contains(event.target)
      && !dom.moreButton.contains(event.target)
    ) {
      closeMoreMenu();
    }

    if (
      !dom.emojiPanel.hidden
      && !dom.emojiPanel.contains(event.target)
      && !dom.emojiButton.contains(event.target)
    ) {
      closeEmojiPanel();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    if (!dom.lightbox.hidden) {
      event.preventDefault();
      closeLightbox();
      return;
    }

    if (!dom.confirmOverlay.hidden) {
      event.preventDefault();
      closeConfirm();
      return;
    }

    if (!dom.emojiPanel.hidden) {
      event.preventDefault();
      closeEmojiPanel();
      return;
    }

    if (!dom.contextMenu.hidden) {
      event.preventDefault();
      closeContextMenu();
      return;
    }

    if (!dom.moreMenu.hidden || !dom.profileMenu.hidden) {
      event.preventDefault();
      closeAllMenus();
      return;
    }

    if (activeView === 'contacts') {
      if (dom.contactsSearchInput.value) {
        event.preventDefault();
        clearContactsSearch({ focus: true });
        return;
      }
      event.preventDefault();
      setMainView('chat');
      return;
    }

    if (dom.searchInput.value) {
      event.preventDefault();
      clearConversationSearch({ focus: true });
      return;
    }

    if (isMobileLayout() && dom.chatView.classList.contains('is-chat-open')) {
      event.preventDefault();
      dom.chatView.classList.remove('is-chat-open');
    }
  });

  window.addEventListener('resize', () => {
    closeContextMenu();

    if (!isMobileLayout() && !dom.chatView.hidden) {
      // 回到桌面布局时，确保两个面板都可见。
      dom.chatView.classList.remove('is-chat-open');
    }

    if (isMobileLayout() && !dom.chatView.hidden && activeView === 'contacts') {
      // 移动端不显示左侧栏，退出联系人视图以避免无法返回。
      setMainView('chat');
    }
  });

  /* =========================================================
     初始化
     ========================================================= */
  renderEmojiPanel();
  renderContacts();
  renderConversationList();
  renderChat({ scroll: false });
  updateSendButton();

  if (!isMobileLayout()) {
    window.setTimeout(() => dom.accountInput.focus({ preventScroll: true }), 380);
  }
})();
