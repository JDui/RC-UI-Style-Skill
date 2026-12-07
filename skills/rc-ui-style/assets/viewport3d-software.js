/* On-demand Canvas 2D projection of the same triangle meshes used by WebGL. */
(() => {
  'use strict';

  function prepareMesh(mesh) {
    const vertices = [];
    const triangles = [];
    const indices = new Map();
    for (let i = 0; i < mesh.positions.length; i += 9) {
      const corners = [];
      const normal = [0, 0, 0];
      for (let j = i; j < i + 9; j += 3) {
        const position = mesh.positions.slice(j, j + 3);
        const key = position.join(',');
        if (!indices.has(key)) {
          indices.set(key, vertices.length);
          vertices.push(position);
        }
        corners.push(indices.get(key));
        for (let axis = 0; axis < 3; axis++) normal[axis] += mesh.normals[j + axis];
      }
      triangles.push({ corners, normal });
    }
    return { vertices, triangles };
  }

  function transform(matrix, x, y, z) {
    return [
      matrix[0]*x + matrix[4]*y + matrix[8]*z + matrix[12],
      matrix[1]*x + matrix[5]*y + matrix[9]*z + matrix[13],
      matrix[2]*x + matrix[6]*y + matrix[10]*z + matrix[14],
      matrix[3]*x + matrix[7]*y + matrix[11]*z + matrix[15]
    ];
  }

  const near = p => p[2] + p[3];
  function intersect(a, b) {
    const t = near(a) / (near(a) - near(b));
    return a.map((value, i) => value + (b[i] - value) * t);
  }
  function clipTriangle(points) {
    if (points.every(p => near(p) >= 0)) return points;
    const result = [];
    let from = points[points.length - 1];
    for (const to of points) {
      if ((near(to) >= 0) !== (near(from) >= 0)) result.push(intersect(from, to));
      if (near(to) >= 0) result.push(to);
      from = to;
    }
    return result;
  }

  function create(context, geometry) {
    const meshes = Object.fromEntries(Object.entries(geometry).map(([id, mesh]) => [id, prepareMesh(mesh)]));
    return function draw({ view, objects, selected, modelMatrix, orthographic, grid, axes, width, height }) {
      const ctx = context;
      const projected = (x, y, z) => transform(view.matrix, x, y, z);
      const sx = p => (1 + p[0] / p[3]) * width / 2;
      const sy = p => (1 - p[1] / p[3]) * height / 2;
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#17222c');
      sky.addColorStop(.56, '#263443');
      sky.addColorStop(1, '#1d2933');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      function floorLine(x0, z0, x1, z1, color, weight) {
        let a = projected(x0, 0, z0), b = projected(x1, 0, z1);
        if (near(a) < 0 && near(b) < 0) return;
        if (near(a) < 0) a = intersect(a, b);
        else if (near(b) < 0) b = intersect(b, a);
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.beginPath();
        ctx.moveTo(sx(a), sy(a));
        ctx.lineTo(sx(b), sy(b));
        ctx.stroke();
      }
      if (grid) {
        for (let i = -16; i <= 16; i++) {
          const line = i % 5 === 0 ? '#62718166' : '#62718135';
          floorLine(i, -16, i, 16, line, .7);
          floorLine(-16, i, 16, i, line, .7);
        }
      }
      if (axes) {
        floorLine(-12, 0, 12, 0, '#9e586a', 1);
        floorLine(0, -12, 0, 12, '#537aa3', 1);
      }

      const faces = [];
      for (const [id, object] of Object.entries(objects)) {
        if (!object.visible) continue;
        const [x, y, z] = object.position;
        const radius = object.scale * (1 + .18 * y);
        const ground = projected(x, 0, z), side = projected(x + radius, 0, z), front = projected(x, 0, z + radius);
        if ([ground, side, front].every(p => near(p) > 0)) {
          const px = sx(ground), py = sy(ground);
          ctx.save();
          ctx.transform(sx(side) - px, sy(side) - py, sx(front) - px, sy(front) - py, px, py);
          const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.6);
          shadow.addColorStop(0, 'rgba(7,10,15,' + (.54 / (1 + .3*y)) + ')');
          shadow.addColorStop(1, 'rgba(7,10,15,0)');
          ctx.fillStyle = shadow;
          ctx.fillRect(-1.6,-1.6,3.2,3.2);
          ctx.restore();
        }

        const mesh = meshes[id], model = modelMatrix(object);
        const world = mesh.vertices.map(p => transform(model, ...p));
        const clips = world.map(p => projected(p[0], p[1], p[2]));
        const base = [1, 3, 5].map(i => parseInt(object.color.slice(i,i+2), 16));
        for (const face of mesh.triangles) {
          const [a, b, c] = face.corners;
          const [nx, ny, nz] = face.normal;
          const normal = [model[0]*nx + model[8]*nz, model[5]*ny, model[2]*nx + model[10]*nz];
          const n = Math.hypot(...normal) || 1;
          const viewer = orthographic ? view.forward.map(v => -v) :
            view.eye.map((v, axis) => v - (world[a][axis] + world[b][axis] + world[c][axis]) / 3);
          const distance = Math.hypot(...viewer) || 1;
          const facing = (normal[0]*viewer[0] + normal[1]*viewer[1] + normal[2]*viewer[2]) / (n*distance);
          if (facing < -.04) continue;
          const pixels = clipTriangle([clips[a], clips[b], clips[c]]);
          if (pixels.length < 3) continue;
          const diffuse = Math.max(0, (-.36*normal[0] + .76*normal[1] + .54*normal[2]) / n);
          const half = [viewer[0]/distance - .36, viewer[1]/distance + .76, viewer[2]/distance + .54];
          const highlight = Math.pow(Math.max(0,
            (normal[0]*half[0] + normal[1]*half[1] + normal[2]*half[2]) / (n * (Math.hypot(...half) || 1))
          ), 72 - 62*object.roughness) * (1-object.roughness);
          const rim = Math.pow(1 - Math.max(0, Math.min(1, facing)), id === selected ? 4 : 8);
          const light = .34 + .13*Math.max(0,normal[1]/n) + .69*diffuse;
          const rgb = base.map((v, i) => Math.min(255, Math.round(v*light + 88*highlight + [29,47,64][i]*rim)));
          const depth = pixels.reduce((sum, p) => sum + p[2]/p[3], 0) / pixels.length;
          faces.push({ pixels, depth, color: 'rgb(' + rgb.join(',') + ')' });
        }
      }

      faces.sort((a,b) => b.depth - a.depth);
      ctx.lineWidth = .55;
      ctx.lineJoin = 'round';
      for (const face of faces) {
        ctx.fillStyle = face.color;
        ctx.strokeStyle = face.color;
        ctx.beginPath();
        ctx.moveTo(sx(face.pixels[0]), sy(face.pixels[0]));
        for (let i = 1; i < face.pixels.length; i++) ctx.lineTo(sx(face.pixels[i]), sy(face.pixels[i]));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    };
  }
  window.RCSoftwareViewport = { create };
})();
