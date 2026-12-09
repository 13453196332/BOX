const StructureConstruction = (() => {
  function scaffoldGeo(w, h) {
    const S = new Soup(), c = mulC(COL.woodL, .9), c2 = COL.wood;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.seg([a * w, 0, b * w], [a * w, h, b * w], .04, .035, c, { l: L_WOOD, n: 4 });
    for (let y = .9; y < h; y += 1.05) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = q[k], [cc, d] = q[(k + 1) % 4]; S.seg([a * w, y, b * w], [cc * w, y, d * w], .03, .03, c2, { l: L_WOOD, n: 4 }); if (k & 1) S.seg([a * w, y - .9, b * w], [cc * w, y, d * w], .022, .022, c, { l: L_WOOD, n: 3 }); }
    S.box(w * 1.2, .05, .34, 0, Math.min(h - .2, 1.95), w + .12, c2, { l: L_WOOD }); S.box(.34, .05, w * 1.2, -w - .12, Math.min(h - .25, .95), 0, c, { l: L_WOOD });
    return S.build();
  }

  function mesh(soup) {
    const model = new THREE.Mesh(soup.build(), MAT.world);
    model.castShadow = model.receiveShadow = true;
    return model;
  }

  function parts(parent, blueprints, start, gap, makeMesh = mesh) {
    return blueprints.map(({ soup, y = 0 }, i) => {
      const model = makeMesh(soup);
      model.visible = false;
      parent.add(model);
      return { mesh: model, y, t0: start + i * gap, landed: false, soup };
    });
  }

  function scaffold(parent, width, height, castShadow = true) {
    const model = new THREE.Mesh(scaffoldGeo(width, height), MAT.world);
    model.castShadow = castShadow;
    model.scale.y = .01;
    parent.add(model);
    return model;
  }

  function dispose(model) {
    if (!model) return;
    model.removeFromParent();
    model.traverse(node => node.geometry?.dispose());
  }

  const drop = progress => 1 - sat(progress) ** 2;

  function update(scaffold, parts, time, end, origin, dropTime = .24, dropHeight = 2.2) {
    if (scaffold) scaffold.scale.y = Math.max(.01, easeOutBack(time / .3) * (1 - smooth(end - .25, end, time)));
    for (const p of parts) {
      const u = (time - p.t0) / dropTime;
      if (u < 0) continue;
      p.mesh.visible = true;
      p.mesh.position.y = p.y + dropHeight * drop(u);
      const settle = sat((u - 1) / .5);
      p.mesh.scale.y = 1 - .1 * Math.sin(settle * PI) * (1 - settle);
      if (u >= 1 && !p.landed) {
        p.landed = true;
        fxDust(origin.x + rr(-.5, .5), origin.y + p.y + .18, origin.z + rr(-.5, .5), 4, .67, { speed: 1.4 });
        sfx('hammer', origin.x, origin.z, .55);
      }
    }
  }

  return { mesh, parts, scaffold, update, dispose, drop };
})();
