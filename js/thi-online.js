/* Thi Online pages: exam rounds, leaderboard search and the exam library. Load after main.js. */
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
    const tabs = $$('.tabs__btn', rounds).map((btn) => {
      const panel = document.getElementById(btn.getAttribute('aria-controls'));
      return { btn, cards: $$('.sitting', panel), notice: $('.notice', panel), noResult: $('.no-result', panel), found: 0 };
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

  /* ---------- Kho đề ---------- */
  const library = $('#kho-de');
  if (library) {
    /* number, questions, attempts, and `true` when the exam needs an account */
    const EXAMS = [
      ['01', 117, 1190], ['19', 120, 327], ['18', 120, 106], ['17', 120, 91], ['16', 120, 43], ['15', 120, 84],
      ['14', 120, 14], ['13', 120, 13], ['12', 120, 2], ['11', 120, 16], ['10', 120, 17], ['09', 120, 18],
      ['08', 120, 7], ['07', 120, 13], ['06', 120, 9], ['05', 120, 16], ['04', 120, 25], ['03', 120, 43],
      ['02', 120, 134],
    ].map(([no, questions, attempts, account = false]) => ({ name: `Đề VACT số ${no}`, questions, attempts, account }));
    const MINUTES = 120;
    const PAGE = 6;
    const TILES = ['#e8f4ff', '#ebf9f5', '#f3eeff', '#fff3d9', '#ffefe9', '#e8f4ff'];

    const search = $('.search input', library);
    const list = $('.exams', library);
    const count = $('.toolbar__count', library);
    const more = $('.exams-more', library);
    const notice = $('.notice', library);
    const noResult = $('.no-result', library);
    let access = 'all';
    let shown = PAGE;

    const card = (exam, i) => `
      <li class="exam" style="--n:${i % PAGE};--tile:${TILES[i % PAGE]}">
        <div class="exam__head">
          <span class="exam__icon" aria-hidden="true">
            <img src="assets/thi/board.svg" alt="" width="33.1587" height="49.4213" style="left:14.33px;top:9.29px;rotate:-9deg">
            <img src="assets/thi/board-pencil.svg" alt="" width="5.06886" height="35.2708" style="left:45.31px;top:20.9px;rotate:24deg">
          </span>
          <div>
            <h3>${exam.name}</h3>
            <span class="tag tag--dot ${exam.account ? 'tag--amber' : 'tag--mint'}">${exam.account ? 'Cần tài khoản' : 'Mở cho khách'}</span>
          </div>
        </div>
        <ul class="exam__facts">
          <li><span class="icon18"><img src="assets/thi/clock.svg" alt="" width="16.4631" height="16.4631"></span>${MINUTES} phút</li>
          <li><span class="icon18"><img src="assets/thi/questions.svg" alt="" width="13.0569" height="16.4631"></span>${exam.questions} câu</li>
          <li><span class="icon18"><img src="assets/thi/people.svg" alt="" width="16.261" height="13.0088"></span>${exam.attempts.toLocaleString('vi-VN')} lượt thi</li>
        </ul>
        <button class="btn btn--filled btn--lg btn--block" type="button" data-open="dlg-exam" data-fill='{"exam":"${exam.name}"}' aria-label="Vào thi ngay, ${exam.name}">Vào thi ngay <span class="arrow" aria-hidden="true">→</span></button>
      </li>`;

    /* `from`: index of the first new card, so "Xem thêm" keeps the cards already on screen */
    const render = (from = 0) => {
      const query = plain(search.value);
      const pool = EXAMS.filter((exam) => access === 'all' || exam.account === (access === 'account'));
      const found = pool.filter((exam) => matches(exam.name, query));
      const html = found.slice(from, shown).map((exam, i) => card(exam, from + i)).join('');
      if (from) list.insertAdjacentHTML('beforeend', html);
      else list.innerHTML = html;

      const left = Math.max(found.length - shown, 0);
      count.textContent = `${found.length} đề thi`;
      more.hidden = !left;
      $('button', more).textContent = `Xem thêm ${left} đề`;
      list.hidden = !found.length;
      notice.hidden = pool.length > 0;
      noResult.hidden = !pool.length || found.length > 0;
    };

    $('button', more).addEventListener('click', () => {
      const from = shown;
      shown += PAGE;
      render(from);
      // The button moved down or went away: continue from the first new exam
      $$('.exam .btn', list)[from].focus({ preventScroll: true });
    });
    search.addEventListener('input', () => { shown = PAGE; render(); });
    $('.tabs', library).addEventListener('segment', (e) => { access = e.detail.dataset.access; shown = PAGE; render(); });
    $('[data-show-guest]', library).addEventListener('click', () => $('[data-access="guest"]', library).click());
    render();
  }
})();
