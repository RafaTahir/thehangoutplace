import './initials.css';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
let mountedCount = 0;

function cleanLetters(text) {
  return String(text ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export function mountInitials(container, { initials, onSave }) {
  const titleId = 'arcade-initials-' + (++mountedCount);
  const valid = cleanLetters(initials);
  const letters = [...(valid.length === 3 ? valid : 'ACE')];
  const root = document.createElement('section');
  root.className = 'arcade-initials';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-labelledby', titleId);
  root.innerHTML = `
    <div class="arcade-initials__label" id="${titleId}">Arcade initials</div>
    <span class="arcade-initials__sr" id="${titleId}-help">Type three letters or digits. Use left and right to switch slots, or up and down to change a character. Press Enter to save.</span>
    <div class="arcade-initials__row">
      <div class="arcade-initials__reels">${letters.map((letter, i) => `
        <div class="arcade-initials__reel">
          <button class="arcade-initials__step" type="button" tabindex="-1" data-step="1"
            aria-label="Next character in slot ${i + 1}"><span aria-hidden="true"></span></button>
          <input class="arcade-initials__glyph" type="text" value="${letter}"
            aria-label="Character ${i + 1} of 3" aria-describedby="${titleId}-help"
            inputmode="text" enterkeyhint="done"
            autocapitalize="characters" autocomplete="off" spellcheck="false">
          <button class="arcade-initials__step" type="button" tabindex="-1" data-step="-1"
            aria-label="Previous character in slot ${i + 1}"><span aria-hidden="true"></span></button>
        </div>`).join('')}
      </div>
      <button class="arcade-initials__save" type="button">Save tag</button>
    </div>
    <div class="arcade-initials__status" role="status" aria-live="polite" aria-atomic="true"></div>
    <span class="arcade-initials__sr" aria-live="polite" aria-atomic="true"></span>`;
  container.append(root);

  const inputs = [...root.querySelectorAll('input')];
  const saveButton = root.querySelector('.arcade-initials__save');
  const status = root.querySelector('[role="status"]');
  const announcement = root.querySelector('[aria-live].arcade-initials__sr');
  let saving = false;
  let removed = false;

  function focusSlot(i) {
    const input = inputs[Math.max(0, Math.min(2, i))];
    input.focus({ preventScroll: true });
    input.select();
  }
  function update(i, letter) {
    letters[i] = letter;
    inputs[i].value = letter;
    status.textContent = '';
    delete status.dataset.state;
  }
  function spin(i, direction) {
    const index = alphabet.indexOf(letters[i]);
    const next = index < 0 ? (direction > 0 ? 0 : alphabet.length - 1)
      : (index + direction + alphabet.length) % alphabet.length;
    update(i, alphabet[next]);
    announcement.textContent = 'Slot ' + (i + 1) + ' is ' + alphabet[next] + '.';
  }
  function enter(i, text) {
    if (!text) {
      inputs[i].value = letters[i];
      return;
    }
    // A full pasted tag replaces the entire tag, even from its middle slot.
    const start = text.length >= inputs.length ? 0 : i;
    const count = Math.min(text.length, inputs.length - start);
    for (let n = 0; n < count; n++) update(start + n, text[n]);
    focusSlot(start + count);
  }
  async function save() {
    if (saving || removed) return;
    const missing = letters.indexOf('');
    if (missing !== -1) {
      status.dataset.state = 'error';
      status.textContent = 'Enter three letters or digits to save your tag.';
      focusSlot(missing);
      return;
    }
    saving = true;
    const tag = letters.join('');
    const previousFocus = root.contains(document.activeElement) ? document.activeElement : null;
    const controls = root.querySelectorAll('input,button');
    controls.forEach(control => { control.disabled = true; });
    status.dataset.state = 'pending';
    status.textContent = 'Saving ' + tag + '…';
    try {
      await onSave(tag);
      if (removed || !root.isConnected) return;
      status.dataset.state = 'success';
      status.textContent = tag + ' saved.';
    } catch (error) {
      if (removed || !root.isConnected) return;
      status.dataset.state = 'error';
      status.textContent = error?.message || 'Your tag couldn’t be saved. Try again.';
    } finally {
      saving = false;
      if (!removed && root.isConnected) {
        controls.forEach(control => { control.disabled = false; });
        if (previousFocus && document.activeElement === document.body) {
          previousFocus.focus({ preventScroll: true });
        }
      }
    }
  }

  inputs.forEach((input, i) => {
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', e => {
      if (saving || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      switch (e.key) {
        case 'ArrowLeft': focusSlot(i - 1); break;
        case 'ArrowRight': focusSlot(i + 1); break;
        case 'ArrowUp': spin(i, 1); break;
        case 'ArrowDown': spin(i, -1); break;
        case 'Backspace':
          if (!letters[i] && i > 0) { update(i - 1, ''); focusSlot(i - 1); }
          else update(i, '');
          break;
        case 'Delete': update(i, ''); break;
        case 'Enter': void save(); break;
        default:
          if (e.key.length !== 1) return;
          enter(i, cleanLetters(e.key));
      }
      e.preventDefault();
      e.stopPropagation();
    });
    input.addEventListener('paste', e => {
      if (saving) return;
      e.preventDefault();
      enter(i, cleanLetters(e.clipboardData.getData('text')));
    });
    // Virtual keyboards can insert text without sending printable key events.
    input.addEventListener('input', e => {
      if (saving || e.isComposing) return;
      if (!input.value) update(i, '');
      else enter(i, cleanLetters(e.data ?? input.value));
    });
    input.addEventListener('compositionend', () => enter(i, cleanLetters(input.value)));
    input.parentElement.querySelectorAll('[data-step]').forEach(button => {
      button.addEventListener('click', () => { if (!saving) spin(i, Number(button.dataset.step)); });
    });
  });
  saveButton.addEventListener('click', save);
  return () => { removed = true; root.remove(); };
}
