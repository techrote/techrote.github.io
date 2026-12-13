const dock = document.querySelector('#orbit-dialog');
if (dock) {
  const title = dock.querySelector('#orbit-title');
  const stage = dock.querySelector('#orbit-stage');
  const state = dock.querySelector('#orbit-state');
  const source = dock.querySelector('#orbit-source');
  const download = dock.querySelector('#orbit-download');
  const reset = dock.querySelector('#orbit-reset');
  let loader, session = 0, src = null, shown = null, request, trigger;
  const clear = () => {
    session++;
    request?.abort();
    stage.replaceChildren();
    if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
    shown = null;
    src = null;
    download.hidden = true;
    download.removeAttribute('href');
    reset.disabled = true;
  };
  const eye = async (button) => {
    clear();
    const token = session, url = button.dataset.orbit;
    trigger = button;
    title.textContent = button.dataset.title;
    source.href = button.dataset.source;
    state.textContent = 'Loading interactive model…';
    request = new AbortController();
    dock.showModal();
    try {
      let href = url;
      if (/\.gz$/i.test(url)) {
        const res = await fetch(url, {signal:request.signal});
        if (!res.ok) throw new Error('The model download is unavailable.');
        const raw = await res.blob();
        const header = new Uint8Array(await raw.slice(0, 4).arrayBuffer());
        const encoded = header[0] === 31 && header[1] === 139;
        if (encoded && !('DecompressionStream' in globalThis)) throw new Error('This browser cannot open the compressed preview.');
        const body = encoded ? await new Response(raw.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await raw.arrayBuffer();
        if (new TextDecoder().decode(body.slice(0,4)) !== 'glTF') throw new Error('The model download is not a GLB.');
        if (token !== session) return;
        href = URL.createObjectURL(new Blob([body],{type:'model/gltf-binary'}));
      }
      if (token !== session) return;
      src = href;
      loader ??= import('/astromecha/models/vendor/model-viewer.min.js').catch((e) => {loader=null; throw e;});
      await loader;
      await customElements.whenDefined('model-viewer');
      if (token !== session) return;
      const m = document.createElement('model-viewer');
      shown = m;
      m.alt = title.textContent + ' interactive 3D model; drag to orbit, scroll or pinch to zoom.';
      for (const [key,value] of Object.entries({'camera-controls':'','touch-action':'pan-y','environment-image':'neutral','camera-orbit':button.dataset.orbitAngle || '25deg 60deg auto','interaction-prompt':'none','shadow-intensity':'0'})) m.setAttribute(key,value);
      m.addEventListener('load',() => {
        if (token !== session) return;
        state.textContent = 'Model loaded. Drag to orbit, scroll or pinch to zoom.';
        reset.disabled = false;
        download.href = src;
        download.download = button.dataset.filename || 'preview.glb';
        download.hidden = false;
      });
      m.addEventListener('error',() => {
        if (token === session) state.textContent='The 3D preview could not render here. The Blender source is still available.';
      });
      stage.append(m);
      m.src = href;
    } catch (e) {
      if (token === session && e.name !== 'AbortError') state.textContent='Couldn’t load the 3D preview. Use the Blender source or the stills.';
    }
  };
  dock.querySelector('.orbit-close').addEventListener('click',() => dock.close());
  reset.addEventListener('click',() => {
    if (!shown) return;
    shown.cameraOrbit=trigger.dataset.orbitAngle || '25deg 60deg auto';
    shown.cameraTarget='auto auto auto';
    shown.fieldOfView='auto';
    shown.jumpCameraToGoal?.();
  });
  dock.addEventListener('close',() => { clear();trigger?.focus(); });
  for (const b of document.querySelectorAll('button[data-orbit]')) {
    b.hidden = false; b.addEventListener('click',() => eye(b));
  }
}
