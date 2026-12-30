(() => {
  const $ = id => document.getElementById(id);
  const frame = $('frame'), image = $('room'), slider = $('pan');
  const stage = frame.parentElement;
  const items = [
    {label:'Dome lamp', x:.128, y:.183, description:'Burnt-orange enamel gives the floor lamp its glossy finish. Its broad dome directs light down toward the reading chair.'},
    {label:'Lounge chair', x:.41, y:.55, description:'Olive corduroy cushions sit inside a curved oak frame. The pin follows the ribbed backrest as the crop moves.'},
    {label:'Pedestal table', x:.722, y:.664, description:'A turned walnut pedestal supports the round tabletop beside the chair.'},
    {label:'Ceramic vase', x:.905, y:.519, description:'A chalk-coloured ceramic vase with a sculpted waist sits on the ledge at the far right of the room.'}
  ];
  const positions = {desktop:50, mobile:50};
  let mode = matchMedia('(max-width:560px)').matches ? 'mobile' : 'desktop';
  let plugin;
  frame.addEventListener('hotspots:change', ({detail}) => {
    $('count').textContent = detail.visible + ' of ' + detail.total + ' pins in frame';
    const c = detail.crop;
    Object.assign($('bounds').style, {left:c.x*100+'%',top:c.y*100+'%',width:(c.right-c.x)*100+'%',height:(c.bottom-c.y)*100+'%'});
  });
  function render() {
    plugin?.resetPan();
    stage.dataset.mode = mode;
    const mobile = mode === 'mobile';
    $('mobile').setAttribute('aria-pressed', String(mobile));
    $('desktop').setAttribute('aria-pressed', String(!mobile));
    $('frame-label').textContent = mobile ? 'Mobile · portrait' : 'Desktop · landscape';
    $('axis').textContent = mobile ? 'Horizontal crop' : 'Vertical crop';
    $('start').textContent = mobile ? 'Left' : 'Top';
    $('end').textContent = mobile ? 'Right' : 'Bottom';
    slider.value = positions[mode];
    $('value').value = slider.value + '%';
    image.style.objectPosition = mobile ? slider.value + '% 50%' : '50% ' + slider.value + '%';
    plugin?.refresh();
  }
  ['desktop','mobile'].forEach(id => $(id).addEventListener('click', () => { mode = id; render(); }));
  slider.addEventListener('input', () => { positions[mode] = Number(slider.value); render(); });
  render();
  plugin = new CropHotspots(frame, {list:$('objects'), items});
  document.querySelector('a[href="#install"]').addEventListener('click', () => { $('install').open = true; });
})();
