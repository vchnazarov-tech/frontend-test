(() => {
  const dialog = document.getElementById('neuro-search');
  const triggers = document.querySelectorAll('[aria-controls="neuro-search"]');
  const form = dialog.querySelector('form');
  const input = form.elements.q;
  const reset = dialog.querySelector('[data-search-reset]');
  const history = dialog.querySelector('[data-search-history]');
  const clearHistory = dialog.querySelector('[data-search-clear]');
  const example = dialog.querySelector('[data-search-example]');
  const results = dialog.querySelector('[data-search-results]');
  const dropdown = dialog.querySelector('.quick-search__dropdown');
  let opener;
  let historyCleared = false;

  function updateSearch() {
    const hasQuery = input.value.trim() !== '';
    reset.hidden = input.value === '';
    history.hidden = hasQuery || historyCleared;
    results.hidden = !hasQuery;
    dropdown.hidden = history.hidden && results.hidden;
  }

  function closeSearch() {
    dialog.hidden = true;
    dialog.parentElement.classList.remove('quick-search-wrapper');
    opener.setAttribute('aria-expanded', 'false');
    opener.focus();
  }

  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      opener = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      input.value = '';
      updateSearch();
      dialog.parentElement.classList.add('quick-search-wrapper');
      dialog.hidden = false;
      input.focus();
    });
  }

  dialog.querySelector('.quick-search__underlay').addEventListener('click', closeSearch);
  input.addEventListener('input', updateSearch);
  input.addEventListener('click', () => {
    if (input.value.trim()) form.requestSubmit();
  });

  reset.addEventListener('click', () => {
    input.value = '';
    updateSearch();
    input.focus();
  });

  clearHistory.addEventListener('click', () => {
    historyCleared = true;
    updateSearch();
    input.focus();
  });

  example.addEventListener('click', () => {
    input.value = example.dataset.searchExample;
    form.requestSubmit();
  });

  form.addEventListener('submit', event => {
    input.value = input.value.trim();
    if (!input.value) {
      event.preventDefault();
      updateSearch();
    }
  });

  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSearch();
    }

    if (event.key === 'Tab') {
      const controls = [...dialog.querySelectorAll('input:not([type="hidden"]):not(:disabled), button:not(:disabled)')]
        .filter(control => !control.closest('[hidden]'));
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? controls.at(-1) : controls[0]).focus();
      }
    }
  });
})();
