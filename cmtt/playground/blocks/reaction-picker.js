(() => {
  let nextId = 0;
  const sectionTopInset = 10;

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    if (tag === 'button') element.type = 'button';
    return element;
  }

  function appendIcon(element, item, lazy = false) {
    if (item.src) {
      const image = document.createElement('img');
      image.src = item.src;
      image.alt = '';
      image.decoding = 'async';
      if (lazy) image.loading = 'lazy';
      element.append(image);
    } else if (item.icon instanceof SVGElement) {
      const icon = item.icon.cloneNode(true);
      icon.setAttribute('aria-hidden', 'true');
      element.append(icon);
    } else {
      const icon = createElement('span', '', item.icon);
      icon.setAttribute('aria-hidden', 'true');
      element.append(icon);
    }
  }

  const normalize = (text) => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');

  class ReactionPicker {
    #anchor = null;
    #listeners = null;
    #selected = new Set();
    #packTabs = new Map();
    #sections = new Map();

    constructor({ packs, onSelect, onUnlock, mount = document.body }) {
      this.packs = packs.filter((pack) => pack.items.length);
      this.onSelect = onSelect;
      this.onUnlock = onUnlock;

      this.panel = createElement('div', 'reaction-picker');
      this.panel.id = `reaction-picker-${++nextId}`;
      this.panel.setAttribute('popover', 'manual');
      this.panel.setAttribute('role', 'dialog');
      this.panel.setAttribute('aria-label', 'Выбрать реакцию');

      const header = createElement('div', 'reaction-picker__header');
      this.searchButton = createElement('button', 'reaction-picker__tab');
      this.searchButton.setAttribute('aria-label', 'Поиск');
      this.searchButton.title = 'Поиск';
      this.searchButton.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12m-8 6a8 8 0 1 1 14.32 4.905l3.387 3.388a1 1 0 0 1-1.414 1.414l-3.387-3.387A8 8 0 0 1 3 11"/></svg>';
      this.searchButton.addEventListener('click', () => this.#setSearch(true));

      this.tabs = createElement('div', 'reaction-picker__tabs');
      this.tabs.setAttribute('role', 'group');
      this.tabs.setAttribute('aria-label', 'Наборы реакций');
      this.tabs.addEventListener('scroll', () => this.#syncTabEdges(), { passive: true });
      this.tabs.addEventListener('wheel', (event) => {
        if (event.ctrlKey || event.deltaX || !event.deltaY) return;
        const before = this.tabs.scrollLeft;
        const step = event.deltaMode === 0 ? event.deltaY : Math.sign(event.deltaY) * 36;
        this.tabs.scrollLeft += step;
        if (this.tabs.scrollLeft !== before) event.preventDefault();
      }, { passive: false });
      for (const pack of this.packs) {
        const tab = createElement('button', 'reaction-picker__tab');
        tab.title = pack.tabLabel ?? pack.label;
        tab.setAttribute('aria-label', tab.title);
        appendIcon(tab, pack);
        if (pack.badge || pack.locked) {
          const badge = createElement('span', 'reaction-picker__badge');
          badge.innerHTML = '<svg viewBox="0 0 16 16"><path fill="#158BFF" stroke="white" stroke-width="1.5" stroke-linejoin="round" d="m8 2 6 5-6 7-6-7z"/><path fill="#9BDFFF" d="m8 3 4.8 4H3.2z"/><path fill="#005CD3" d="M8 7h4.8L8 12z"/></svg>';
          badge.setAttribute('aria-hidden', 'true');
          tab.append(badge);
        }
        tab.addEventListener('click', () => {
          const section = this.#sections.get(pack.id);
          this.scroll.scrollTop += section.getBoundingClientRect().top - this.scroll.getBoundingClientRect().top - sectionTopInset;
          this.#syncTabs();
        });
        this.#packTabs.set(pack.id, tab);
        this.tabs.append(tab);
      }

      this.search = createElement('div', 'reaction-picker__search');
      this.input = createElement('input', '');
      this.input.type = 'search';
      this.input.placeholder = 'Поиск';
      this.input.setAttribute('aria-label', 'Поиск реакций');
      this.input.addEventListener('input', () => this.#render());
      const cancel = createElement('button', 'reaction-picker__action', 'Отмена');
      cancel.addEventListener('click', () => this.#setSearch(false));
      this.search.append(this.input, cancel);
      this.search.hidden = true;

      this.scroll = createElement('div', 'reaction-picker__scroll');
      this.scroll.addEventListener('scroll', () => this.#syncTabs(), { passive: true });
      header.append(this.searchButton, this.tabs, this.search);
      this.panel.append(header, this.scroll);
      mount.append(this.panel);
    }

    open(anchor, { selectedIds = [] } = {}) {
      if (this.#anchor === anchor) {
        this.close();
        return;
      }

      this.close({ restoreFocus: false });
      this.#anchor = anchor;
      this.#selected = new Set(selectedIds);
      anchor.setAttribute('aria-haspopup', 'dialog');
      anchor.setAttribute('aria-expanded', 'true');
      anchor.setAttribute('aria-controls', this.panel.id);
      this.#setSearch(false, false);
      this.panel.showPopover();
      this.#position();
      if (this.#anchor !== anchor) return;
      this.tabs.scrollLeft = 0;
      this.#syncTabs();
      this.searchButton.focus({ preventScroll: true });

      this.#listeners = new AbortController();
      const { signal } = this.#listeners;
      const move = () => this.#position();
      window.addEventListener('resize', () => {
        move();
        this.#syncTabEdges();
      }, { signal });
      window.addEventListener('scroll', move, { capture: true, passive: true, signal });
      document.addEventListener('pointerdown', (event) => {
        const path = event.composedPath();
        if (!path.includes(this.panel) && !path.includes(this.#anchor)) this.close({ restoreFocus: false });
      }, { capture: true, signal });
      document.addEventListener('focusin', (event) => {
        const path = event.composedPath();
        if (!path.includes(this.panel) && !path.includes(this.#anchor)) this.close({ restoreFocus: false });
      }, { signal });
      document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        this.close();
      }, { signal });
    }

    close({ restoreFocus = true } = {}) {
      const anchor = this.#anchor;
      if (!anchor) return;
      this.#anchor = null;
      this.#listeners?.abort();
      this.#listeners = null;
      anchor.setAttribute('aria-expanded', 'false');
      this.panel.hidePopover();
      if (restoreFocus) anchor.focus({ preventScroll: true });
    }

    destroy() {
      this.close({ restoreFocus: false });
      this.panel.remove();
    }

    #position() {
      const rect = this.#anchor.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      if (!this.#anchor.isConnected || rect.bottom <= 0 || rect.top >= clientHeight || rect.right <= 0 || rect.left >= clientWidth) {
        this.close({ restoreFocus: false });
        return;
      }
      const width = this.panel.offsetWidth;
      const height = this.panel.offsetHeight;
      const margin = 8;
      const above = rect.top - margin;
      const below = clientHeight - rect.bottom - margin;
      const fitsAbove = above >= height || (below < height && above > below);
      const top = fitsAbove ? rect.top - height - margin : rect.bottom + margin;
      const left = (rect.left + rect.right - width) / 2;
      this.panel.style.top = `${Math.max(margin, Math.min(top, clientHeight - height - margin))}px`;
      this.panel.style.left = `${Math.max(margin, Math.min(left, clientWidth - width - margin))}px`;
    }

    #setSearch(active, focus = true) {
      this.search.hidden = !active;
      this.panel.classList.toggle('reaction-picker--browse', !active);
      this.searchButton.hidden = active;
      this.tabs.hidden = active;
      this.input.value = '';
      if (!active) this.tabs.scrollLeft = 0;
      this.#render();
      if (focus) (active ? this.input : this.searchButton).focus({ preventScroll: true });
    }

    #syncTabs() {
      this.panel.classList.toggle('reaction-picker--scrolled', this.scroll.scrollTop > 0);
      if (this.tabs.hidden || !this.#sections.size) return;
      const viewport = this.scroll.getBoundingClientRect();
      let active = this.#sections.keys().next().value;
      for (const [id, section] of this.#sections) {
        if (section.getBoundingClientRect().top > viewport.top + sectionTopInset + 1) break;
        active = id;
      }
      const tab = this.#packTabs.get(active);
      if (!tab.hasAttribute('aria-current')) {
        this.tabs.querySelector('[aria-current]')?.removeAttribute('aria-current');
        tab.setAttribute('aria-current', 'true');
        const bounds = this.tabs.getBoundingClientRect();
        const button = tab.getBoundingClientRect();
        if (button.left < bounds.left + 12) this.tabs.scrollLeft += button.left - bounds.left - 12;
        if (button.right > bounds.right - 12) this.tabs.scrollLeft += button.right - bounds.right + 12;
      }
      this.#syncTabEdges();
    }

    #syncTabEdges() {
      const { scrollLeft, clientWidth, scrollWidth } = this.tabs;
      this.tabs.toggleAttribute('data-scroll-start', scrollLeft > 1);
      this.tabs.toggleAttribute('data-scroll-end', scrollLeft + clientWidth < scrollWidth - 1);
    }

    #render() {
      const query = normalize(this.input.value.trim());
      this.scroll.replaceChildren();
      this.#sections.clear();
      for (const pack of this.packs) {
        const items = query ? pack.items.filter((item) =>
          normalize([item.label, pack.label, ...(item.keywords ?? [])].join(' ')).includes(query)
        ) : pack.items;
        if (!items.length) continue;

        const section = createElement('section', 'reaction-picker__section');
        const header = createElement('div', 'reaction-picker__section-header');
        header.append(createElement('h2', 'reaction-picker__title', pack.label));
        if (pack.locked && this.onUnlock) {
          const unlock = createElement('button', 'reaction-picker__action', 'Разблокировать');
          unlock.addEventListener('click', () => this.#activate(pack, null));
          header.append(unlock);
        }
        const grid = createElement('div', 'reaction-picker__grid');
        for (const item of items) {
          const button = createElement('button', 'reaction-picker__item');
          const label = pack.locked ? `${item.label} (закрытый набор)` : item.label;
          button.title = label;
          button.setAttribute('aria-label', label);
          if (pack.locked) button.disabled = !this.onUnlock;
          else button.setAttribute('aria-pressed', String(this.#selected.has(item.id)));
          appendIcon(button, item, true);
          button.addEventListener('click', () => this.#activate(pack, item));
          grid.append(button);
        }
        section.append(header, grid);
        this.scroll.append(section);
        this.#sections.set(pack.id, section);
      }

      if (!this.#sections.size) {
        const empty = createElement('p', 'reaction-picker__empty', query ? 'Ничего не найдено' : 'Реакций пока нет');
        empty.setAttribute('role', 'status');
        this.scroll.append(empty);
      }
      this.scroll.scrollTop = 0;
      this.#syncTabs();
    }

    #activate(pack, reaction) {
      const anchor = this.#anchor;
      this.close();
      if (pack.locked) this.onUnlock?.({ pack, reaction, anchor });
      else this.onSelect?.({ reaction, anchor, selected: this.#selected.has(reaction.id) });
    }
  }

  window.ReactionPicker = ReactionPicker;
})();
