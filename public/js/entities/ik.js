/* Inverse kinematics: FABRIK with joint limits. docs/ENTITY-SYSTEM.md, "IK".
 *
 * FABRIK (Aristidou and Lasenby 2011, Graphical Models 73(5)) solves a chain on joint positions alone:
 * a backward pass pins the tip to the goal and pulls each joint after it at its bone's length, a forward
 * pass pins the root and pushes back out. It converges in a few passes, never flips, and costs a handful
 * of vector ops per joint. The 2016 extension (Aristidou, Chrysanthou, Lasenby) applies joint constraints
 * inside the passes; here each pass's positions are turned straight into bone rotations, each rotation is
 * projected onto its joint's hinge plane and clamped to its range, and the chain is run forward again, so a
 * finger can only fold the way a finger folds. Two or three outer iterations are enough for a finger.
 *
 *   const ik = makeIK(THREE);
 *   ik.solve([{ bone: mcp, hinge: [1, 0, 0], min: -0.3, max: 1.6 }, { bone: pip, hinge: [1, 0, 0], min: 0, max: 1.9 }, ...],
 *            goalWorld, { iters: 3, weight: 1 });
 * hinge: the joint's axis in the bone's rest frame; the angle is measured from the bone's rest rotation
 * (bone.userData.restQ, set by rig.build). A joint with no hinge turns freely (a ball), up to `cone`.
 */
export function makeIK(THREE) {
  const P = [], Q = [], L = [], saved = [];
  const v = new THREE.Vector3(), d = new THREE.Vector3(), r = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3();
  const qp = new THREE.Quaternion(), qa = new THREE.Quaternion(), qr = new THREE.Quaternion();
  const ensure = (n) => { while (P.length <= n) { P.push(new THREE.Vector3()); Q.push(new THREE.Vector3()); L.push(0); saved.push(new THREE.Quaternion()); } };

  function positions(chain) {
    chain[0].bone.updateMatrixWorld(true);
    const n = chain.length;
    for (let i = 0; i < n; i++) P[i].setFromMatrixPosition(chain[i].bone.matrixWorld);
    const last = chain[n - 1].bone;
    P[n].set(0, last.userData.len, 0).applyMatrix4(last.matrixWorld);
  }

  function solve(chain, goal, { iters = 3, passes = 2, weight = 1 } = {}) {
    const n = chain.length;
    ensure(n);
    for (let i = 0; i < n; i++) saved[i].copy(chain[i].bone.quaternion);
    for (let it = 0; it < iters; it++) {
      positions(chain);
      for (let i = 0; i < n; i++) L[i] = P[i].distanceTo(P[i + 1]);
      for (let i = 0; i <= n; i++) Q[i].copy(P[i]);
      for (let p = 0; p < passes; p++) {
        Q[n].copy(goal);
        for (let i = n - 1; i >= 0; i--) Q[i].copy(Q[i + 1]).add(d.subVectors(Q[i], Q[i + 1]).setLength(L[i]));
        Q[0].copy(P[0]);
        for (let i = 0; i < n; i++) Q[i + 1].copy(Q[i]).add(d.subVectors(Q[i + 1], Q[i]).setLength(L[i]));
      }
      // to rotations, one joint at a time down the chain, each limited, each moving the rest with it
      for (let i = 0; i < n; i++) {
        const J = chain[i], b = J.bone, rest = b.userData.restQ;
        b.parent.getWorldQuaternion(qp).invert();
        const from = P[i].setFromMatrixPosition(b.matrixWorld);
        d.subVectors(Q[i + 1], from).applyQuaternion(qp).normalize();   // wanted direction, parent frame
        r.set(0, 1, 0).applyQuaternion(rest);                          // rest direction, parent frame
        if (J.hinge) {
          a.fromArray(J.hinge).applyQuaternion(rest).normalize();
          d.addScaledVector(a, -d.dot(a));
          if (d.lengthSq() < 1e-10) continue;
          d.normalize();
          let th = Math.atan2(a.dot(c.crossVectors(r, d)), r.dot(d));
          th = Math.min(J.max ?? Math.PI, Math.max(J.min ?? -Math.PI, th));
          qa.setFromAxisAngle(v.fromArray(J.hinge).normalize(), th);
          b.quaternion.copy(rest).multiply(qa);
        } else {
          qr.setFromUnitVectors(r, d);
          if (J.cone !== undefined) {
            const ang = 2 * Math.acos(Math.min(1, Math.abs(qr.w)));
            if (ang > J.cone) qr.slerp(qa.identity(), 1 - J.cone / ang);
          }
          b.quaternion.copy(qr).multiply(rest);
        }
        b.updateMatrixWorld(true);
      }
    }
    if (weight < 1) for (let i = 0; i < n; i++) { qa.copy(chain[i].bone.quaternion); chain[i].bone.quaternion.copy(saved[i]).slerp(qa, Math.max(0, weight)); }
    chain[0].bone.updateMatrixWorld(true);
    positions(chain);
    return P[n].distanceTo(goal);      // how far the tip is from the goal
  }
  return { solve };
}
