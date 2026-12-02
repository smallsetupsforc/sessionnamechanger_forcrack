// ==UserScript==
// @name         크랙 방 제목 표시
// @namespace    local.chirona.crack-room-title
// @version      1.1.2
// @updateURL    https://raw.githubusercontent.com/smallsetupsforc/sessionnamechanger_forcrack/main/crack-room-title.user.js
// @downloadURL  https://raw.githubusercontent.com/smallsetupsforc/sessionnamechanger_forcrack/main/crack-room-title.user.js
// @description  채팅방 위 가운데 제목(스토리명)을 내가 붙인 방 제목으로 바꿔 보여준다. 탭 제목과 위시 RP Manager 백업 불러오기 목록에도 방 제목을 표시한다.
// @match        https://crack.wrtn.ai/*
// @run-at       document-idle
// @grant        GM_info
// @sandbox      DOM
// @noframes
// ==/UserScript==

(function () {
  'use strict';
  if (window.__CRT_LOADED__) return;
  window.__CRT_LOADED__ = true;

  // ── 설정 ─────────────────────────────────────────────
  const CHANGE_TAB_TITLE = true; // 브라우저 탭 제목도 방 제목으로 (false로 두면 탭은 그대로)

  const SHOW_WISH_BACKUP_TITLES = true; // 위시 ‘백업 불러오기’의 방 제목도 표시

  // ── 크랙 쪽 접점 (사이트 개편되면 여기만 고치면 됨) ──
  const SEL = {
    header: '[class*="group/header"]',               // 채팅 화면 맨 위 줄
    headerTitleSpan: 'button > span.line-clamp-1',   // 그 안의 "스토리명 >" 버튼 글자
    sidebarItem: 'a[class*="chat-list-item"]',       // 왼쪽 채팅 목록 한 칸
  };
  const API = 'https://crack-api.wrtn.ai/crack-gen/v3/chats/';

  // ── 상태 ─────────────────────────────────────────────
  const apiCache = new Map(); // 방 id → { title, storyTitle }
  const pending = new Map(); // 채팅 헤더와 백업 목록이 진행 중인 조회를 공유
  const retryAfter = new Map();

  function currentRoomId() {
    const m = location.pathname.match(/\/(?:episodes|chats|c)\/([0-9a-f]{24})(?:\/|$)/i);
    return m ? m[1] : null;
  }

  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    try { return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; }
  }

  // 1순위: 왼쪽 목록에 떠 있는 내 방 제목 (이름 바꾸면 바로 반영됨)
  function titleFromSidebar(roomId) {
    for (const a of document.querySelectorAll(SEL.sidebarItem)) {
      if (a.origin !== location.origin) continue;
      const id = a.pathname.match(/\/(?:episodes|chats|c)\/([0-9a-f]{24})(?:\/|$)/i)?.[1];
      if (id?.toLowerCase() !== roomId.toLowerCase()) continue;
      for (const s of a.querySelectorAll('span')) {
        const t = s.textContent.trim();
        if (t && !s.children.length) return t; // 첫 번째 글자 있는 span = 방 제목
      }
    }
    return '';
  }

  // 목록에서 찾지 못한 방은 기존 크랙 방 정보 API로 조회한다.
  async function requestFromApi(roomId) {
    if (!/^[0-9a-f]{24}$/i.test(roomId)) return null;
    const cached = apiCache.get(roomId);
    if (cached && Date.now() - cached.at < 60000) return cached;
    if (pending.has(roomId)) return pending.get(roomId);
    if (Date.now() < (retryAfter.get(roomId) || 0)) return null;
    const token = getCookie('access_token');
    if (!token) return null;
    const request = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(API + roomId, {
          credentials: 'include',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          headers: { Authorization: 'Bearer ' + token, platform: 'web', 'wrtn-locale': 'ko-KR' },
          signal: controller.signal,
        });
        if (!response.ok) return null;
        const json = await response.json();
        const data = json && (json.data || json);
        const title = typeof data?.title === 'string' && data.title.trim();
        if (!title) return null;
        const info = { title, storyTitle: String(data.story?.title || data.story?.name || ''), at: Date.now() };
        apiCache.set(roomId, info);
        retryAfter.delete(roomId);
        return info;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
      }
    })();
    pending.set(roomId, request);
    try {
      const info = await request;
      if (!info) retryAfter.set(roomId, Date.now() + 60000);
      return info;
    } finally {
      pending.delete(roomId);
      schedule();
    }
  }

  // 위시 0.17.97 ‘백업 불러오기’. 원본 체크박스, option 값, 상태 배지는 위시가 관리한다.
  let lastDialog = null;
  function syncBackupDialog() {
    const dialog = document.getElementById('rpcm-import-backdrop');
    if (dialog === lastDialog) return;
    lastDialog = dialog;
    if (!dialog) return;

    const groups = new Map();
    function addTarget(key, textNode, prefix = '', suffix = '') {
      const [base, ...branch] = key.split('::');
      if (!/^[0-9a-f]{24}$/i.test(base) || textNode?.nodeType !== Node.TEXT_NODE) return;
      const id = base.toLowerCase();
      const branchLabel = branch.length ? ' · ' + branch.join('::') : '';
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push({ textNode, prefix, suffix: branchLabel + suffix });
    }
    for (const input of dialog.querySelectorAll('.rpcm-import-row input[data-room-id]')) {
      const row = input.closest('.rpcm-import-row');
      const label = row.querySelector('strong');
      addTarget(input.dataset.roomId, label?.firstChild, row.classList.contains('is-current') ? '● ' : '', ' ');
    }
    for (const option of dialog.querySelectorAll('select[data-import-preview-room] option')) {
      addTarget(option.value, option.firstChild);
    }
    const active = () => dialog.isConnected && dialog === lastDialog;
    function display(id, title) {
      if (!title || !active()) return;
      for (const { textNode, prefix, suffix } of groups.get(id)) {
        textNode.data = prefix + title + suffix;
      }
    }
    const missing = [];
    for (const id of groups.keys()) {
      const title = titleFromSidebar(id);
      if (title) display(id, title);
      else missing.push(id);
    }
    let next = 0;
    async function loadTitles() {
      while (active() && next < missing.length) {
        const id = missing[next++];
        const info = await requestFromApi(id);
        if (info) display(id, titleFromSidebar(id) || info.title);
      }
    }
    for (let i = 0; i < Math.min(2, missing.length); i++) void loadTitles();
  }

  if (SHOW_WISH_BACKUP_TITLES) {
    new MutationObserver(syncBackupDialog).observe(document.body, { childList: true });
    syncBackupDialog();
  }

  function findHeaderSpan() {
    const header = document.querySelector(SEL.header);
    if (!header) return null;
    return header.querySelector(SEL.headerTitleSpan);
  }

  // 원래 글자는 숨기고, 우리 글자를 옆에 끼운다 (React가 원래 글자를 마음대로 바꿔도 안 부딪히게)
  function showTitle(origSpan, title) {
    let mine = origSpan.parentElement.querySelector(':scope > .crt-title');
    if (!mine) {
      mine = document.createElement('span');
      mine.className = origSpan.className + ' crt-title';
      origSpan.after(mine);
    }
    if (mine.textContent !== title) mine.textContent = title;
    if (origSpan.style.display !== 'none') origSpan.style.display = 'none';
  }

  function restore() {
    document.querySelectorAll('.crt-title').forEach((el) => {
      const orig = el.previousElementSibling;
      if (orig) orig.style.display = '';
      el.remove();
    });
  }

  let lastStoryTitle = '';
  let lastSetDocTitle = '';
  let origDocTitle = '';

  function apply() {
    const roomId = currentRoomId();
    if (!roomId) { restore(); return; }

    let title = titleFromSidebar(roomId);
    const cached = apiCache.get(roomId);
    if (!title) {
      if (cached) title = cached.title;
      else requestFromApi(roomId);
    }

    const span = findHeaderSpan();
    if (!title) { restore(); return; } // 아직 모름 → 원래대로 둠 (엉뚱한 방 제목이 남지 않게)
    if (span) {
      lastStoryTitle = span.textContent.trim() || lastStoryTitle;
      showTitle(span, title);
    }

    if (CHANGE_TAB_TITLE) {
      const story = (cached && cached.storyTitle) || lastStoryTitle;
      const dt = document.title;
      if (dt !== lastSetDocTitle) origDocTitle = dt; // 크랙이 새로 정한 탭 제목
      const next = story && origDocTitle.includes(story) ? origDocTitle.replace(story, title) : origDocTitle;
      if (next !== dt) { lastSetDocTitle = next; document.title = next; }
    }
  }

  // 화면이 바뀔 때마다 너무 자주 돌지 않게 한 프레임에 한 번만
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    const run = () => { queued = false; apply(); };
    // 뒤에 깔린 탭에서는 프레임 타이머가 멈추므로 일반 타이머로 (탭 제목은 그때도 바뀌어야 함)
    if (document.hidden) setTimeout(run, 50); else requestAnimationFrame(run);
  }

  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true, subtree: true, characterData: true,
  });
  setInterval(schedule, 2000); // 방 이동을 놓쳤을 때 대비
  schedule();
})();
