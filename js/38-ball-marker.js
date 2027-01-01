/* v1.16.26 落地球指示：球在地上（滾動／彈跳）時顯示閃爍光圈；第一次落地另有擴散波紋 */
'use strict';
{
  const mk = (a, b, col) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 999; m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
  const ring = mk(.72, 1, 0xffe63a), wave = mk(.86, 1, 0xffffff);
  let play = null, landed = false, hit = 0;
  const tick = cam => {
    ring.visible = wave.visible = false;
    if (!PL || PL.pick || PL.state !== 'flight' || !ballMesh.visible) return;
    if (PL !== play) { play = PL; landed = false; }
    const p = ballMesh.position, now = performance.now() / 1000;
    const first = PL.sim && PL.sim.first;
    if (!landed && first && PL.t >= first.t) { landed = true; hit = now; wave.position.set(first.x, .06, first.z); }
    if (!landed) return;
    const s = clamp(cam.position.distanceTo(p) * .042, .9, 3.6);      // 鏡頭越遠光圈越大
    ring.visible = true; ring.position.set(p.x, .07, p.z); ring.scale.setScalar(s * (1 + .18 * Math.sin(now * 9))); ring.material.opacity = .65 + .35 * Math.sin(now * 13);
    const k = (now - hit) / .7; if (k < 1) { wave.visible = true; wave.scale.setScalar(s * (.6 + 2.6 * k)); wave.material.opacity = 1 - k; }
    ring.updateMatrixWorld(); wave.updateMatrixWorld();
  };
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (r, s, cam) { prev.apply(this, arguments); try { tick(cam); } catch (e) { console.warn('[marker]', e); } };
  window.BALLMARK = ring;
}
