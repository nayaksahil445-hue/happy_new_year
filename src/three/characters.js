import * as THREE from 'three';

function createStylizedFace(skinMat, blushColor = '#f48fa1') {
  const face = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1e1620', roughness: 0.25 });
  const highlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blushMat = new THREE.MeshBasicMaterial({ color: blushColor, transparent: true, opacity: 0.45 });

  [-0.085, 0.085].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), eyeMat);
    eye.position.set(x, 0.02, 0.21);
    eye.scale.set(1, 1.15, 0.65);
    face.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), highlightMat);
    glint.position.set(x + 0.009, 0.032, 0.228);
    face.add(glint);

    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.042, 14), blushMat);
    blush.position.set(x * 1.48, -0.045, 0.212);
    face.add(blush);
  });

  // Gentle smile arc
  const smileGeo = new THREE.TorusGeometry(0.048, 0.009, 8, 16, Math.PI);
  const smileMat = new THREE.MeshBasicMaterial({ color: '#8f404d' });
  const smile = new THREE.Mesh(smileGeo, smileMat);
  smile.position.set(0, -0.045, 0.212);
  smile.rotation.z = Math.PI;
  face.add(smile);

  // Cute tiny nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), skinMat);
  nose.position.set(0, -0.012, 0.228);
  face.add(nose);

  return face;
}

export function createBoyCharacter(config) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c29f', roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1f181f', roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: config.boyShirtColor || '#6ea8e5', roughness: 0.58 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: config.boyPantsColor || '#1f2937', roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.55 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.62, 18), shirtMat);
  torso.position.y = 0.96;
  torso.castShadow = true;
  body.add(torso);

  // Rounded shoulders cap
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), shirtMat);
  shoulders.scale.set(1.12, 0.52, 0.85);
  shoulders.position.y = 1.24;
  body.add(shoulders);

  // Collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 8, 16), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.32;
  body.add(collar);

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 12), skinMat);
  neck.position.y = 1.36;
  body.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.59;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), skinMat);
  head.scale.set(0.96, 1.02, 0.95);
  head.castShadow = true;
  headGroup.add(head);

  // Hair cap & stylish swept fringe
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.252, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hairCap.position.set(0, 0.02, -0.02);
  hairCap.rotation.x = -0.2;
  headGroup.add(hairCap);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 16), hairMat);
  hairBack.position.set(0, -0.02, -0.08);
  hairBack.scale.set(0.95, 0.9, 0.78);
  headGroup.add(hairBack);

  const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), hairMat);
  quiff.position.set(-0.04, 0.18, 0.13);
  quiff.scale.set(1.25, 0.65, 0.9);
  quiff.rotation.z = -0.22;
  headGroup.add(quiff);

  // Ears
  [-0.225, 0.225].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
    ear.position.set(x, -0.01, 0);
    headGroup.add(ear);
  });

  headGroup.add(createStylizedFace(skinMat, '#eb909e'));
  body.add(headGroup);

  // Arms (pivoted at shoulders)
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.27, 1.2, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.38, 8, 12), shirtMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), skinMat);
    hand.position.y = -0.46;
    pivot.add(hand);

    // Optional marshmallow stick (visible during bonfire)
    const stick = new THREE.Group();
    stick.position.set(0, -0.46, 0.05);
    stick.rotation.x = Math.PI * 0.36;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.012, 0.72, 6),
      new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.9 })
    );
    rod.position.y = 0.34;
    stick.add(rod);
    const mallow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.085, 10),
      new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.8 })
    );
    mallow.position.y = 0.7;
    stick.add(mallow);
    stick.visible = false;
    pivot.add(stick);

    body.add(pivot);
    return { pivot, stick };
  }

  // Legs (pivoted at hips)
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.11, 0.65, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.42, 8, 12), pantsMat);
    leg.position.y = -0.28;
    leg.castShadow = true;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
    shoe.position.set(0, -0.58, 0.05);
    shoe.castShadow = true;
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  }

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);
  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  return {
    root,
    body,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shirtMat,
    pantsMat,
  };
}

export function createGirlCharacter(config) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f6cab0', roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1b141b', roughness: 0.65 });
  const dressMat = new THREE.MeshStandardMaterial({ color: config.girlDressColor || '#ff7fa5', roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: config.girlTrimColor || '#f5b942', roughness: 0.4, metalness: 0.25 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: config.girlPantsColor || '#1f2937', roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f4e8e1', roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', metalness: 0.7, roughness: 0.25 });

  // Kurti / dress upper bodice
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.165, 0.44, 18), dressMat);
  bodice.position.y = 1.02;
  bodice.castShadow = true;
  body.add(bodice);

  // Flared skirt / kurti bottom with golden border trim
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 22), dressMat);
  skirt.position.y = 0.64;
  skirt.castShadow = true;
  body.add(skirt);

  const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.022, 8, 28), trimMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = 0.37;
  body.add(hemTrim);

  // Shoulders
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), dressMat);
  shoulders.scale.set(1.12, 0.52, 0.85);
  shoulders.position.y = 1.22;
  body.add(shoulders);

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.13, 12), skinMat);
  neck.position.y = 1.32;
  body.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.53;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 24, 24), skinMat);
  head.scale.set(0.95, 1.0, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  // Long silky flowing hair (cap + back cascade + side locks)
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.238, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairTop.position.set(0, 0.025, -0.02);
  hairTop.rotation.x = -0.22;
  headGroup.add(hairTop);

  const hairCascade = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.52, 10, 16), hairMat);
  hairCascade.position.set(0, -0.28, -0.14);
  hairCascade.scale.set(1.18, 1.0, 0.58);
  hairCascade.castShadow = true;
  headGroup.add(hairCascade);

  [-0.175, 0.175].forEach((x) => {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 6, 10), hairMat);
    lock.position.set(x, -0.1, 0.06);
    headGroup.add(lock);

    // Cute golden jhumka earrings
    const earring = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), goldMat);
    earring.position.set(x * 1.18, -0.08, 0.02);
    headGroup.add(earring);
  });

  headGroup.add(createStylizedFace(skinMat, '#ff88a8'));
  // Cute tiny bindi
  const bindi = new THREE.Mesh(
    new THREE.CircleGeometry(0.012, 10),
    new THREE.MeshBasicMaterial({ color: '#e63946' })
  );
  bindi.position.set(0, 0.075, 0.212);
  headGroup.add(bindi);

  body.add(headGroup);

  // Arms
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.225, 1.18, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.34, 8, 12), dressMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 12), skinMat);
    hand.position.y = -0.42;
    pivot.add(hand);

    // Marshmallow stick
    const stick = new THREE.Group();
    stick.position.set(0, -0.42, 0.05);
    stick.rotation.x = Math.PI * 0.36;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.011, 0.68, 6),
      new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.9 })
    );
    rod.position.y = 0.32;
    stick.add(rod);
    const mallow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.8 })
    );
    mallow.position.y = 0.66;
    stick.add(mallow);
    stick.visible = false;
    pivot.add(stick);

    body.add(pivot);
    return { pivot, stick };
  }

  // Legs
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.09, 0.56, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.35, 8, 12), pantsMat);
    leg.position.y = -0.24;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.2), shoeMat);
    shoe.position.set(0, -0.49, 0.04);
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  }

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);
  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  return {
    root,
    body,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    dressMat,
    trimMat,
  };
}

// Cute ginger cat companion (exact vibe from the video!)
export function createGingerCat() {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: '#f28c38', roughness: 0.72 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff0d8', roughness: 0.78 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#221510' });
  const noseMat = new THREE.MeshBasicMaterial({ color: '#ff7fa5' });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.28, 10, 14), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.28;
  body.castShadow = true;
  root.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 12), creamMat);
  belly.position.set(0, 0.24, 0.08);
  belly.scale.set(0.85, 0.7, 1.15);
  root.add(belly);

  const head = new THREE.Group();
  head.position.set(0, 0.44, 0.24);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), furMat);
  skull.scale.set(1.06, 0.96, 0.95);
  skull.castShadow = true;
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), creamMat);
  muzzle.position.set(0, -0.04, 0.13);
  muzzle.scale.set(1.15, 0.72, 0.7);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), noseMat);
  nose.position.set(0, -0.02, 0.175);
  head.add(nose);

  [-0.06, 0.06].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), eyeMat);
    eye.position.set(x, 0.025, 0.14);
    head.add(eye);
  });

  // Pointy ears
  [-0.095, 0.095].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 8), furMat);
    ear.position.set(x, 0.15, 0);
    ear.rotation.z = x > 0 ? -0.32 : 0.32;
    head.add(ear);
  });
  root.add(head);

  // Legs
  const legs = [];
  const legPos = [
    [-0.085, 0.13, 0.14],
    [0.085, 0.13, 0.14],
    [-0.085, 0.13, -0.14],
    [0.085, 0.13, -0.14],
  ];
  legPos.forEach(([x, y, z]) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.15, 6, 8), furMat);
    leg.position.set(x, y, z);
    root.add(leg);
    legs.push(leg);
  });

  // Fluffy curving tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.32, -0.22);
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.34, 6, 10), furMat);
  tail.position.set(0, 0.16, -0.06);
  tail.rotation.x = -0.35;
  tailPivot.add(tail);
  root.add(tailPivot);

  return { root, head, legs, tailPivot };
}
