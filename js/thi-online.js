/* Thi thử tập trung: exam schedule and leaderboard search. Load after main.js. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* "Đặng" matches "dang": compare without case, accents and extra spaces */
  const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
  /* Every typed word has to appear, in any order: "đề 1" finds "Đề VACT số 01" */
  const matches = (text, query) => query.split(' ').every((word) => plain(text).includes(word));

  /* ---------- Lịch thi: the cards live in the HTML, one list per status ---------- */
  const rounds = $('#lich-thi');
  if (rounds) {
    const search = $('.search input', rounds);
    const count = $('.toolbar__count', rounds);

    /* Registration deadlines. While developing, ?ngay=2026-10-09 shows the page as it is on that day. */
    const local = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    const preview = local && new URLSearchParams(location.search).get('ngay');
    const today = preview ? new Date(`${preview}T00:00`) : new Date();
    today.setHours(0, 0, 0, 0);
    const SOON = 7; // days left when the badge turns amber

    $$('.session', rounds).forEach((card, i) => {
      const [year, month, day] = card.dataset.deadline.split('-');
      const left = Math.round((new Date(year, month - 1, day) - today) / 864e5);
      if (left < 0) { card.remove(); return; }
      const badge = document.createElement('span');
      badge.className = `tag ${left <= SOON ? 'tag--deadline' : ''}`;
      badge.textContent = left ? `Còn ${left} ngày` : 'Hôm nay';
      $('.session__deadline', card).append(`Đóng ${day}/${month}`, badge);
      card.style.setProperty('--n', i);
      card.hidden = false;
    });
    const hasOpen = Boolean($('.session', rounds));
    $$('[data-if-open]', rounds).forEach((el) => { if ((el.dataset.ifOpen === 'yes') !== hasOpen) el.remove(); });
    $$('[data-show-tab]', rounds).forEach((btn) => btn.addEventListener('click', () => {
      const tab = document.getElementById(btn.dataset.showTab);
      tab.click();
      tab.focus();
    }));

    const tabs = $$('.tabs__btn', rounds).map((btn) => {
      const panel = document.getElementById(btn.getAttribute('aria-controls'));
      return { btn, cards: $$('.sitting, .session', panel), notice: $('.notice', panel), noResult: $('.no-result', panel), found: 0 };
    });

    const update = () => {
      const query = plain(search.value);
      tabs.forEach((tab) => {
        tab.found = 0;
        tab.cards.forEach((card) => {
          const hit = matches($('h3', card).textContent, query);
          card.hidden = !hit;
          tab.found += hit;
        });
        if (tab.notice) tab.notice.hidden = tab.cards.length > 0 || Boolean(query);
        tab.noResult.hidden = !query || tab.found > 0;
      });
      const active = tabs.find((tab) => tab.btn.classList.contains('is-active'));
      count.textContent = `${active.found} đợt ${active.btn.textContent.toLowerCase()}`;
      return active;
    };

    search.addEventListener('input', () => {
      const active = update();
      // Nothing here but found under another status: go there
      const other = search.value.trim() && !active.found && tabs.find((tab) => tab.found);
      if (other) other.btn.click();
    });
    $('.tabs', rounds).addEventListener('segment', update);
    update();
  }

  /* ---------- Bảng xếp hạng: search covers the podium too ---------- */
  const board = $('#bang-xep-hang');
  if (board) {
    const rows = $$('.rank', board);
    const people = $$('.podium__person', board);
    const noResult = $('.no-result', board);
    $('.search input', board).addEventListener('input', (e) => {
      const query = plain(e.target.value);
      let found = 0;
      rows.forEach((row) => {
        // The top three rows only show up in search results: normally they stand on the podium
        const hit = query ? matches($('.rank__name', row).textContent, query) : !('top' in row.dataset);
        row.hidden = !hit;
        found += hit;
      });
      people.forEach((person) => person.classList.toggle('is-dim', !matches($('strong', person).textContent, query)));
      noResult.hidden = found > 0;
    });
  }
})();
