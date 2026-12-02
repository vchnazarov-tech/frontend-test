(() => {
  const form = document.getElementById('comment-composer');
  const input = form.querySelector('.comments-form__input');
  const submit = form.querySelector('[type="submit"]');
  const submitOnEnter = document.getElementById('comment-submit-on-enter');
  const status = form.querySelector('[role="status"]');
  const template = document.getElementById('published-comment-template');
  const pickerButton = form.querySelector('.comments-form__picker');
  const formatting = form.querySelector('.comment-formatting');
  const formattingButtons = [...formatting.querySelectorAll('button[data-format]')];
  const linkEditor = formatting.querySelector('.comment-formatting__link');
  const linkInput = linkEditor.querySelector('input');
  const removeLink = linkEditor.querySelector('[data-link-action="remove"]');
  const comments = form.closest('.comments');
  const quoteToolbar = comments.querySelector('.comment-quote-toolbar');
  const replyPanel = document.getElementById('comment-reply');
  const replyField = replyPanel.querySelector('.comments-form__input');
  const spoilerParticles = new WeakMap();
  const draftParticles = window.mountCommentSpoilerParticles?.(input, { draft: true });
  const inlineFormats = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em' };
  const packs = window.dtfReactionPacks.map((pack) => ({ ...pack, locked: false }));
  const reactions = new Map(packs.flatMap((pack) => pack.items.map((reaction) => [reaction.id, reaction])));
  const reactionSelector = 'img[data-reaction-id]';
  const paragraphSelector = 'p, div, blockquote';
  const inlineFormatSelector = 'b, strong, i, em, a[href], [data-spoiler], span[style]';
  const selectionKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
  const selectionToolbarDelay = 250;
  const formattingShortcuts = { b: 'bold', i: 'italic', k: 'link' };
  let savedRange = null;
  let insertedQuoteRange = null;
  let replyTrigger = null;
  let selectedComment = null;
  let selectedCommentText = '';
  let selectionToolbarTimer = null;
  let selectingWithPointer = false;
  let selectingWithKeyboard = false;
  let nextSpoilerId = 0;

  const picker = new ReactionPicker({ packs, onSelect: ({ reaction }) => insertReaction(reaction) });
  pickerButton.setAttribute('aria-controls', picker.panel.id);

  function rangeIsInEditor(range) {
    return range && input.contains(range.startContainer) && input.contains(range.endContainer);
  }

  function getEditorRange() {
    const selection = window.getSelection();
    const range = selection.rangeCount ? selection.getRangeAt(0) : null;
    return rangeIsInEditor(range) ? range : null;
  }

  function rememberSelection() {
    if (formatting.contains(document.activeElement)) return;
    const range = getEditorRange();
    if (range) savedRange = range.cloneRange();
  }

  function getFormattingRange() {
    const active = document.activeElement;
    return active === input ? getEditorRange() : formatting.contains(active) ? savedRange : null;
  }

  function closestFormat(node, selector) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const match = element?.closest(selector);
    return match && input.contains(match) ? match : null;
  }

  function getDraftSpoilerId(range) {
    if (!range) return null;
    const spoilerAt = (node) => closestFormat(node, '[data-spoiler]')?.dataset.spoiler;
    const direct = spoilerAt(range.commonAncestorContainer);
    if (direct || range.collapsed) return direct;

    // Formatting can split a single spoiler into several spans with the same ID.
    const pieces = getSelectedPieces(range);
    const id = pieces.length && spoilerAt(pieces[0].node);
    return id && pieces.every(({ node }) => spoilerAt(node) === id) ? id : null;
  }

  function syncDraftSpoilerEditing(range = getFormattingRange()) {
    const marks = input.querySelectorAll('[data-spoiler]');
    if (!marks.length) return;
    const activeId = getDraftSpoilerId(range);
    for (const mark of marks) {
      mark.toggleAttribute('data-spoiler-editing', mark.dataset.spoiler === activeId);
    }
  }

  function getSelectionFormat(range, selector) {
    const direct = closestFormat(range.commonAncestorContainer, selector);
    if (direct || range.collapsed || !input.querySelector(selector)) return direct;

    const parts = getSelectedPieces(range);
    const format = parts.length ? closestFormat(parts[0].node, selector) : null;
    return format && parts.every(({ node }) => closestFormat(node, selector) === format) ? format : null;
  }

  function hasSelectionContent(range) {
    return !range.collapsed && Boolean(range.toString().trim() || range.cloneContents().querySelector(reactionSelector));
  }

  function positionSelectionToolbar(toolbar, range, source) {
    const { clientWidth, clientHeight } = document.documentElement;
    const bounds = source.getBoundingClientRect();
    const visibleTop = Math.max(0, bounds.top);
    const visibleBottom = Math.min(clientHeight, bounds.bottom);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.bottom > visibleTop && rect.top < visibleBottom);
    toolbar.hidden = !rects.length;
    if (toolbar.hidden) return;

    const margin = 8;
    const gap = 9;
    const first = rects[0];
    const left = Math.max(bounds.left, first.left - 1);
    const above = Math.max(visibleTop, first.top) - toolbar.offsetHeight - gap;
    const below = Math.min(visibleBottom, rects.at(-1).bottom) + gap;
    const top = above >= margin ? above : below;
    toolbar.style.left = `${Math.max(margin, Math.min(left, clientWidth - toolbar.offsetWidth - margin))}px`;
    toolbar.style.top = `${Math.max(margin, Math.min(top, clientHeight - toolbar.offsetHeight - margin))}px`;
  }

  function getVisibleFormattingButtons() {
    return formattingButtons.filter((button) => !button.disabled && button.getClientRects().length);
  }

  function focusFormattingButton(button) {
    if (!button) return;
    for (const candidate of formattingButtons) candidate.tabIndex = candidate === button ? 0 : -1;
    button.focus({ preventScroll: true });
    syncDraftSpoilerEditing();
  }

  function syncFormatting({ focusFirst = false } = {}) {
    const active = document.activeElement;
    const range = getFormattingRange();
    if (selectingWithPointer || selectingWithKeyboard || !rangeIsInEditor(range) || !hasSelectionContent(range)) {
      formatting.hidden = true;
      return;
    }

    const opening = formatting.hidden;
    positionSelectionToolbar(formatting, range, input);
    if (formatting.hidden) return;
    if (active === input) {
      const pieces = getSelectedPieces(range);
      const styles = pieces.map(({ node }) => getComputedStyle(node.nodeType === Node.TEXT_NODE ? node.parentElement : node));
      const bold = styles.length > 0 && styles.every((style) => Number(style.fontWeight) >= 600);
      const italic = styles.length > 0 && styles.every((style) => style.fontStyle !== 'normal');
      formatting.querySelector('[data-format="bold"]').setAttribute('aria-pressed', bold);
      formatting.querySelector('[data-format="italic"]').setAttribute('aria-pressed', italic);
      formatting.querySelector('[data-format="link"]').setAttribute('aria-pressed', Boolean(getSelectionFormat(range, 'a[href]')));
      formatting.querySelector('[data-format="quote"]').setAttribute('aria-pressed', Boolean(getSelectionFormat(range, 'blockquote')));
      const spoiled = pieces.length > 0 && pieces.every(({ node }) => closestFormat(node, '[data-spoiler]'));
      formatting.querySelector('[data-format="spoiler"]').setAttribute('aria-pressed', Boolean(spoiled));
      if (opening || focusFirst) {
        rememberSelection();
        focusFormattingButton(getVisibleFormattingButtons()[0]);
      }
    }
  }

  function syncCommentQuote() {
    const selection = window.getSelection();
    let range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const node = range?.startContainer;
    const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    const source = element?.closest('.comment .comment-text');
    const canQuote = !selectingWithPointer && source && comments.contains(source) && !range.collapsed;
    selectedCommentText = canQuote ? selection.toString().trim() : '';
    if (selectedCommentText && !source.contains(range.endContainer)) {
      // A triple click can include the whitespace after the comment text.
      const textRange = range.cloneRange();
      textRange.setEnd(source, source.childNodes.length);
      if (textRange.toString().trim() !== range.toString().trim()) selectedCommentText = '';
      range = textRange;
    }
    selectedComment = selectedCommentText ? source.closest('.comment') : null;
    if (selectedCommentText) positionSelectionToolbar(quoteToolbar, range, source);
    else quoteToolbar.hidden = true;
  }

  function syncSelectionToolbars() {
    if (selectionToolbarTimer === null || !formatting.hidden) syncFormatting();
    if (selectedComment) syncCommentQuote();
  }

  function scheduleSelectionToolbars({ focusFirst = false } = {}) {
    window.clearTimeout(selectionToolbarTimer);
    selectionToolbarTimer = null;
    selectedComment = null;
    quoteToolbar.hidden = true;
    if (!formatting.hidden) syncFormatting();
    if (selectingWithPointer || selectingWithKeyboard || window.getSelection()?.isCollapsed !== false) return;

    selectionToolbarTimer = window.setTimeout(() => {
      selectionToolbarTimer = null;
      syncFormatting({ focusFirst });
      syncCommentQuote();
    }, selectionToolbarDelay);
  }

  function finishPointerSelection() {
    if (!selectingWithPointer) return;
    selectingWithPointer = false;
    scheduleSelectionToolbars();
  }

  function restoreSelection(range) {
    if (!rangeIsInEditor(range)) return false;
    input.focus({ preventScroll: true });
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }

  function getLinkUrl(value) {
    const text = value.trim();
    if (!text) return null;
    const candidate = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text.replace(/^\/\//, '')}`;
    try {
      const url = new URL(candidate);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch {
      return null;
    }
  }

  function showLinkEditor(range) {
    const link = getSelectionFormat(range, 'a[href]');
    if (!link && !hasSelectionContent(range)) return false;

    savedRange = range.cloneRange();
    if (link) savedRange.selectNodeContents(link);
    linkInput.value = link?.getAttribute('href') ?? '';
    linkInput.setCustomValidity('');
    removeLink.hidden = !link;
    linkEditor.hidden = false;
    formatting.hidden = false;
    formatting.setAttribute('data-link-editor', '');
    linkInput.focus({ preventScroll: true });
    linkInput.select();
    syncFormatting();
    return true;
  }

  function hideLinkEditor() {
    linkEditor.hidden = true;
    formatting.removeAttribute('data-link-editor');
  }

  function finishLinkEdit(action) {
    const href = action === 'apply' ? getLinkUrl(linkInput.value) : null;
    if (action === 'apply' && !href) {
      linkInput.setCustomValidity('Укажите корректный адрес ссылки');
      linkInput.reportValidity();
      return;
    }

    const range = savedRange;
    if (!restoreSelection(range)) return;
    hideLinkEditor();
    if (action === 'apply') document.execCommand('createLink', false, href);
    if (action === 'remove') document.execCommand('unlink');
    rememberSelection();
    syncFormatting();
  }

  function toggleQuote(range) {
    const current = getSelectionFormat(range, 'blockquote');
    if (current) {
      const line = document.createElement('div');
      line.append(...current.childNodes);
      current.replaceWith(line);
      range.selectNodeContents(line);
      restoreSelection(range);
      return;
    }

    let content = range.cloneContents();
    let inline = closestFormat(range.commonAncestorContainer, 'b, strong, i, em, a, [data-spoiler]');
    while (inline) {
      const wrapper = inline.cloneNode(false);
      wrapper.append(content);
      content = wrapper;
      inline = closestFormat(inline.parentElement, 'b, strong, i, em, a, [data-spoiler]');
    }

    const quote = document.createElement('blockquote');
    quote.append(content);
    for (const nested of quote.querySelectorAll('blockquote')) {
      const line = document.createElement('div');
      line.append(...nested.childNodes);
      nested.replaceWith(line);
    }
    quote.setAttribute('data-selected-quote', '');
    document.execCommand('insertHTML', false, quote.outerHTML);
    const inserted = input.querySelector('[data-selected-quote]');
    if (inserted) {
      inserted.removeAttribute('data-selected-quote');
      range.selectNodeContents(inserted);
      if (restoreSelection(range)) insertedQuoteRange = range;
    }
  }

  function getParagraphEdges(caret) {
    const block = closestFormat(caret.startContainer, paragraphSelector);
    if (block !== input && !block.matches('blockquote')) return { first: block, last: block };

    // The editor can store an unwrapped paragraph among block siblings.
    let node = caret.startContainer;
    if (node === block) {
      node = block.childNodes[caret.startOffset];
      if (!node || node.matches?.(paragraphSelector)) node = block.childNodes[caret.startOffset - 1];
      if (!node || node.matches?.(paragraphSelector)) return null;
    } else {
      while (node.parentNode !== block) node = node.parentNode;
    }

    let first = node;
    let last = node;
    while (first.previousSibling && !first.previousSibling.matches?.(paragraphSelector)) first = first.previousSibling;
    while (last.nextSibling && !last.nextSibling.matches?.(paragraphSelector)) last = last.nextSibling;
    return { first, last };
  }

  function insertUnformattedParagraph() {
    const caret = getEditorRange();
    if (!caret?.collapsed) return false;
    const edges = getParagraphEdges(caret);
    if (!edges) return false;
    const { first, last } = edges;

    const before = caret.cloneRange();
    const after = caret.cloneRange();
    if (first.matches?.(paragraphSelector)) {
      before.setStart(first, 0);
      after.setEnd(last, last.childNodes.length);
    } else {
      before.setStartBefore(first);
      after.setEndAfter(last);
    }
    const leading = before.cloneContents();
    const trailing = after.cloneContents();
    const atStart = !leading.textContent && !leading.querySelector(reactionSelector);
    const atEnd = !trailing.textContent && !trailing.querySelector(reactionSelector);
    if (atStart === atEnd || !(atStart ? trailing : leading).querySelector(inlineFormatSelector)) return false;

    const paragraph = document.createElement('p');
    paragraph.append(document.createElement('br'));
    if (atStart) first.before(paragraph);
    else last.after(paragraph);
    focusParagraph(paragraph, caret);
    return true;
  }

  function focusParagraph(paragraph, range) {
    range.setStart(paragraph, 0);
    range.collapse(true);
    restoreSelection(range);
    rememberSelection();
    syncDraft();
    syncFormatting();
  }

  function insertQuoteParagraph() {
    const range = getEditorRange();
    const quote = range && closestFormat(range.commonAncestorContainer, 'blockquote');
    if (!quote) return false;

    if (range === insertedQuoteRange) range.collapse(false);
    else if (!range.collapsed) range.deleteContents();
    insertedQuoteRange = null;

    const block = closestFormat(range.startContainer, 'p, div');
    const line = block && quote.contains(block) ? block : quote;
    const tail = range.cloneRange();
    const emptyLine = line !== quote && !line.textContent.trim() && !line.querySelector(reactionSelector);
    const next = document.createElement('p');

    if (emptyLine) {
      tail.setStartAfter(line);
      tail.setEnd(quote, quote.childNodes.length);
      const remainder = tail.extractContents();
      quote.after(next);
      if (remainder.textContent.trim() || remainder.querySelector(reactionSelector)) {
        const remainingQuote = quote.cloneNode(false);
        remainingQuote.append(remainder);
        next.after(remainingQuote);
      }
      line.remove();
      if (!quote.textContent.trim() && !quote.querySelector(reactionSelector)) quote.remove();
    } else {
      const followingBlock = line === quote && Array.from(quote.childNodes).find((node, index) =>
        node.nodeType === Node.ELEMENT_NODE && node.matches('p, div') && range.comparePoint(quote, index) >= 0);
      if (followingBlock) tail.setEndBefore(followingBlock);
      else tail.setEnd(line, line.childNodes.length);
      next.append(tail.extractContents());
      if (!line.textContent && !line.querySelector('br, img')) line.append(document.createElement('br'));
      if (line === quote) quote.insertBefore(next, followingBlock || null);
      else line.after(next);
    }

    if (!next.textContent && !next.querySelector('br, img')) next.append(document.createElement('br'));
    focusParagraph(next, range);
    return true;
  }

  function getSelectedPieces(range) {
    const parts = [];
    const walker = document.createTreeWalker(input, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!range.intersectsNode(node)) continue;
      if (node.nodeType === Node.TEXT_NODE) {
        const start = node === range.startContainer ? range.startOffset : 0;
        const end = node === range.endContainer ? range.endOffset : node.length;
        if (start < end) parts.push({ node, start, end });
      } else if (node.matches(reactionSelector)) {
        parts.push({ node });
      }
    }
    return parts;
  }

  function appendSpoilerPiece(target, node, id) {
    if (!id) {
      target.append(node);
      return;
    }
    const last = target.lastChild;
    if (last?.nodeType === Node.ELEMENT_NODE && last.dataset.spoiler === id) {
      last.append(node);
      return;
    }
    const wrapper = document.createElement('span');
    wrapper.dataset.spoiler = id;
    wrapper.append(node);
    target.append(wrapper);
  }

  function toggleSpoiler(range) {
    const parts = getSelectedPieces(range);
    if (!parts.length) return;
    const remove = parts.every(({ node }) => closestFormat(node, '[data-spoiler]'));
    const replacementId = remove ? null : String(++nextSpoilerId);
    const selected = new Map(parts.map((part) => [part.node, part]));
    const selectedCopies = [];

    // Rewrite the inline marks by text run so a partial selection can split an existing spoiler.
    function rewrite(source, target, spoilerId = null) {
      for (const node of source.childNodes) {
        const part = selected.get(node);
        if (node.nodeType === Node.TEXT_NODE) {
          if (!part) {
            appendSpoilerPiece(target, node.cloneNode(), spoilerId);
            continue;
          }
          const before = node.data.slice(0, part.start);
          const after = node.data.slice(part.end);
          if (before) appendSpoilerPiece(target, document.createTextNode(before), spoilerId);
          const text = document.createTextNode(node.data.slice(part.start, part.end));
          appendSpoilerPiece(target, text, replacementId);
          selectedCopies.push(text);
          if (after) appendSpoilerPiece(target, document.createTextNode(after), spoilerId);
          continue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        const copy = node.cloneNode(false);
        if (node.matches(reactionSelector)) {
          appendSpoilerPiece(target, copy, part ? replacementId : spoilerId);
          if (part) selectedCopies.push(copy);
        } else if (node.matches('[data-spoiler]')) {
          copy.removeAttribute('data-spoiler');
          copy.removeAttribute('data-spoiler-editing');
          if (copy.hasAttributes()) {
            rewrite(node, copy, node.dataset.spoiler);
            target.append(copy);
          } else {
            rewrite(node, target, node.dataset.spoiler);
          }
        } else {
          rewrite(node, copy, spoilerId);
          target.append(copy);
        }
      }
    }

    const draft = document.createDocumentFragment();
    rewrite(input, draft);
    input.replaceChildren(draft);
    const first = selectedCopies[0];
    const last = selectedCopies.at(-1);
    if (first.nodeType === Node.TEXT_NODE) range.setStart(first, 0);
    else range.setStartBefore(first);
    if (last.nodeType === Node.TEXT_NODE) range.setEnd(last, last.length);
    else range.setEndAfter(last);
    restoreSelection(range);
  }

  function revealSpoiler(event) {
    const mark = event.target.closest('.comment--published [data-spoiler][aria-expanded="false"]');
    if (!mark || (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    const comment = mark.closest('.comment--published');
    const id = mark.dataset.spoiler;
    const group = comment.querySelectorAll(`[data-spoiler="${id}"]`);
    spoilerParticles.get(comment)?.reveal(id, event.type === 'click' && event.detail > 0 ? event : null);
    for (const part of group) {
      part.removeAttribute('aria-expanded');
      part.removeAttribute('aria-label');
      part.removeAttribute('role');
      part.removeAttribute('tabindex');
      part.firstElementChild.removeAttribute('aria-hidden');
    }
  }

  function createReactionImage(reaction, label = reaction.label) {
    const image = document.createElement('img');
    image.className = 'comment-inline-reaction';
    image.src = reaction.src;
    image.alt = label;
    image.width = 20;
    image.height = 20;
    image.draggable = false;
    return image;
  }

  function insertReaction(reaction) {
    const range = rangeIsInEditor(savedRange) ? savedRange : document.createRange();
    if (!rangeIsInEditor(range)) {
      range.selectNodeContents(input);
      range.collapse(false);
    }

    const image = createReactionImage(reaction);
    image.dataset.reactionId = reaction.id;
    image.contentEditable = 'false';

    input.focus({ preventScroll: true });
    range.deleteContents();
    range.insertNode(image);
    range.setStartAfter(image);
    range.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    rememberSelection();
    status.textContent = '';
    syncDraft();
  }

  function syncParagraphSpacing(content) {
    for (const paragraph of content.querySelectorAll('p')) {
      // The editor can leave the first line as plain text before the first <p>.
      let previous = paragraph.previousSibling;
      while (previous && previous.nodeType !== Node.ELEMENT_NODE &&
        !(previous.nodeType === Node.TEXT_NODE && previous.length)) {
        previous = previous.previousSibling;
      }
      paragraph.toggleAttribute('data-paragraph-gap', Boolean(previous));
    }
  }

  function syncDraft() {
    const hasReaction = Boolean(input.querySelector(reactionSelector));
    const text = input.textContent;
    const hasDraft = hasReaction || text.trim() !== '';
    input.toggleAttribute('data-empty', !hasReaction && text === '');
    form.classList.toggle('has-draft', hasDraft);
    submit.hidden = !hasDraft;
    submit.disabled = !hasDraft;
    syncParagraphSpacing(input);
    syncDraftSpoilerEditing();
    draftParticles?.refresh();
  }

  function openReply(comment) {
    if (replyPanel.hidden || replyPanel.parentElement !== comment) {
      replyTrigger?.setAttribute('aria-expanded', 'false');
      replyTrigger = comment.querySelector('.comment-footer__reply');
      replyTrigger?.setAttribute('aria-expanded', 'true');
      replyField.replaceChildren();
      replyField.setAttribute('data-empty', '');
      comment.append(replyPanel);
      replyPanel.hidden = false;
    }
    replyField.focus({ preventScroll: true });
  }

  function insertCommentQuote() {
    if (quoteToolbar.hidden || !selectedComment) return;
    const quote = document.createElement('blockquote');
    quote.textContent = selectedCommentText;
    const reply = document.createElement('p');
    reply.setAttribute('data-quote-reply', '');
    reply.append(document.createElement('br'));

    openReply(selectedComment);
    const lastLine = replyField.lastElementChild;
    if (!replyField.textContent.trim()) replyField.replaceChildren();
    else if (lastLine?.hasAttribute('data-quote-reply') && !lastLine.textContent.trim()) lastLine.remove();
    replyField.append(quote, reply);
    replyField.removeAttribute('data-empty');

    const range = document.createRange();
    range.selectNodeContents(reply);
    range.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    quoteToolbar.hidden = true;
    replyPanel.scrollIntoView({ block: 'nearest' });
    reply.scrollIntoView({ block: 'nearest' });
  }

  function copyDraft(source, target) {
    for (const node of source.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.append(node.data);
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches(reactionSelector)) {
        const reaction = reactions.get(node.dataset.reactionId);
        if (reaction) target.append(createReactionImage(reaction, node.alt));
      } else if (node.matches('[data-spoiler]') && /^\d+$/.test(node.dataset.spoiler)) {
        const mark = document.createElement('span');
        mark.dataset.spoiler = node.dataset.spoiler;
        mark.tabIndex = 0;
        mark.setAttribute('role', 'button');
        mark.setAttribute('aria-label', 'Показать спойлер');
        mark.setAttribute('aria-expanded', 'false');
        const body = document.createElement('span');
        body.className = 'comment-spoiler__body';
        body.setAttribute('aria-hidden', 'true');
        copyDraft(node, body);
        mark.append(body);
        target.append(mark);
      } else if (node.matches('a[href]')) {
        const href = getLinkUrl(node.getAttribute('href'));
        if (!href) {
          copyDraft(node, target);
          continue;
        }
        const link = document.createElement('a');
        link.href = href;
        copyDraft(node, link);
        target.append(link);
      } else if (inlineFormats[node.tagName]) {
        const inline = document.createElement(inlineFormats[node.tagName]);
        copyDraft(node, inline);
        target.append(inline);
      } else if (node.matches('span') && (node.style.fontWeight || node.style.fontStyle)) {
        const inline = document.createElement('span');
        inline.style.fontWeight = node.style.fontWeight;
        inline.style.fontStyle = node.style.fontStyle;
        copyDraft(node, inline);
        target.append(inline);
      } else if (node.matches('br')) {
        target.append(document.createElement('br'));
      } else if (node.matches('div, p, blockquote')) {
        const line = document.createElement(node.localName);
        copyDraft(node, line);
        target.append(line);
      } else {
        copyDraft(node, target);
      }
    }
  }

  function applyFormatting(command) {
    const range = getFormattingRange() ?? savedRange;
    if (!rangeIsInEditor(range) || range.collapsed) return false;
    if (command === 'link') return showLinkEditor(range);
    if (!restoreSelection(range)) return false;
    if (command === 'quote') toggleQuote(range);
    else if (command === 'spoiler') toggleSpoiler(range);
    else document.execCommand(command);
    syncDraftSpoilerEditing();
    draftParticles?.refresh();
    rememberSelection();
    syncFormatting();
    return true;
  }

  // Don't blur the editor or move the trigger between mouse down and click.
  pickerButton.addEventListener('mousedown', (event) => {
    if (event.button === 0) event.preventDefault();
  });
  pickerButton.addEventListener('click', () => {
    rememberSelection();
    pickerButton.toggleAttribute('data-editor-open', document.activeElement === input);
    picker.open(pickerButton);
  });

  document.addEventListener('selectionchange', () => {
    if (insertedQuoteRange && getEditorRange() !== insertedQuoteRange) insertedQuoteRange = null;
    rememberSelection();
    syncDraftSpoilerEditing();
    scheduleSelectionToolbars();
  });
  input.addEventListener('pointerdown', () => {
    selectingWithPointer = true;
    scheduleSelectionToolbars();
  });
  comments.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.comment .comment-text')) return;
    selectingWithPointer = true;
    scheduleSelectionToolbars();
  });
  document.addEventListener('pointerup', finishPointerSelection);
  document.addEventListener('pointercancel', finishPointerSelection);
  document.addEventListener('keyup', (event) => {
    if (event.key !== 'Shift' || !selectingWithKeyboard) return;
    selectingWithKeyboard = false;
    scheduleSelectionToolbars({ focusFirst: true });
  });
  input.addEventListener('blur', (event) => {
    if (formatting.contains(event.relatedTarget)) return;
    syncDraftSpoilerEditing(null);
    selectingWithKeyboard = false;
    formatting.hidden = true;
  });
  window.addEventListener('scroll', syncSelectionToolbars, { capture: true, passive: true });
  window.addEventListener('resize', syncSelectionToolbars);
  quoteToolbar.addEventListener('mousedown', (event) => {
    if (event.button === 0) event.preventDefault();
  });
  quoteToolbar.addEventListener('click', insertCommentQuote);
  formatting.addEventListener('mousedown', (event) => {
    if (event.target !== linkInput) event.preventDefault();
  });
  formatting.addEventListener('keydown', (event) => {
    const button = event.target.closest('button[data-format]');
    if (!button || event.isComposing || event.altKey) return;
    const modified = event.ctrlKey || event.metaKey;
    const editingKey = event.key === 'Backspace' || event.key === 'Delete' ||
      (modified && !event.shiftKey && event.key.toLowerCase() === 'a');
    if (editingKey && rangeIsInEditor(savedRange)) {
      restoreSelection(savedRange.cloneRange());
      return;
    }
    if (event.shiftKey && selectionKeys.has(event.key)) {
      selectingWithKeyboard = true;
      input.focus({ preventScroll: true });
      return;
    }
    if (event.shiftKey) return;
    if (modified) {
      const command = formattingShortcuts[event.key.toLowerCase()];
      if (command && applyFormatting(command)) event.preventDefault();
      return;
    }
    if (event.key === 'Escape' && rangeIsInEditor(savedRange)) {
      event.preventDefault();
      const caret = savedRange.cloneRange();
      caret.collapse(false);
      restoreSelection(caret);
      syncFormatting();
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const buttons = getVisibleFormattingButtons();
    const index = buttons.indexOf(button);
    if (index < 0) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    focusFormattingButton(buttons[(index + step + buttons.length) % buttons.length]);
  });
  formatting.addEventListener('click', (event) => {
    const button = event.target.closest('button:not([aria-disabled="true"])');
    if (!button) return;
    if (button.dataset.linkAction) {
      finishLinkEdit(button.dataset.linkAction);
      return;
    }
    applyFormatting(button.dataset.format);
  });
  formatting.addEventListener('focusout', (event) => {
    if (event.relatedTarget === input || formatting.contains(event.relatedTarget)) return;
    syncDraftSpoilerEditing(null);
    hideLinkEditor();
    formatting.hidden = true;
  });
  linkInput.addEventListener('input', () => linkInput.setCustomValidity(''));
  linkInput.addEventListener('keydown', (event) => {
    if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
    event.preventDefault();
    finishLinkEdit(event.key === 'Enter' ? 'apply' : 'back');
  });
  for (const editor of [input, replyField]) {
    editor.addEventListener('paste', (event) => {
      event.preventDefault();
      const text = event.clipboardData?.getData('text/plain');
      if (text) document.execCommand('insertText', false, text);
    });
    editor.addEventListener('drop', (event) => event.preventDefault());
    editor.addEventListener('focus', () => document.execCommand('defaultParagraphSeparator', false, 'p'));
  }
  comments.addEventListener('click', revealSpoiler);
  comments.addEventListener('keydown', revealSpoiler);
  comments.addEventListener('click', (event) => {
    const trigger = event.target.closest('.comment-footer__reply');
    if (!trigger) return;
    openReply(trigger.closest('.comment'));
    replyPanel.scrollIntoView({ block: 'nearest' });
  });
  replyPanel.querySelector('.comment-reply__cancel').addEventListener('click', () => {
    replyPanel.hidden = true;
    replyTrigger?.setAttribute('aria-expanded', 'false');
    (replyTrigger || input).focus({ preventScroll: true });
    replyTrigger = null;
  });
  replyField.addEventListener('input', () => {
    replyField.toggleAttribute('data-empty', !replyField.textContent.trim());
  });
  input.addEventListener('input', () => {
    insertedQuoteRange = null;
    status.textContent = '';
    rememberSelection();
    syncDraft();
  });
  submitOnEnter.closest('[role="radiogroup"]').addEventListener('change', () => {
    submit.setAttribute('aria-keyshortcuts', submitOnEnter.checked ? 'Enter' : 'Control+Enter Meta+Enter');
  });
  input.addEventListener('keydown', (event) => {
    if (event.isComposing || event.altKey) return;
    if (event.shiftKey && selectionKeys.has(event.key)) selectingWithKeyboard = true;
    const modified = event.ctrlKey || event.metaKey;
    if (modified && event.key.toLowerCase() === 'k') {
      const range = getEditorRange();
      if (range && showLinkEditor(range)) event.preventDefault();
      return;
    }
    if (event.key !== 'Enter' || event.shiftKey) return;
    const shouldPublish = submitOnEnter.checked ? !modified : modified;
    if (shouldPublish) {
      event.preventDefault();
      if (!submit.disabled) form.requestSubmit(submit);
    } else if (insertUnformattedParagraph() || insertQuoteParagraph()) {
      event.preventDefault();
    } else if (modified) {
      event.preventDefault();
      document.execCommand('insertParagraph');
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submit.disabled) return;

    const comment = template.content.firstElementChild.cloneNode(true);
    const content = comment.querySelector('.comment-text');
    copyDraft(input, content);
    syncParagraphSpacing(content);
    const singleReaction = !content.textContent.trim() && content.querySelectorAll('.comment-inline-reaction').length === 1;
    content.toggleAttribute('data-single-reaction', singleReaction);
    comment.querySelector('time').dateTime = new Date().toISOString();
    template.after(comment);
    const particles = window.mountCommentSpoilerParticles?.(content);
    if (particles) spoilerParticles.set(comment, particles);

    input.replaceChildren();
    savedRange = null;
    insertedQuoteRange = null;
    input.blur();
    syncDraft();
    status.textContent = 'Комментарий опубликован';
  });

  syncDraft();
})();
