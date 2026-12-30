(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const assets = window.hotspotEditorAssets;
  let src = assets.sample;
  let pins = assets.items.map(item => ({...item}));
  let selected = 0, view = 'edit', moving = false, modified = false;
  let ratio = 1.5, uploadVersion = 0, preview;
  const positions = {desktop:50, mobile:50};
  const ratios = {desktop:16/9, mobile:3/4};
  const canvas = document.querySelector('.ed-canvas');
  const number = i => String(i + 1).padStart(2,'0');
  const name = (pin,i) => pin.label.trim() || 'Pin ' + number(i);
  const clamp = v => Math.min(1, Math.max(0,v));
  function drawPins() {
    $('markers').replaceChildren();
    $('pin-list').replaceChildren();
    pins.forEach((p,i) => {
      const marker = document.createElement('button');
      marker.className = 'ch-pin';
      marker.style.left = p.x * 100 + '%';
      marker.style.top = p.y * 100 + '%';
      marker.textContent = number(i);
      marker.setAttribute('aria-label','Edit ' + name(p,i));
      marker.setAttribute('aria-pressed',String(i === selected));
      marker.addEventListener('click',() => select(i));
      const row = document.createElement('button');
      row.className = 'ed-list-pin';
      row.setAttribute('aria-pressed',String(i === selected));
      const index = document.createElement('small');
      index.textContent = number(i);
      row.append(index,document.createTextNode(name(p,i)));
      row.addEventListener('click',() => select(i));
      $('markers').append(marker);
      $('pin-list').append(row);
    });
  }
  function select(i, focus = true) {
    selected = i;
    moving = false;
    const p = pins[i];
    $('fields').hidden = !p;
    $('empty').hidden = !!p;
    $('label').value = p?.label || '';
    $('description').value = p?.description || '';
    $('move').textContent = 'Reposition';
    $('hint').textContent = 'Click an object to add a pin. Select a numbered pin to edit it.';
    drawPins();
    if (p && focus) { $('label').focus(); $('label').select(); }
  }
  function updateSource(data, w, h) {
    src = data;
    ratio = w / h;
    document.querySelector('.editor').style.setProperty('--ratio',String(ratio));
    for (const id of ['original','preview-image','map-img']) $(id).src = data;
    $('size').textContent = w + ' × ' + h;
  }
  function place(x,y) {
    $('notice').textContent = '';
    modified = true;
    const coords = {x:clamp(x),y:clamp(y)};
    if (moving && pins[selected]) Object.assign(pins[selected],coords);
    else {
      selected = pins.length;
      pins.push({...coords,label:'Pin ' + number(selected),description:''});
    }
    select(selected);
  }
  $('place').addEventListener('click',e => {
    const rect = $('original').getBoundingClientRect();
    place(e.detail ? (e.clientX-rect.left)/rect.width : .5, e.detail ? (e.clientY-rect.top)/rect.height : .5);
  });
  // Arrow keys offer precise placement without requiring a pointer.
  $('markers').addEventListener('keydown',e => {
    const keys = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (!keys[e.key]) return;
    const i = Array.from($('markers').children).indexOf(e.target);
    if (i < 0) return;
    e.preventDefault();
    const step = e.shiftKey ? .05 : .005;
    pins[i].x = clamp(pins[i].x + keys[e.key][0]*step);
    pins[i].y = clamp(pins[i].y + keys[e.key][1]*step);
    modified = true;
    select(i,false);
    $('markers').children[i].focus({preventScroll:true});
  });
  for (const key of ['label','description']) $(key).addEventListener('input',() => {
    if (!pins[selected]) return;
    pins[selected][key] = $(key).value;
    modified = true;
    if (key === 'label') drawPins();
  });
  $('move').addEventListener('click',() => {
    moving = !moving;
    if (!moving) { select(selected,false); return; }
    $('move').textContent = 'Cancel move';
    $('hint').textContent = 'Click the new location for ' + name(pins[selected],selected) + '.';
    $('markers').children[selected].focus();
  });
  $('remove').addEventListener('click',() => {
    pins.splice(selected,1);
    modified = true;
    select(Math.min(selected,pins.length-1),false);
    (pins.length ? $('label') : $('place')).focus();
  });
  function activePins() {
    return pins.map((p,i) => ({...p,label:name(p,i)}));
  }
  function cropValues(mode) {
    const horizontal = ratio > ratios[mode];
    const value = positions[mode] + '%';
    return {horizontal, position:horizontal ? value + ' 50%' : '50% ' + value};
  }
  function showCrop() {
    preview?.resetPan();
    const {horizontal,position} = cropValues(view);
    $('preview-image').style.objectPosition = position;
    $('pan').value = positions[view];
    $('pan-value').value = positions[view] + '%';
    $('pan-label').textContent = horizontal ? 'Horizontal crop' : 'Vertical crop';
    $('pan').disabled = Math.abs(ratio-ratios[view]) < .000001;
    preview?.refresh();
  }
  $('preview').addEventListener('hotspots:change',({detail}) => {
    $('hint').textContent = detail.visible + ' of ' + detail.total + ' pins in frame';
    const c = detail.crop;
    Object.assign($('crop-box').style,{left:c.x*100+'%',top:c.y*100+'%',width:(c.right-c.x)*100+'%',height:(c.bottom-c.y)*100+'%'});
  });
  function setView(mode) {
    view = mode;
    canvas.dataset.view = mode;
    for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    preview?.destroy();
    preview = null;
    const edit = mode === 'edit';
    $('sheet').hidden = !edit;
    $('preview').hidden = edit;
    $('edit-tools').hidden = !edit;
    $('crop-tools').hidden = edit;
    if (edit) select(selected,false);
    else {
      showCrop();
      preview = new CropHotspots($('preview'),{items:activePins(),list:$('visitor-list')});
    }
  }
  for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click',() => setView(b.dataset.mode));
  $('pan').addEventListener('input',() => {
    positions[view]=Number($('pan').value);
    modified = true;
    showCrop();
  });
  $('upload').addEventListener('change',async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const version = ++uploadVersion;
    if (!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)) {
      $('notice').textContent = 'Choose a JPG, PNG, WebP or AVIF image.'; return;
    }
    $('notice').textContent = 'Reading image…';
    try {
      const data = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const img = new Image();
      img.src = data;
      await img.decode();
      if (version !== uploadVersion) return;
      if (modified && !window.confirm('Replace this image and its current pins?')) { $('notice').textContent=''; return; }
      pins = []; selected = -1; modified = false;
      positions.desktop = positions.mobile = 50;
      $('image-name').textContent = file.name;
      $('alt-text').value = '';
      updateSource(data,img.naturalWidth,img.naturalHeight);
      setView('edit');
      $('notice').textContent = 'Image ready. Click or tap to place your first pin.';
    } catch {
      if (version === uploadVersion) $('notice').textContent = 'This image could not be read. Try a JPG, PNG, WebP or AVIF file.';
    }
  });

  $('save-project').addEventListener('click', () => {
    const title = $('image-name').textContent;
    const project = {
      format: 'crop-aware-hotspots', version: 1,
      image: {name: title, src, alt: $('alt-text').value},
      pins, crops: positions
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = (title.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'hotspots') + '.hotspots.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    $('notice').textContent = 'Project download started.';
  });

  const inRange = (value, max) => Number.isFinite(value) && value >= 0 && value <= max;

  function readProject(text) {
    const project = JSON.parse(text);
    if (project?.format !== 'crop-aware-hotspots' || project.version !== 1) {
      throw new Error('Unsupported hotspot project format or version.');
    }
    const {image, pins, crops} = project;
    if (typeof image?.name !== 'string' || typeof image.alt !== 'string' ||
        typeof image.src !== 'string' ||
        !/^data:image\/(jpeg|png|webp|avif);base64,[A-Za-z0-9+/]+=*$/i.test(image.src)) {
      throw new Error('The project must include an embedded JPG, PNG, WebP or AVIF image.');
    }
    if (!Array.isArray(pins) || !pins.every(p => p && inRange(p.x, 1) && inRange(p.y, 1) &&
        typeof p.label === 'string' && typeof p.description === 'string')) {
      throw new Error('The project contains invalid pins.');
    }
    if (!inRange(crops?.desktop, 100) || !inRange(crops?.mobile, 100)) {
      throw new Error('The project contains invalid crop settings.');
    }
    return project;
  }

  $('open-project').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const version = ++uploadVersion;
    $('notice').textContent = 'Opening project…';
    try {
      const project = readProject(await file.text());
      const img = new Image();
      img.src = project.image.src;
      await img.decode();
      if (version !== uploadVersion) return;
      if (modified && !window.confirm('Replace the current project with this file?')) {
        $('notice').textContent = '';
        return;
      }
      pins = project.pins.map(({x,y,label,description}) => ({x,y,label,description}));
      selected = pins.length ? 0 : -1;
      positions.desktop = project.crops.desktop;
      positions.mobile = project.crops.mobile;
      $('image-name').textContent = project.image.name;
      $('alt-text').value = project.image.alt;
      updateSource(img.src, img.naturalWidth, img.naturalHeight);
      setView('edit');
      modified = false;
      $('notice').textContent = 'Opened ' + file.name + '.';
    } catch (error) {
      if (version === uploadVersion) {
        const reason = error.constructor === Error ? error.message : 'Choose a valid hotspot project file.';
        $('notice').textContent = 'Could not open project. ' + reason;
      }
    }
  });

  function attribute(s) {
    return s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }
  function embed() {
    const items = JSON.stringify(activePins(),null,2).replaceAll('<','\\u003c');
    const style = assets.css + '\n.ch-embed {max-width:100%}.ch-embed > .ch-frame {width:100%;aspect-ratio:16/9;overflow:hidden}.ch-embed > .ch-frame > img {display:block;width:100%;height:100%;object-fit:cover;object-position:var(--ch-desktop)}\n@media(max-width:600px){.ch-embed > .ch-frame {aspect-ratio:3/4}.ch-embed > .ch-frame > img {object-position:var(--ch-mobile)}}';
    const vars = '--ch-desktop:'+cropValues('desktop').position+';--ch-mobile:'+cropValues('mobile').position;
    return '<style>\n'+style+'\n</style>\n<div class="ch-embed" style="'+vars+'">\n  <div class="ch-frame"><img alt="'+attribute($('alt-text').value)+'" src="'+src+'"></div>\n  <div class="ch-items"></div>\n</div>\n<script>\n(function () {\nconst root = document.currentScript.previousElementSibling;\nif (!window.CropHotspots) {\n'+assets.js+'\n}\nnew CropHotspots(root.querySelector(".ch-frame"), {list:root.querySelector(".ch-items"),items:'+items+'});\n})();\n</script>';
  }
  $('export').addEventListener('click',() => {
    $('code').value = embed();
    $('copy-status').textContent='';
    $('export-dialog').showModal();
  });
  $('alt-text').addEventListener('input',() => { modified = true; $('code').value = embed(); });
  $('dismiss').addEventListener('click',() => $('export-dialog').close());
  $('copy').addEventListener('click',async () => {
    try {
      await navigator.clipboard.writeText($('code').value);
      $('copy-status').textContent='Copied. Paste the snippet into your website.';
    } catch {
      $('code').focus(); $('code').select();
      let copied=false;
      try { copied=document.execCommand('copy'); } catch {}
      $('copy-status').textContent=copied ? 'Copied. Paste the snippet into your website.' : 'Code selected. Use your device’s Copy command.';
    }
  });
  $('alt-text').value='Orange floor lamp, olive lounge chair, walnut table and ceramic vase in a reading room';
  updateSource(src,1536,1024);
  setView('edit');
})();
