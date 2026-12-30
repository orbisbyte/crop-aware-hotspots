/* Crop-aware Hotspots | MIT | OrbisByte / Shehary */
(function () {
  'use strict';

  function tokens(value) {
    // Keep a CSS math expression together, including nested parentheses.
    const result = [];
    let depth = 0, start = 0;
    for (let i = 0; i <= value.length; i++) {
      const char = value[i];
      if (char === '(') depth++;
      if (char === ')') depth--;
      if ((i === value.length || /\s/.test(char)) && depth === 0) {
        if (i > start) result.push(value.slice(start, i));
        start = i + 1;
      }
    }
    return result;
  }

  function axes(position) {
    const parts = tokens(position);
    const keywords = { left: '0%', right: '100%', top: '0%', bottom: '100%', center: '50%' };
    if (parts.length <= 2) {
      if (/^(top|bottom)$/.test(parts[0]) || /^(left|right)$/.test(parts[1])) parts.reverse();
      if (parts.length === 1 && /^(top|bottom)$/.test(parts[0])) parts.unshift('center');
      return [parts[0] || 'center', parts[1] || 'center'].map(p => keywords[p] || p);
    }
    const result = ['50%', '50%'];
    for (let i = 0; i < parts.length; i++) {
      const edge = parts[i];
      if (edge === 'center') continue;
      const axis = /^(left|right)$/.test(edge) ? 0 : 1;
      const offset = parts[i + 1] && !(parts[i + 1] in keywords) ? parts[++i] : '0px';
      result[axis] = /^(right|bottom)$/.test(edge) ? 'calc(100% - ' + offset + ')' : offset;
    }
    return result;
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  class CropHotspots {
    constructor(frame, {items, list, positionForSource} = {}) {
      this.frame = frame;
      this.img = frame?.querySelector('img');
      if (!this.img || !list || !Array.isArray(items)) throw new TypeError('Supply a frame containing an image, a list container and an items array.');
      this.items = items;
      this.list = list;
      this.positionForSource = positionForSource;
      this.layer = element('div', 'ch-layer');
      this.rows = element('div', 'ch-rows');
      this.dlg = element('dialog', 'ch-dialog');
      this.dlg.setAttribute('aria-label', 'Item details');
      const close = element('button', 'ch-close', 'Close');
      close.type = 'button';
      this.detailTitle = element('h2', 'ch-detail-title');
      this.detailText = element('p', 'ch-detail-text');
      this.dlg.append(this.detailTitle, this.detailText, close);
      this.abort = new AbortController();
      const opt = {signal: this.abort.signal};
      close.addEventListener('click', () => this.dlg.close(), opt);
      this.dlg.addEventListener('click', event => {
        if (event.target !== this.dlg) return;
        const box = this.dlg.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) this.dlg.close();
      }, opt);
      this.dlg.addEventListener('close', () => {
        const target = this.opener?.hidden ? this.entries[this.selection]?.row : this.opener;
        target?.focus({preventScroll:true});
      }, opt);
      this.entries = items.map((item, index) => {
        if (![item.x, item.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) throw new RangeError('Point coordinates must be between 0 and 1.');
        const number = String(index + 1).padStart(2, '0');
        const pin = element('button', 'ch-pin', number);
        pin.setAttribute('aria-label', 'View ' + item.label);
        pin.hidden = true;
        const row = element('button', 'ch-row');
        const state = element('span', 'ch-state');
        row.append(element('span', 'ch-index', number), element('span', 'ch-name', item.label), state);
        [pin, row].forEach(button => {
          button.type = 'button';
          button.setAttribute('aria-haspopup', 'dialog');
          button.addEventListener('click', () => {
            if (button === row && pin.hidden && this.reveal(index)) return;
            this.selection = index;
            this.opener = button;
            this.detailTitle.textContent = item.label;
            this.detailText.textContent = item.description || '';
            this.dlg.showModal();
          }, opt);
        });
        this.layer.append(pin);
        this.rows.append(row);
        return {pin, row, state};
      });
      // Resolve CSS math against the actual (possibly negative) spare space.
      this.measure = element('i', 'ch-measure');
      this.layer.append(this.measure);
      frame.append(this.layer);
      list.append(this.rows);
      document.body.append(this.dlg);
      this.queue = () => {
        if (!this.pending) this.pending = requestAnimationFrame(() => { this.pending = 0; this.refresh(); });
      };
      this.observer = new ResizeObserver(this.queue);
      this.observer.observe(this.img);
      this.observer.observe(frame);
      this.mutations = new MutationObserver(this.queue);
      this.mutations.observe(frame, {attributes:true, attributeFilter:['style','class']});
      this.mutations.observe(this.img, {attributes:true, attributeFilter:['style','class','src','srcset','sizes']});
      this.img.addEventListener('load', this.queue, opt);
      this.img.addEventListener('error', this.queue, opt);
      window.addEventListener('resize', this.queue, opt);
      this.refresh();
    }

    resolve(value, space) {
      if (/^-?[\d.]+%$/.test(value)) return parseFloat(value) * space / 100;
      if (/^-?[\d.]+px$/.test(value)) return parseFloat(value);
      const px = value.replace(/(-?(?:\d*\.)?\d+)%/g, (_, n) => (Number(n) * space / 100) + 'px');
      this.measure.style.left = px;
      return parseFloat(getComputedStyle(this.measure).left) || 0;
    }

    resetPan() {
      cancelAnimationFrame(this.panTick);
      this.pan?.cancel();
      this.pan = null;
      if (this.revealed) {
        this.revealed.pin.removeAttribute('data-revealed');
        this.revealed.row.removeAttribute('aria-current');
        this.revealed = null;
      }
    }

    reveal(index) {
      this.refresh();
      const entry = this.entries[index];
      if (!entry.target) return false;
      const from = getComputedStyle(this.img).objectPosition;
      const to = entry.target;
      this.resetPan();
      const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320;
      // A temporary animation leaves the host's responsive object-position rules intact.
      this.pan = this.img.animate([{objectPosition:from}, {objectPosition:to}],
        {duration, easing:'ease-out', fill:'forwards'});
      this.revealed = entry;
      entry.pin.dataset.revealed = '';
      entry.row.setAttribute('aria-current','true');
      const follow = () => {
        this.refresh();
        if (!this.pan) return;
        if (this.pan.playState !== 'finished') {
          this.panTick = requestAnimationFrame(follow);
        } else if (!entry.pin.hidden) {
          entry.pin.focus({preventScroll:true});
          entry.pin.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
        }
      };
      this.panTick = requestAnimationFrame(follow);
      return true;
    }

    refresh() {
      const img = this.img, layer = this.layer;
      const width = img.naturalWidth, height = img.naturalHeight;
      if (!width || !height) {
        this.resetPan();
        this.entries.forEach(entry => { const {pin, row, state} = entry; entry.target = null; row.setAttribute('aria-haspopup','dialog'); pin.hidden = true; row.dataset.visible = 'false'; state.textContent = 'Image unavailable'; });
        return;
      }
      const style = getComputedStyle(img), rect = img.getBoundingClientRect(), origin = layer.getBoundingClientRect();
      const length = s => parseFloat(style[s]) || 0;
      const insetX = length('borderLeftWidth') + length('paddingLeft');
      const insetY = length('borderTopWidth') + length('paddingTop');
      const w = rect.width - insetX - length('borderRightWidth') - length('paddingRight');
      const h = rect.height - insetY - length('borderBottomWidth') - length('paddingBottom');
      if (w <= 0 || h <= 0) return;
      const cover = Math.max(w / width, h / height), contain = Math.min(w / width, h / height);
      const scales = {cover, contain, none:1, 'scale-down':Math.min(1, contain)};
      const scale = scales[style.objectFit];
      const drawnW = scale === undefined ? w : width * scale;
      const drawnH = scale === undefined ? h : height * scale;
      const source = img.currentSrc || img.src;
      const geometry = [w,h,drawnW,drawnH].join('|');
      if (source !== this.source) this.resetPan();
      this.source = source;
      const restore = this.geometry !== geometry && this.revealed;
      if (restore) {
        cancelAnimationFrame(this.panTick);
        this.pan?.cancel();
        this.pan = null;
      }
      this.geometry = geometry;
      const [px, py] = axes(style.objectPosition);
      const dx = this.resolve(px, w - drawnW), dy = this.resolve(py, h - drawnH);
      let visible = 0;
      this.items.forEach((item, i) => {
        const {pin, row, state} = this.entries[i];
        const point = this.positionForSource ? this.positionForSource(item, img.currentSrc || img.src) : item;
        const x = point ? dx + point.x * drawnW : NaN, y = point ? dy + point.y * drawnH : NaN;
        const inside = x >= -0.001 && x <= w + 0.001 && y >= -0.001 && y <= h + 0.001;
        const offX = x < 0 || x > w, offY = y < 0 || y > h;
        const canReveal = point && [point.x,point.y].every(n => n >= 0 && n <= 1)
          && (!offX || drawnW > w) && (!offY || drawnH > h);
        const center = (pos, size, drawn) => 100 * Math.min(1, Math.max(0, (pos * drawn - size / 2) / (drawn - size))) + '%';
        this.entries[i].target = !inside && canReveal
          ? (offX ? center(point.x,w,drawnW) : px) + ' ' + (offY ? center(point.y,h,drawnH) : py)
          : null;
        if (this.entries[i].target) row.removeAttribute('aria-haspopup');
        else row.setAttribute('aria-haspopup','dialog');
        if (!inside && pin !== restore?.pin && pin === document.activeElement) row.focus({preventScroll:true});
        pin.hidden = !inside;
        if (inside) {
          visible++;
          pin.style.left = (rect.left + insetX - origin.left + x) + 'px';
          pin.style.top = (rect.top + insetY - origin.top + y) + 'px';
        }
        row.dataset.visible = String(inside);
        state.textContent = inside ? 'In frame' : 'Cropped out';
      });
      if (restore) {
        // Re-evaluate against the new authored crop before moving the selected pin.
        if (restore.target) {
          this.pan = img.animate([{objectPosition:restore.target}], {duration:0, fill:'forwards'});
          this.pan.finish();
          this.refresh();
        }
        if (restore.pin.hidden) {
          if (document.activeElement === restore.pin) restore.row.focus({preventScroll:true});
          this.resetPan();
        } else if (document.activeElement === restore.pin) {
          restore.pin.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
        }
        if (this.pan) return; // The nested refresh already emitted the settled crop.
      }
      this.frame.dispatchEvent(new CustomEvent('hotspots:change', {detail:{
        visible, total:this.items.length,
        crop:{x:Math.max(0,-dx/drawnW), y:Math.max(0,-dy/drawnH),
          right:Math.min(1,(w-dx)/drawnW), bottom:Math.min(1,(h-dy)/drawnH)}
      }}));
    }

    destroy() {
      this.resetPan();
      this.abort.abort();
      this.observer.disconnect();
      this.mutations.disconnect();
      cancelAnimationFrame(this.pending);
      if (this.dlg.open) this.dlg.close();
      [this.layer, this.rows, this.dlg].forEach(el => el.remove());
    }
  }
  window.CropHotspots = CropHotspots;
})();
