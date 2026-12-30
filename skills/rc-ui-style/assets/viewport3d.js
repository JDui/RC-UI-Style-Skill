(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const app = document.body;
  const canvas = $('#viewport-canvas');
  const stage = $('#viewport-stage');
  const compact = matchMedia('(max-width: 900px)');
  const embedded = document.documentElement.hasAttribute('data-studio');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let panelActive = true;
  let cameraFrame = 0;
  if (embedded) $('.studio-view-actions').append($('#studio-theme'));
  const radians = Math.PI / 180;
  const defaults = {
    cube: { name: '圆角方体', type: 'Cube', icon: 'cube', position: [0, 0.92, 0], rotation: 20, scale: 1, color: '#7cbeb3', roughness: 0.45, visible: true },
    sphere: { name: '球体', type: 'Sphere', icon: 'sphere', position: [2.35, 0.82, -0.25], rotation: 0, scale: 1, color: '#7e9bd1', roughness: 0.3, visible: true },
    torus: { name: '圆环', type: 'Torus', icon: 'ring', position: [-2.3, 1.02, 0.15], rotation: -15, scale: 1, color: '#e5b18a', roughness: 0.6, visible: true }
  };
  const objects = Object.fromEntries(Object.entries(defaults).map(([id, value]) => [id, { ...value, position: [...value.position] }]));
  const initialCamera = { yaw: -0.24, pitch: 0.4, distance: 10.4, target: [0, 0.65, 0] };
  const camera = { ...initialCamera, target: [...initialCamera.target] };
  const meshes = {};
  const pointers = new Map();
  let selected = 'cube';
  let activePane = 'viewport';
  let dragMode = 'orbit';
  let projection = 'perspective';
  let showGrid = true;
  let showAxes = true;
  let gl;
  let softwareCanvas;
  let drawSoftware;
  let program;
  let locations;
  let floorMesh;
  let axisX;
  let axisZ;
  let framePending = false;
  let drawCount = 0;
  let lastPair = null;
  let gestureMoved = false;
  let rendererLost = false;
  let readyScheduled = false;
  let recentFocus = document.activeElement;
  app.dataset.ready = 'false';

  const add = (a, b) => a.map((value, i) => value + b[i]);
  const sub = (a, b) => a.map((value, i) => value - b[i]);
  const mul = (a, scale) => a.map((value) => value * scale);
  const dot = (a, b) => a.reduce((total, value, i) => total + value * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = (value) => { const length = Math.hypot(...value) || 1; return mul(value, 1 / length); };
  const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
  const color = (value) => [1, 3, 5].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  function matrixMultiply(a, b) {
    const out = new Array(16).fill(0);
    for (let column = 0; column < 4; column++) for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) out[column * 4 + row] += a[k * 4 + row] * b[column * 4 + k];
    return out;
  }

  function modelMatrix(object, extraScale = 1) {
    const angle = object.rotation * radians, scale = object.scale * extraScale;
    const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
    return [c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, ...object.position, 1];
  }

  function cameraBasis() {
    const offset = [Math.cos(camera.pitch) * Math.sin(camera.yaw), Math.sin(camera.pitch), Math.cos(camera.pitch) * Math.cos(camera.yaw)];
    const eye = add(camera.target, mul(offset, camera.distance));
    const forward = normalize(sub(camera.target, eye));
    const right = normalize(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    return { eye, forward, right, up };
  }

  function framing(aspect){return clamp(.89/aspect,.59,2.6)}
  function viewProjection(aspect) {
    const basis = cameraBasis(), { eye, forward: f, right: r, up: u } = basis;
    const view = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
    let projectionMatrix;
    if (projection === 'orthographic') {
      const height = camera.distance * Math.tan(25 * radians)*framing(aspect), width = height * aspect;
      projectionMatrix = [1 / width, 0, 0, 0, 0, 1 / height, 0, 0, 0, 0, -2 / 99.9, 0, 0, 0, -100.1 / 99.9, 1];
    } else {
      const fov = 1 / (Math.tan(25 * radians)*framing(aspect));
      projectionMatrix = [fov / aspect, 0, 0, 0, 0, fov, 0, 0, 0, 0, -100.1 / 99.9, -1, 0, 0, -20 / 99.9, 0];
    }
    return { matrix: matrixMultiply(projectionMatrix, view), ...basis };
  }

  function surface(uSteps, vSteps, sample, flip = false) {
    const positions = [], normals = [];
    const push = (u, v) => { const point = sample(u, v); positions.push(...point.position); normals.push(...point.normal); };
    for (let u = 0; u < uSteps; u++) for (let v = 0; v < vSteps; v++) {
      const corners = [[u / uSteps, v / vSteps], [(u + 1) / uSteps, v / vSteps], [(u + 1) / uSteps, (v + 1) / vSteps], [u / uSteps, (v + 1) / vSteps]];
      const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      order.forEach((index) => push(...corners[index]));
    }
    return { positions, normals };
  }

  function cubeGeometry() {
    const result = { positions: [], normals: [] };
    const faces = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
    faces.forEach(([n, u, v]) => {
      const face = surface(8, 8, (a, b) => {
        const point = add(n, add(mul(u, a * 2 - 1), mul(v, b * 2 - 1)));
        const inner = point.map((value) => clamp(value, -0.8, 0.8));
        const normal = normalize(sub(point, inner));
        return { position: mul(add(inner, mul(normal, 0.2)), 0.82), normal };
      });
      result.positions.push(...face.positions); result.normals.push(...face.normals);
    });
    return result;
  }

  const geometry = {
    cube: cubeGeometry(),
    sphere: surface(48, 24, (u, v) => { const theta = v * Math.PI, phi = u * Math.PI * 2; const normal = [Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)]; return { position: mul(normal, 0.82), normal }; }),
    torus: surface(64, 20, (u, v) => {
      const a = u * Math.PI * 2, b = v * Math.PI * 2, radius = 0.72 + 0.23 * Math.cos(b);
      const position = [radius * Math.cos(a), -radius * Math.sin(a), 0.23 * Math.sin(b)];
      const normal = [Math.cos(a) * Math.cos(b), -Math.sin(a) * Math.cos(b), Math.sin(b)];
      return { position, normal };
    }, true)
  };

  const vertexSource = `#version 300 es
  in vec3 aPosition;
  in vec3 aNormal;
  uniform mat4 uModel;
  uniform mat4 uViewProjection;
  out vec3 vWorld;
  out vec3 vNormal;
  void main() {
    vec4 world = uModel * vec4(aPosition, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(uModel) * aNormal);
    gl_Position = uViewProjection * world;
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  in vec3 vWorld;
  in vec3 vNormal;
  uniform vec3 uColor;
  uniform vec3 uEye;
  uniform float uRoughness;
  uniform bool uFloor;
  uniform bool uGrid;
  uniform bool uUnlit;
  uniform vec4 uShadows[3];
  out vec4 outputColor;
  void main() {
    vec3 result;
    if (uFloor) {
      result = vec3(0.119, 0.163, 0.205);
      if (uGrid) {
        vec2 lines = abs(fract(vWorld.xz - 0.5) - 0.5) / max(fwidth(vWorld.xz), vec2(0.0001));
        float line = 1.0 - min(min(lines.x, lines.y), 1.0);
        result = mix(result, vec3(0.28, 0.35, 0.42), line * 0.36);
      }
      float shadow = 0.0;
      for (int index = 0; index < 3; index++) {
        vec2 delta = vWorld.xz - uShadows[index].xy;
        float spread = max(0.1, uShadows[index].z);
        shadow += exp(-dot(delta, delta) / spread) * uShadows[index].w;
      }
      result *= 1.0 - min(0.54, shadow * 0.43);
      float fog = smoothstep(8.0, 24.0, length(vWorld.xz));
      result = mix(result, vec3(0.094, 0.137, 0.18), fog);
    } else if (uUnlit) {
      result = uColor;
    } else {
      vec3 normal = normalize(vNormal);
      vec3 light = normalize(vec3(-0.45, 0.95, 0.65));
      vec3 view = normalize(uEye - vWorld);
      float diffuse = max(dot(normal, light), 0.0);
      float ambient = 0.34 + 0.13 * max(normal.y, 0.0);
      float specular = pow(max(dot(normal, normalize(light + view)), 0.0), mix(100.0, 8.0, uRoughness));
      float edge = pow(1.0 - max(dot(normal, view), 0.0), 3.0);
      result = uColor * (ambient + diffuse * 0.68) + vec3(specular * (1.0 - uRoughness) * 0.38) + vec3(0.07, 0.1, 0.12) * edge;
    }
    outputColor = vec4(result, 1.0);
  }`;

  function compile(type, source) {
    const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  function upload(data, mode) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const positions = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, positions); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locations.aPosition); gl.vertexAttribPointer(locations.aPosition, 3, gl.FLOAT, false, 0, 0);
    const normals = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, normals); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locations.aNormal); gl.vertexAttribPointer(locations.aNormal, 3, gl.FLOAT, false, 0, 0);
    return { vao, count: data.positions.length / 3, mode: mode || gl.TRIANGLES };
  }

  function showRendererError(message) {
    app.dataset.renderer = 'unavailable';
    app.dataset.ready = 'false';
    $('#renderer-error').hidden = false;
    $('#renderer-error-message').textContent = message;
    $('#renderer-label').textContent = '视图不可用';
  }

  function initializeSoftware() {
    if (!drawSoftware) {
      let surface = canvas, context;
      try { context = canvas.getContext('2d', { alpha: false }); } catch {}
      if (!context) {
        surface = document.createElement('canvas');
        surface.className = 'studio-software-surface';
        surface.setAttribute('aria-hidden', 'true');
        context = surface.getContext('2d', { alpha: false });
        if (context) canvas.after(surface);
      }
      if (!context) {
        showRendererError('浏览器无法创建 WebGL 2 或 Canvas 2D 视图。场景属性仍可查看。');
        return;
      }
      softwareCanvas = surface;
      drawSoftware = window.RCSoftwareViewport.create(context, geometry);
    }
    app.dataset.renderer = 'canvas2d';
    rendererLost = false;
    $('#renderer-error').hidden = true;
    $('#renderer-label').textContent = 'Canvas 2D · 软件渲染';
    render();
  }

  function initializeRenderer() {
    try {
      gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
      if (!gl) { initializeSoftware(); return; }
      program = gl.createProgram();
      const vertex = compile(gl.VERTEX_SHADER, vertexSource), fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
      gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
      gl.deleteShader(vertex); gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      locations = {};
      ['aPosition', 'aNormal'].forEach((key) => { locations[key] = gl.getAttribLocation(program, key); });
      ['uModel', 'uViewProjection', 'uColor', 'uEye', 'uRoughness', 'uFloor', 'uGrid', 'uUnlit', 'uShadows[0]'].forEach((key) => { locations[key] = gl.getUniformLocation(program, key); });
      Object.entries(geometry).forEach(([id, data]) => { meshes[id] = upload(data); });
      floorMesh = upload({ positions: [-26, -0.025, -26, 26, -0.025, -26, 26, -0.025, 26, -26, -0.025, -26, 26, -0.025, 26, -26, -0.025, 26], normals: new Array(6).fill([0, 1, 0]).flat() });
      axisX = upload({ positions: [-12, 0.002, 0, 12, 0.002, 0], normals: [0, 1, 0, 0, 1, 0] }, gl.LINES);
      axisZ = upload({ positions: [0, 0.002, -12, 0, 0.002, 12], normals: [0, 1, 0, 0, 1, 0] }, gl.LINES);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0.094, 0.137, 0.18, 1);
      if (softwareCanvas && softwareCanvas !== canvas) softwareCanvas.remove();
      drawSoftware = null;
      softwareCanvas = null;
      app.dataset.renderer = 'webgl2'; rendererLost = false;
      $('#renderer-error').hidden = true; $('#renderer-label').textContent = 'WebGL 2';
      render();
    } catch {
      initializeSoftware();
    }
  }

  function drawMesh(mesh, model, tint, roughness = 0.5, unlit = false, floor = false) {
    gl.uniformMatrix4fv(locations.uModel, false, model);
    gl.uniform3fv(locations.uColor, tint);
    gl.uniform1f(locations.uRoughness, roughness);
    gl.uniform1i(locations.uUnlit, unlit);
    gl.uniform1i(locations.uFloor, floor);
    gl.bindVertexArray(mesh.vao); gl.drawArrays(mesh.mode, 0, mesh.count);
  }

  function exposeState() {
    const number = (value) => Number(value.toFixed(6));
    canvas.dataset.camera = JSON.stringify({ yaw: number(camera.yaw), pitch: number(camera.pitch), distance: number(camera.distance), target: camera.target.map(number), projection });
    canvas.dataset.selected = selected;
    canvas.dataset.sceneState = JSON.stringify(Object.fromEntries(Object.entries(objects).map(([id, object]) => [id, { position: object.position.map(number), rotation: object.rotation, scale: object.scale, color: object.color, roughness: object.roughness, visible: object.visible }])));
    canvas.dataset.grid = String(showGrid); canvas.dataset.axes = String(showAxes);
    $('#camera-distance').textContent = `${camera.distance.toFixed(1)} m`;
    app.dataset.selected = selected;
  }

  function updateAxes() {
    const {right,up,forward}=cameraBasis();
    for(const item of axes) {
      const {button,line,index,sign}=item;
      const x=50+right[index]*sign*36, y=50-up[index]*sign*36;
      button.style.left=x+'%';button.style.top=y+'%';
      button.style.zIndex=Math.round(11-forward[index]*sign*10);
      line.setAttribute('x2',x);line.setAttribute('y2',y);
      button.setAttribute('aria-pressed',String(-forward[index]*sign>.99999));
    }
  }
  let axes=[];
  function render() {
    updateAxes();
    framePending = false;
    exposeState();
    if (!panelActive || rendererLost) return;
    const software = app.dataset.renderer === 'canvas2d';
    if (!software && (!gl || app.dataset.renderer !== 'webgl2')) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const surface = software ? softwareCanvas : canvas;
    const maxSize = software ? 4096 : gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    const pixelBudget = software ? 2200000 : 24000000;
    const requestedDpr = devicePixelRatio || 1;
    const scale = Math.min(software ? Math.min(requestedDpr, 1.5) : requestedDpr, maxSize / rect.width,
      maxSize / rect.height, Math.sqrt(pixelBudget / (rect.width * rect.height)));
    const width = Math.max(1, Math.round(rect.width * scale)), height = Math.max(1, Math.round(rect.height * scale));
    if (surface.width !== width || surface.height !== height) { surface.width = width; surface.height = height; }
    canvas.dataset.renderScale = String(Number(scale.toFixed(6)));
    canvas.dataset.requestedDpr = String(requestedDpr);
    canvas.dataset.cssSize = JSON.stringify([Number(rect.width.toFixed(3)), Number(rect.height.toFixed(3))]);
    canvas.dataset.bufferSize = JSON.stringify([width, height]);
    const view = viewProjection(rect.width / rect.height);
    if (software) {
      drawSoftware({ view, objects, selected, modelMatrix, orthographic: projection === 'orthographic', grid: showGrid, axes: showAxes, width, height });
      canvas.dataset.drawCount = String(++drawCount);
      app.dataset.ready = 'true';
      return;
    }
    gl.viewport(0, 0, width, height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(program);
    gl.uniformMatrix4fv(locations.uViewProjection, false, view.matrix); gl.uniform3fv(locations.uEye, view.eye); gl.uniform1i(locations.uGrid, showGrid);
    gl.uniform4fv(locations['uShadows[0]'], Object.values(objects).flatMap((object) => [object.position[0], object.position[2], object.scale * object.scale * 0.9, object.visible ? 1 / (1 + Math.max(0, object.position[1] - 1) * 0.4) : 0]));
    gl.disable(gl.CULL_FACE);
    drawMesh(floorMesh, identity(), [0.2, 0.2, 0.2], 1, false, true);
    if (showAxes) { drawMesh(axisX, identity(), [0.47, 0.24, 0.28], 1, true); drawMesh(axisZ, identity(), [0.22, 0.36, 0.53], 1, true); }
    Object.entries(objects).forEach(([id, object]) => {
      if (!object.visible) return;
      if (id === selected) {
        gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
        drawMesh(meshes[id], modelMatrix(object, 1.018), [0.56, 0.82, 1], 1, true);
        gl.disable(gl.CULL_FACE);
      }
      drawMesh(meshes[id], modelMatrix(object), color(object.color), object.roughness);
    });
    gl.bindVertexArray(null);
    canvas.dataset.drawCount = String(++drawCount);
    const error = gl.getError();
    canvas.dataset.glError = String(error);
    if (error !== gl.NO_ERROR) { showRendererError(`绘制失败，WebGL 错误码为 ${error}。场景状态已保留。`); return; }
    if (app.dataset.ready !== 'true' && !readyScheduled) {
      readyScheduled = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        readyScheduled = false;
        if (app.dataset.renderer === 'webgl2' && canvas.dataset.glError === '0') app.dataset.ready = 'true';
      }));
    }
  }

  function requestRender() {
    exposeState();
    if (panelActive && !framePending) { framePending = true; requestAnimationFrame(render); }
  }

  function syncObjectControls() {
    const object = objects[selected];
    $('#selected-object-name').textContent = object.name;
    $('#selected-object-icon').className = `studio-object-icon ${selected === 'sphere' ? 'object-blue' : selected === 'torus' ? 'object-orange' : 'object-teal'}`;
    $('#selected-object-icon use').setAttribute('href', `#s-${object.icon}`);
    $('#active-object').value = selected;
    ['x', 'y', 'z'].forEach((axis, index) => { $(`#position-${axis}`).value = String(object.position[index]); });
    $('#rotation-y').value = String(object.rotation);
    $('#object-scale').value = String(object.scale);
    $('#object-color').value = object.color;
    $('#color-value').textContent = object.color.toUpperCase();
    $('#roughness').value = String(object.roughness);
    $('#roughness-value').textContent = object.roughness.toFixed(2);
    $('#object-visible').checked = object.visible;
    $('#object-triangles').textContent = (geometry[selected].positions.length / 9).toLocaleString('zh-CN');
    document.querySelectorAll('[data-object]').forEach((button) => { button.setAttribute('aria-pressed', String(button.dataset.object === selected)); button.dataset.visible = String(objects[button.dataset.object].visible); });
    $('#visible-object-count').textContent = `${Object.values(objects).filter((item) => item.visible).length} / 3`;
    const triangleCount = Object.entries(objects).filter(([, item]) => item.visible).reduce((total, [id]) => total + geometry[id].positions.length / 9, 0);
    $('#scene-triangles').textContent = `${triangleCount.toLocaleString('zh-CN')} 个三角形`;
  }

  function selectObject(id) {
    if (!objects[id]) return;
    selected = id; syncObjectControls(); requestRender();
    $('#studio-status').textContent = `已选择${objects[id].name}。`;
  }

  function setPane(pane, focusTab = false) {
    activePane = pane; app.dataset.activePane = pane;
    document.querySelectorAll('.studio-tab').forEach((tab) => { const active = tab.dataset.pane === pane; tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1; });
    if (focusTab) $(`#studio-tab-${pane}`).focus();
    requestRender();
  }

  function syncViewportMode() {
    if (embedded && !document.hasFocus()) {
      requestRender();
      return;
    }
    const active = document.activeElement === app && recentFocus?.isConnected ? recentFocus : document.activeElement;
    if (compact.matches) {
      if ($('#scene-panel').contains(active)) setPane('scene');
      else if ($('#properties-panel').contains(active)) setPane('properties');
      else if ($('#studio-main').contains(active)) setPane('viewport');
      else setPane(activePane);
      if (active !== app && active !== document.activeElement && active?.isConnected) {
        active.focus({ preventScroll: true });
        active.scrollIntoView({ block: 'nearest' });
      }
    } else if (active?.classList.contains('studio-tab')) {
      const target = { viewport: $('#studio-main'), scene: $('#scene-panel'), properties: $('#properties-panel') }[active.dataset.pane];
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
    }
    requestRender();
  }

  function stopCameraMove() {
    cancelAnimationFrame(cameraFrame);
    cameraFrame = 0;
  }

  function moveCamera(changes) {
    stopCameraMove();
    const from = { ...camera, target: [...camera.target] };
    const to = { ...from, ...changes };
    const start = performance.now();
    const yawChange = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
    function step(time) {
      const animate = embedded && panelActive && !reducedMotion.matches &&
        document.documentElement.dataset.studioMotion !== 'off' && app.dataset.motion !== 'reduced';
      const progress = animate ? Math.min(1, (time - start) / 360) : 1;
      const eased = 1 - (1 - progress) ** 3;
      camera.yaw = progress === 1 ? to.yaw : from.yaw + yawChange * eased;
      camera.pitch = from.pitch + (to.pitch - from.pitch) * eased;
      camera.distance = from.distance + (to.distance - from.distance) * eased;
      camera.target = from.target.map((value, i) => value + (to.target[i] - value) * eased);
      requestRender();
      cameraFrame = progress < 1 ? requestAnimationFrame(step) : 0;
    }
    step(start);
  }

  function resetCamera() { moveCamera(initialCamera); }

  function focusSelected() {
    moveCamera({ target: [...objects[selected].position], distance: 4.8 * objects[selected].scale });
  }

  function zoom(factor) { stopCameraMove(); camera.distance = clamp(camera.distance * factor, 2.5, 32); requestRender(); }
  function pan(dx, dy) {
    const { right, up } = cameraBasis(), amount = camera.distance * 0.0016;
    camera.target = add(camera.target, add(mul(right, -dx * amount), mul(up, dy * amount)));
    camera.target = camera.target.map((value) => clamp(value, -8, 8));
  }

  function triangleHit(origin, direction, a, b, c) {
    const edge1 = sub(b, a), edge2 = sub(c, a), p = cross(direction, edge2), determinant = dot(edge1, p);
    if (Math.abs(determinant) < 1e-7) return Infinity;
    const inverse = 1 / determinant, offset = sub(origin, a), u = dot(offset, p) * inverse;
    if (u < 0 || u > 1) return Infinity;
    const q = cross(offset, edge1), v = dot(direction, q) * inverse;
    if (v < 0 || u + v > 1) return Infinity;
    const t = dot(edge2, q) * inverse;
    return t > 0.001 ? t : Infinity;
  }

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect(), nx = ((clientX - rect.left) / rect.width) * 2 - 1, ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    const { eye, forward, right, up } = cameraBasis(), aspect = rect.width / rect.height, slope = Math.tan(25 * radians)*framing(aspect);
    const origin = projection === 'orthographic' ? add(eye, add(mul(right, nx * camera.distance * slope * aspect), mul(up, ny * camera.distance * slope))) : eye;
    const direction = projection === 'orthographic' ? forward : normalize(add(forward, add(mul(right, nx * slope * aspect), mul(up, ny * slope))));
    let nearest = Infinity, result = null;
    Object.entries(objects).forEach(([id, object]) => {
      if (!object.visible) return;
      const angle = -object.rotation * radians, c = Math.cos(angle), s = Math.sin(angle);
      const local = (v) => [(v[0] * c + v[2] * s) / object.scale, v[1] / object.scale, (-v[0] * s + v[2] * c) / object.scale];
      const localOrigin = local(sub(origin, object.position)), localDirection = normalize(local(direction));
      const vertices = geometry[id].positions;
      for (let offset = 0; offset < vertices.length; offset += 9) {
        const distance = triangleHit(localOrigin, localDirection, vertices.slice(offset, offset + 3), vertices.slice(offset + 3, offset + 6), vertices.slice(offset + 6, offset + 9)) * object.scale;
        if (distance < nearest) { nearest = distance; result = id; }
      }
    });
    if (result) selectObject(result);
  }

  function pairInfo() {
    const points = [...pointers.values()];
    return points.length < 2 ? null : { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2, distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    stopCameraMove();
    canvas.focus({ preventScroll: true });
    if (!pointers.size) gestureMoved = false;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, pan: event.shiftKey || event.button === 2 });
    canvas.setPointerCapture(event.pointerId); lastPair = pairInfo();
    if (pointers.size > 1) gestureMoved = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = pointers.get(event.pointerId); if (!point) return;
    const dx = event.clientX - point.x, dy = event.clientY - point.y;
    point.x = event.clientX; point.y = event.clientY;
    if (Math.hypot(event.clientX - point.startX, event.clientY - point.startY) > 4) gestureMoved = true;
    const pair = pairInfo();
    if (pair && lastPair) {
      if (pair.distance > 5 && lastPair.distance > 5) camera.distance = clamp(camera.distance * lastPair.distance / pair.distance, 2.5, 32);
      pan(pair.x - lastPair.x, pair.y - lastPair.y);
      lastPair = pair;
    } else if (gestureMoved) {
      if (dragMode === 'pan' || point.pan || event.shiftKey) pan(dx, dy);
      else { camera.yaw -= dx * 0.007; camera.pitch = clamp(camera.pitch + dy * 0.007, -1.57078, 1.57078); }
    }
    requestRender();
  });
  canvas.addEventListener('pointerup', (event) => {
    const point = pointers.get(event.pointerId);
    if (point && pointers.size === 1 && !gestureMoved) pick(event.clientX, event.clientY);
    pointers.delete(event.pointerId); lastPair = pairInfo();
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  });
  const cancelPointer = (event) => { pointers.delete(event.pointerId); lastPair = pairInfo(); };
  canvas.addEventListener('pointercancel', cancelPointer);
  canvas.addEventListener('lostpointercapture', cancelPointer);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => { event.preventDefault(); zoom(Math.exp(clamp(event.deltaY, -500, 500) * 0.001)); }, { passive: false });
  canvas.addEventListener('keydown', (event) => {
    if (event.key.startsWith('Arrow')) {
      stopCameraMove();
      event.preventDefault();
      const dx = event.key === 'ArrowLeft' ? -12 : event.key === 'ArrowRight' ? 12 : 0;
      const dy = event.key === 'ArrowUp' ? -12 : event.key === 'ArrowDown' ? 12 : 0;
      if (event.shiftKey) pan(dx, dy); else { camera.yaw -= dx * 0.007; camera.pitch = clamp(camera.pitch + dy * 0.007, -1.57078, 1.57078); }
      requestRender();
    } else if (['+', '=', '-'].includes(event.key)) { event.preventDefault(); zoom(event.key === '-' ? 1.12 : 1 / 1.12); }
    else if (event.key.toLowerCase() === 'f') { event.preventDefault(); focusSelected(); }
    else if (event.key === '0') { event.preventDefault(); resetCamera(); }
  });

  document.querySelectorAll('[data-object]').forEach((button) => button.addEventListener('click', () => selectObject(button.dataset.object)));
  document.addEventListener('focusin', (event) => { if (event.target !== app) recentFocus = event.target; });
  $('#active-object').addEventListener('change', (event) => selectObject(event.target.value));
  document.querySelectorAll('.studio-tab').forEach((tab) => {
    tab.addEventListener('click', () => setPane(tab.dataset.pane));
    tab.addEventListener('keydown', (event) => {
      const order = ['viewport', 'scene', 'properties'];
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = order.indexOf(activePane);
      setPane(event.key === 'Home' ? order[0] : event.key === 'End' ? order[2] : order[(index + (event.key === 'ArrowRight' ? 1 : 2)) % 3], true);
    });
  });
  compact.addEventListener('change', syncViewportMode);
  $('#projection-mode').addEventListener('change', (event) => { projection = event.target.value; requestRender(); });
  $('#orbit-mode').addEventListener('click', () => { dragMode = 'orbit'; $('#orbit-mode').setAttribute('aria-pressed', 'true'); $('#pan-mode').setAttribute('aria-pressed', 'false'); });
  $('#pan-mode').addEventListener('click', () => { dragMode = 'pan'; $('#orbit-mode').setAttribute('aria-pressed', 'false'); $('#pan-mode').setAttribute('aria-pressed', 'true'); });
  $('#reset-view').addEventListener('click', resetCamera);
  $('#focus-selected').addEventListener('click', focusSelected);
  $('#zoom-in').addEventListener('click', () => zoom(1 / 1.15));
  $('#zoom-out').addEventListener('click', () => zoom(1.15));
  const nav=$('#axis-nav');
  for(const [index,axis] of ['X','Y','Z'].entries())for(const sign of [1,-1]){
    const button=document.createElement('button');
    const color=['#ff6579','#87d85a','#619eff'][index];
    const line=document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1',50);line.setAttribute('y1',50);
    line.setAttribute('stroke',color);line.setAttribute('stroke-width',sign>0?2:1);
    nav.querySelector('svg').append(line);
    button.type='button';
    button.textContent=sign>0?axis:'−'+axis;
    button.style.setProperty('--axis',color);
    button.className=sign>0?'positive':'negative';
    const id=[['right','left'],['top','bottom'],['front','back']][index][sign>0?0:1];
    button.id='view-'+id;
    button.title=button.textContent+' · '+[['右','左'],['顶','底'],['前','后']][index][sign>0?0:1]+'视图';
    button.setAttribute('aria-label',button.title);
    button.onclick=e=>{
      if(e.detail && rotated)return;
      const dir=button.getAttribute('aria-pressed')==='true'?-sign:sign;
      moveCamera({yaw:index===0?dir*Math.PI/2:index===2&&dir<0?Math.PI:0,
        pitch:index===1?dir*(Math.PI/2-.00001):0});
    };
    axes.push({index,sign,button,line});nav.append(button);
  }
  let orbit,rotated=false;
  nav.onpointerdown=e=>{
    if(e.button!==0)return;
    stopCameraMove();rotated=false;
    e.target.setPointerCapture(e.pointerId);
    orbit={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:camera.yaw,pitch:camera.pitch};
  };
  nav.onpointermove=e=>{
    if(orbit?.id!==e.pointerId)return;
    const dx=e.clientX-orbit.x,dy=e.clientY-orbit.y;
    if(!rotated&&Math.hypot(dx,dy)<3)return;
    rotated=true;
    camera.yaw=orbit.yaw-dx*.016;
    camera.pitch=clamp(orbit.pitch+dy*.016,-1.57078,1.57078);
    requestRender();
  };
  nav.onlostpointercapture=()=>{orbit=null};
  updateAxes();
  $('#grid-toggle').addEventListener('change', (event) => { showGrid = event.target.checked; requestRender(); });
  $('#axes-toggle').addEventListener('change', (event) => { showAxes = event.target.checked; requestRender(); });
  $('#object-visible').addEventListener('change', (event) => { objects[selected].visible = event.target.checked; syncObjectControls(); requestRender(); });
  const transformFields = [['position-x', 'position', 0], ['position-y', 'position', 1], ['position-z', 'position', 2], ['rotation-y', 'rotation'], ['object-scale', 'scale']];
  transformFields.forEach(([id, field, index]) => {
    const input = $(`#${id}`);
    input.addEventListener('input', () => {
      if (input.value === '' || !Number.isFinite(input.valueAsNumber) || !input.validity.valid) return;
      const value = input.valueAsNumber;
      if (index !== undefined) objects[selected][field][index] = value; else objects[selected][field] = value;
      requestRender();
      $('#studio-status').textContent = `${objects[selected].name}的变换已更新。`;
    });
    input.addEventListener('change', () => {
      if (input.value === '' || !Number.isFinite(input.valueAsNumber) || !input.validity.valid) {
        let reason = '请输入符合要求的有效数值。';
        if (input.validity.badInput || (input.value !== '' && !Number.isFinite(input.valueAsNumber))) reason = '请输入有效数字。';
        else if (input.value === '') reason = '数值不能为空。';
        else if (input.validity.rangeUnderflow || input.validity.rangeOverflow) reason = `数值应在 ${input.min} 至 ${input.max} 之间。`;
        else if (input.validity.stepMismatch) reason = `数值需符合 ${input.step} 的步长要求，起点为 ${input.min}。`;
        input.value = String(index !== undefined ? objects[selected][field][index] : objects[selected][field]);
        $('#studio-status').textContent = `${reason}已保留上一次有效值。`;
      }
    });
  });
  $('#reset-transform').addEventListener('click', () => { const origin = defaults[selected]; Object.assign(objects[selected], { position: [...origin.position], rotation: origin.rotation, scale: origin.scale }); syncObjectControls(); requestRender(); $('#studio-status').textContent = '已还原所选对象的位置、旋转与缩放。'; });
  $('#object-color').addEventListener('input', (event) => { objects[selected].color = event.target.value; $('#color-value').textContent = event.target.value.toUpperCase(); requestRender(); });
  $('#roughness').addEventListener('input', (event) => { objects[selected].roughness = Number(event.target.value); $('#roughness-value').textContent = Number(event.target.value).toFixed(2); requestRender(); });
  $('#studio-theme').addEventListener('click', () => { app.dataset.theme = app.dataset.theme === 'dark' ? 'light' : 'dark'; syncThemeButton(); });
  function syncThemeButton() { const dark = app.dataset.theme === 'dark'; $('#studio-theme').setAttribute('aria-label', `切换为${dark ? '浅色' : '深色'}`); $('#studio-theme use').setAttribute('href', dark ? '#s-sun' : '#s-moon'); }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    rendererLost = true;
    app.dataset.ready = 'false';
    initializeSoftware();
  });
  canvas.addEventListener('webglcontextrestored', initializeRenderer);
  if (embedded) {
    window.addEventListener('studio:visibility', (event) => {
      panelActive = event.detail?.active === true;
      if (panelActive) requestRender();
      else stopCameraMove();
    });
  }
  new ResizeObserver(requestRender).observe(stage);
  window.addEventListener('resize', requestRender);
  syncThemeButton(); syncObjectControls(); setPane('viewport'); initializeRenderer();
})();
