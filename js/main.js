(() => {
  'use strict';

  /**
   * Where each kind of form is sent (POST, JSON with the field names as keys).
   * While an address is empty nothing leaves the browser and the form says so.
   *   consult   "Đăng ký tư vấn" on every page: name, birthYear, phone
   *   register  "Đăng ký thi tập trung": round, name, email, phone, nickname, showNickname
   *   exam      "Vào thi trải nghiệm": exam, name, email. The reply is JSON with the `url` of the exam to go to.
   */
  const FORM_ENDPOINTS = { consult: '', register: '', exam: '' };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Links without a page yet: don't jump to the top ---------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('a[href="#"]')) e.preventDefault();
  });

  /* ---------- Header: background on scroll, mobile menu ---------- */
  const header = $('#header');
  const nav = $('#nav');
  const burger = $('.burger');

  const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
  };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', (e) => { if (!header.contains(e.target)) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });

  /* ---------- Count-up numbers ---------- */
  const format = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');

  const countUp = (el, duration = 1400) => {
    const end = Number(el.dataset.count);
    // Hold the final width so the text next to the number doesn't shift
    el.style.minWidth = `${el.getBoundingClientRect().width}px`;
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min((now - start) / duration, 1);
      el.textContent = format(end * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(frame);
      else el.style.minWidth = '';
    };
    requestAnimationFrame(frame);
  };

  /* ---------- Scroll reveal ---------- */
  $$('.chart__bars span').forEach((bar, i) => bar.style.setProperty('--n', i));

  const reveal = new IntersectionObserver((entries) => {
    entries.filter((en) => en.isIntersecting).forEach(({ target }) => {
      reveal.unobserve(target);
      target.classList.add('is-in');
      if (!reduceMotion) $$('[data-count]', target).forEach((el) => countUp(el));
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal]').forEach((el) => reveal.observe(el));

  /* ---------- Segmented controls ----------
     role="tablist": each button shows its own panel. Otherwise the buttons are a filter.
     Both fire "segment" on the control, with the chosen button in event.detail. */
  $$('.tabs').forEach((tabs) => {
    const btns = $$('.tabs__btn', tabs);
    const isTabList = tabs.getAttribute('role') === 'tablist';

    const movePill = () => {
      const active = $('.tabs__btn.is-active', tabs);
      tabs.style.setProperty('--x', `${active.offsetLeft}px`);
      tabs.style.setProperty('--w', `${active.offsetWidth}px`);
    };
    const select = (btn) => {
      btns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        if (!isTabList) { b.setAttribute('aria-pressed', on); return; }
        b.setAttribute('aria-selected', on);
        b.tabIndex = on ? 0 : -1;
        document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
      });
      movePill();
      tabs.dispatchEvent(new CustomEvent('segment', { detail: btn }));
    };
    btns.forEach((btn) => btn.addEventListener('click', () => select(btn)));
    if (isTabList) {
      tabs.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        const next = btns[(btns.indexOf(document.activeElement) + step + btns.length) % btns.length];
        next.focus();
        select(next);
      });
    }
    movePill();
    document.fonts?.ready.then(() => {
      movePill();
      requestAnimationFrame(() => tabs.classList.add('is-ready'));
    });
    addEventListener('resize', movePill);
  });

  /* ---------- Popups ----------
     data-open="dialog-id" opens one; data-fill='{"field":"value"}' also fills its hidden fields. */
  const openDialog = (dialog, fill = {}) => {
    Object.entries(fill).forEach(([name, value]) => { $(`[name="${name}"]`, dialog).value = value; });
    const status = $('.form__status', dialog);
    if (status) status.hidden = true;
    dialog.showModal();
  };
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener) openDialog(document.getElementById(opener.dataset.open), JSON.parse(opener.dataset.fill || '{}'));
    if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
  });
  $$('dialog').forEach((dialog) => {
    // Only a press that starts on the backdrop closes it, not a text selection that ends there
    dialog.addEventListener('pointerdown', (e) => {
      const box = dialog.getBoundingClientRect();
      const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
      if (e.target === dialog && !inside) dialog.close();
    });
  });

  /* ---------- FAQ accordion (one open at a time) ---------- */
  const faqItems = $$('.faq__item');
  const setFaq = (item, open) => {
    item.classList.toggle('is-open', open);
    $('button', item).setAttribute('aria-expanded', open);
  };
  faqItems.forEach((item) => {
    $('button', item).addEventListener('click', () => {
      const open = !item.classList.contains('is-open');
      faqItems.forEach((other) => setFaq(other, other === item && open));
    });
  });

  /* ---------- Forms ---------- */
  const rules = {
    name: (v) => (v.length < 2 ? 'Vui lòng nhập họ và tên.' : ''),
    birthYear: (v) => (v && !/^(19[5-9]\d|20[01]\d)$/.test(v) ? 'Năm sinh chưa đúng, ví dụ: 2009.' : ''),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Email chưa đúng, ví dụ: ten@gmail.com.'),
    phone: (v) => (/^(0|\+?84)\d{9}$/.test(v.replace(/[\s.-]/g, '')) ? '' : 'Số điện thoại gồm 10 số, ví dụ: 0912 345 678.'),
  };

  const validate = (input) => {
    const message = rules[input.name]?.(input.value.trim()) ?? '';
    const field = input.closest('.field');
    field.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', Boolean(message));
    $('.field__err', field).textContent = message;
    return !message;
  };

  $$('form[data-form]').forEach((form) => {
    const kind = form.dataset.form;
    const endpoint = FORM_ENDPOINTS[kind];
    const status = $('.form__status', form);
    const submit = $('button[type="submit"]', form);

    const showStatus = (message, isError = false) => {
      status.textContent = message;
      status.classList.toggle('is-error', isError);
      status.hidden = false;
    };

    const inputs = $$('.field input', form);
    inputs.forEach((input) => {
      input.addEventListener('blur', () => { if (input.value) validate(input); });
      input.addEventListener('input', () => {
        if (input.closest('.field').classList.contains('is-invalid')) validate(input);
      });
      input.addEventListener('animationend', () => input.closest('.field').classList.remove('is-shaking'));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.hidden = true;
      const invalid = inputs.filter((input) => !validate(input));
      if (invalid.length) {
        invalid.forEach((input) => input.closest('.field').classList.add('is-shaking'));
        invalid[0].focus();
        return;
      }

      if (!endpoint) {
        showStatus('Bản demo: form chưa kết nối máy chủ nên thông tin chưa được gửi đi.');
        return;
      }

      submit.disabled = true;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (kind === 'exam') {
          location.assign((await res.json()).url);
          return;
        }
        form.reset();
        if (form.dataset.success) {
          form.closest('dialog').close();
          openDialog(document.getElementById(form.dataset.success));
          return;
        }
        showStatus('Đã nhận thông tin! Chuyên viên Empire sẽ gọi lại cho bạn trong 15 phút.');
      } catch {
        showStatus('Chưa gửi được thông tin. Bạn vui lòng thử lại sau ít phút.', true);
      } finally {
        submit.disabled = false;
      }
    });
  });
})();
