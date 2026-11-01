import * as THREE from 'three';

// ============================================================================
// 3D CATHOLIC PRIEST CELEBRANT & LAY LECTOR (GRAND BASILICA SANCTUARY)
// Sculpted Non-Blocky Vestments, Expressive 3D Faces & Full Mass Choreography
// ============================================================================

function addLiturgicalFaceDetails(headGroup, skinMat, hairMat, { isFemale = false, withGlasses = false } = {}) {
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.2 });
  const lipMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0xd67479 : 0xc07c70,
    roughness: 0.44
  });
  const goldGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf0c665,
    metalness: 0.85,
    roughness: 0.2
  });

  const eyeGroups = [];
  for (const side of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(side * 0.042, 0.165, 0.112);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 8), eyeWhiteMat);
    sclera.scale.set(1.15, 0.92, 0.55);
    eg.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), irisMat);
    iris.scale.set(1.0, 1.0, 0.55);
    iris.position.z = 0.005;
    eg.add(iris);

    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 6), eyeWhiteMat);
    sparkle.position.set(side * 0.003, 0.004, 0.011);
    eg.add(sparkle);

    headGroup.add(eg);
    eyeGroups.push(eg);

    const brow = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.030, 6), hairMat);
    brow.rotation.z = Math.PI / 2 - side * 0.07;
    brow.position.set(side * 0.043, 0.191, 0.113);
    headGroup.add(brow);

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
    ear.scale.set(0.55, 1.05, 0.72);
    ear.position.set(side * 0.118, 0.155, -0.005);
    headGroup.add(ear);

    if (withGlasses) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0028, 8, 16), goldGlassMat);
      rim.position.set(side * 0.043, 0.165, 0.123);
      headGroup.add(rim);
    }
  }

  if (withGlasses) {
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.024, 6), goldGlassMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.167, 0.124);
    headGroup.add(bridge);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), skinMat);
  nose.scale.set(0.82, 1.15, 1.15);
  nose.position.set(0, 0.146, 0.123);
  headGroup.add(nose);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.019, 0.0036, 6, 12, Math.PI * 0.76),
    lipMat
  );
  smile.rotation.z = Math.PI + Math.PI * 0.12;
  smile.position.set(0, 0.124, 0.114);
  headGroup.add(smile);

  return eyeGroups;
}

function createRoundedLiturgicalLeg(robeMat, shoeMat) {
  const root = new THREE.Group();
  const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), robeMat);
  root.add(hipJoint);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.34, 12), robeMat);
  thigh.position.y = -0.17;
  root.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -0.34;
  root.add(knee);

  const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), robeMat);
  knee.add(kneeJoint);

  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.039, 0.33, 12), robeMat);
  shin.position.y = -0.165;
  knee.add(shin);

  const shoeGroup = new THREE.Group();
  shoeGroup.position.set(0, -0.34, 0.03);
  const shoeBody = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 10), shoeMat);
  shoeBody.scale.set(0.90, 0.62, 1.65);
  shoeBody.position.y = 0.008;
  shoeGroup.add(shoeBody);
  knee.add(shoeGroup);

  return { root, knee };
}

export class PriestCharacter {
  constructor(cathedral, glowTex) {
    this.cathedral = cathedral;
    this.glowTex = glowTex;
    this.name = 'Cha Chủ Tế';

    this.group = new THREE.Group();
    this.group.scale.setScalar(1.13);
    this.group.visible = false;

    this.hips = new THREE.Group();
    this.group.add(this.hips);

    this.standingHipY = 0.76;
    this.hips.position.y = this.standingHipY;

    this.currentStation = 'hidden';
    this.gesture = 'folded_hands';
    this.isWalking = false;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 2.35;
    this.targetRotationY = 0;
    this.eyeMeshes = [];

    this.buildPriestVestmentsMesh();
  }

  buildPriestVestmentsMesh() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c9a7, roughness: 0.52 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b332f, roughness: 0.46 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e1510, roughness: 0.40 });

    const albMat = new THREE.MeshStandardMaterial({
      color: 0xfbf8f0,
      emissive: 0x292015,
      emissiveIntensity: 0.18,
      roughness: 0.46
    });

    const chasubleMat = new THREE.MeshStandardMaterial({
      color: 0xf4dc9c,
      emissive: 0x5c3c10,
      emissiveIntensity: 0.32,
      roughness: 0.35,
      metalness: 0.18,
      side: THREE.DoubleSide
    });

    const crimsonOrphreyMat = new THREE.MeshStandardMaterial({
      color: 0x9b1824,
      emissive: 0x3b070c,
      emissiveIntensity: 0.25,
      roughness: 0.44,
      side: THREE.DoubleSide
    });

    const goldEmblemMat = new THREE.MeshStandardMaterial({
      color: 0xffe699,
      emissive: 0xffb83d,
      emissiveIntensity: 0.92,
      roughness: 0.2,
      metalness: 0.85
    });

    // Smooth Flared White Alb Skirt
    const albSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.255, 0.68, 18), albMat);
    albSkirt.position.y = -0.34;
    albSkirt.castShadow = true;
    this.hips.add(albSkirt);

    const albHem = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.258, 0.042, 18), goldEmblemMat);
    albHem.position.y = -0.66;
    this.hips.add(albHem);

    this.torso = new THREE.Group();
    this.torso.position.y = 0.05;
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.15, 0.44, 16), albMat);
    chest.position.y = 0.22;
    chest.scale.set(1.12, 1, 0.8);
    chest.castShadow = true;
    this.torso.add(chest);

    // Roman Clerical Collar
    const blackCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.075, 0.055, 14),
      new THREE.MeshStandardMaterial({ color: 0x181515, roughness: 0.5 })
    );
    blackCollar.position.y = 0.445;
    this.torso.add(blackCollar);

    const romanTab = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.02), albMat);
    romanTab.position.set(0, 0.445, 0.068);
    this.torso.add(romanTab);

    // Sculpted Curved Liturgical Chasuble Mantle & Front/Back Curved Shells (non-blocky!)
    const shoulderMantle = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), chasubleMat);
    shoulderMantle.position.y = 0.37;
    shoulderMantle.scale.set(1.26, 0.48, 0.86);
    this.torso.add(shoulderMantle);

    // Front Curved Chasuble Shell + Crimson Orphrey & Golden Cross
    this.frontChasuble = new THREE.Group();
    this.frontChasuble.position.set(0, 0.05, 0.01);
    this.torso.add(this.frontChasuble);

    const frontShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.215, 0.62, 16, 2, true, -0.72, 1.44),
      chasubleMat
    );
    frontShell.scale.set(1.06, 1, 0.68);
    this.frontChasuble.add(frontShell);

    const frontPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.218, 0.61, 10, 1, true, -0.20, 0.40),
      crimsonOrphreyMat
    );
    frontPillar.scale.set(1.06, 1, 0.69);
    this.frontChasuble.add(frontPillar);

    const fCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.018), goldEmblemMat);
    fCrossV.position.set(0, 0.07, 0.142);
    this.frontChasuble.add(fCrossV);

    const fCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.018), goldEmblemMat);
    fCrossH.position.set(0, 0.12, 0.142);
    this.frontChasuble.add(fCrossH);

    // Back Curved Chasuble Shell + Crimson Orphrey & Golden Cross
    this.backChasuble = new THREE.Group();
    this.backChasuble.position.set(0, 0.05, -0.01);
    this.torso.add(this.backChasuble);

    const backShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.225, 0.64, 16, 2, true, Math.PI - 0.74, 1.48),
      chasubleMat
    );
    backShell.scale.set(1.06, 1, 0.68);
    this.backChasuble.add(backShell);

    const backPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.193, 0.228, 0.63, 10, 1, true, Math.PI - 0.21, 0.42),
      crimsonOrphreyMat
    );
    backPillar.scale.set(1.06, 1, 0.69);
    this.backChasuble.add(backPillar);

    const bCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.30, 0.018), goldEmblemMat);
    bCrossV.position.set(0, 0.07, -0.146);
    this.backChasuble.add(bCrossV);

    const bCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.036, 0.018), goldEmblemMat);
    bCrossH.position.set(0, 0.13, -0.146);
    this.backChasuble.add(bCrossH);

    for (const sx of [-0.095, 0.095]) {
      const stole = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.68, 0.016), goldEmblemMat);
      stole.position.set(sx, -0.06, 0.126);
      this.torso.add(stole);
    }

    // Head, Dignified Swept Hair & Expressive Pastoral Face
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.48;
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.058, 0.085, 14), skinMat);
    neck.position.y = 0.03;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 18), skinMat);
    head.position.y = 0.155;
    head.scale.set(0.95, 1.05, 0.96);
    head.castShadow = true;
    this.headGroup.add(head);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.134, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCap.position.set(0, 0.168, -0.012);
    hairCap.rotation.x = -0.24;
    this.headGroup.add(hairCap);

    const hairWave = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), hairMat);
    hairWave.scale.set(1.32, 0.50, 0.85);
    hairWave.position.set(0.018, 0.258, 0.044);
    this.headGroup.add(hairWave);

    this.eyeMeshes = addLiturgicalFaceDetails(this.headGroup, skinMat, hairMat, {
      isFemale: false,
      withGlasses: true
    });

    this.leftArm = this.createPriestArm(albMat, goldEmblemMat, skinMat);
    this.leftArm.root.position.set(0.215, 0.39, 0);
    this.torso.add(this.leftArm.root);

    this.rightArm = this.createPriestArm(albMat, goldEmblemMat, skinMat);
    this.rightArm.root.position.set(-0.215, 0.39, 0);
    this.torso.add(this.rightArm.root);

    this.leftLeg = createRoundedLiturgicalLeg(albMat, shoeMat);
    this.leftLeg.root.position.set(0.075, -0.03, 0);
    this.hips.add(this.leftLeg.root);

    this.rightLeg = createRoundedLiturgicalLeg(albMat, shoeMat);
    this.rightLeg.root.position.set(-0.075, -0.03, 0);
    this.hips.add(this.rightLeg.root);

    // Held Golden Ciborium & Glowing White Host
    this.heldCommunionGroup = new THREE.Group();
    this.heldCommunionGroup.position.set(0, 0.32, 0.28);
    this.heldCommunionGroup.visible = false;

    const ciborium = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 0.11, 14), goldEmblemMat);
    this.heldCommunionGroup.add(ciborium);

    const heldHost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.018, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe9a6, emissiveIntensity: 1.7 })
    );
    heldHost.rotation.x = Math.PI / 2;
    heldHost.position.y = 0.16;
    this.heldCommunionGroup.add(heldHost);

    if (this.glowTex) {
      const hostGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0xffe494,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.9,
          depthWrite: false
        })
      );
      hostGlow.scale.set(0.75, 0.75, 1);
      hostGlow.position.y = 0.16;
      this.heldCommunionGroup.add(hostGlow);
    }
    this.torso.add(this.heldCommunionGroup);

    if (this.glowTex) {
      this.groundHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.65, 1.65),
        new THREE.MeshBasicMaterial({
          map: this.glowTex,
          color: 0xffe194,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.groundHalo.rotation.x = -Math.PI / 2;
      this.groundHalo.position.y = 0.03;
      this.group.add(this.groundHalo);
    }
  }

  createPriestArm(albMat, goldMat, skinMat) {
    const root = new THREE.Group();
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.053, 12, 10), albMat);
    root.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.24, 14), albMat);
    upper.position.y = -0.11;
    root.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.22;
    root.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.053, 12, 10), albMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 0.22, 14), albMat);
    forearm.position.y = -0.10;
    elbow.add(forearm);

    const cuffTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.067, 0.028, 14), goldMat);
    cuffTrim.position.y = -0.20;
    elbow.add(cuffTrim);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.23;
    elbow.add(hand);

    return { root, elbow };
  }

  // ==========================================================================
  // LITURGICAL STATION NAVIGATION & CHOREOGRAPHY (GRAND BASILICA SANCTUARY)
  // ==========================================================================
  getStationCoords(station) {
    const topY = this.cathedral.sanctuaryTopY || 1.05;
    switch (station) {
      case 'altar_facing_altar':
        return { x: 0.0, y: topY, z: -11.15, rotY: Math.PI };
      case 'altar_facing_people':
        return { x: 0.0, y: topY, z: -11.02, rotY: 0 };
      case 'ambo':
        // Right behind the Golden Marble Ambo (-4.65, topY, -9.75), completely clear of Baldachin columns
        return { x: -4.71, y: topY, z: -10.23, rotY: 0.12 };
      case 'chair':
        // Right in front of Presidential Throne (+4.65, topY, -10.15), completely clear of Baldachin columns
        return { x: 4.59, y: topY, z: -9.79, rotY: -0.18 };
      case 'communion_front':
        return { x: 0.0, y: topY, z: -9.85, rotY: 0 };
      default:
        return { x: 0.0, y: topY, z: -11.02, rotY: 0 };
    }
  }

  syncMassState(massState = {}, { instant = false } = {}) {
    if (!massState || !massState.active) {
      if (this.group.visible && this.currentStation !== 'procession_out') {
        this.group.visible = false;
      }
      this.currentStation = 'hidden';
      this.heldCommunionGroup.visible = false;
      return;
    }

    if (massState.priestName) {
      this.name = massState.priestName;
    }

    const nextStation = massState.priestStation || 'altar_facing_people';
    const nextGesture = massState.priestGesture || 'folded_hands';
    this.gesture = nextGesture;
    this.heldCommunionGroup.visible = nextGesture === 'holding_host';

    if (instant) {
      this.waypoints = [];
      this.isWalking = false;
      if (nextStation === 'hidden') {
        this.group.visible = false;
        this.currentStation = 'hidden';
        return;
      }
      this.group.visible = true;
      const destStation =
        nextStation === 'procession_in' || nextStation === 'procession_out'
          ? 'altar_facing_people'
          : nextStation;
      const dest = this.getStationCoords(destStation);
      this.group.position.set(dest.x, dest.y, dest.z);
      this.group.rotation.y = dest.rotY;
      this.targetRotationY = dest.rotY;
      this.currentStation = nextStation;
      return;
    }

    if (nextStation === this.currentStation) return;

    if (nextStation === 'hidden') {
      if (!(this.currentStation === 'procession_out' && this.isWalking)) {
        this.group.visible = false;
        this.waypoints = [];
        this.isWalking = false;
      }
      this.currentStation = 'hidden';
      return;
    }

    const topY = this.cathedral.sanctuaryTopY || 1.05;

    if (nextStation === 'procession_in') {
      this.group.visible = true;
      this.group.position.set(0, 0, 26.8);
      this.group.rotation.y = Math.PI;
      this.targetRotationY = Math.PI;
      this.walkSpeed = 2.45;
      this.waypoints = [
        new THREE.Vector3(0, 0, -7.20),
        new THREE.Vector3(-1.05, 0.63, -8.55), // Glide smoothly around center VIP Kneeler #0
        new THREE.Vector3(-1.05, topY, -10.45),
        new THREE.Vector3(0, topY, -11.10)
      ];
      this.isWalking = true;
      this.onArriveCallback = () => {
        this.isWalking = false;
        this.targetRotationY = Math.PI;
        const prevGesture = this.gesture;
        this.gesture = 'bow_altar';
        setTimeout(() => {
          if (this.currentStation === 'procession_in') {
            this.targetRotationY = 0;
            this.gesture = prevGesture === 'bow_altar' ? 'folded_hands' : prevGesture;
          }
        }, 2400);
      };
      this.currentStation = nextStation;
      return;
    }

    if (nextStation === 'procession_out') {
      this.group.visible = true;
      this.currentStation = nextStation;
      this.isWalking = false;
      this.waypoints = [];
      this.targetRotationY = Math.PI;
      this.gesture = 'bow_altar';

      setTimeout(() => {
        if (this.currentStation !== 'procession_out') return;
        this.gesture = 'folded_hands';
        this.walkSpeed = 2.45;
        this.waypoints = [
          new THREE.Vector3(0, topY, -11.08),
          new THREE.Vector3(-1.05, topY, -10.45),
          new THREE.Vector3(-1.05, 0.63, -8.55),
          new THREE.Vector3(0, 0, -7.20),
          new THREE.Vector3(0, 0, 27.6)
        ];
        this.isWalking = true;
        this.onArriveCallback = () => {
          this.isWalking = false;
          this.group.visible = false;
        };
      }, 2100);
      return;
    }

    this.group.visible = true;
    const dest = this.getStationCoords(nextStation);
    this.walkSpeed = 2.15;
    const curX = this.group.position.x;
    const curZ = this.group.position.z;
    const route = [];
    // Route smoothly in front of Baldachin front columns (±3.05, -11.05) when crossing between Altar & Ambo/Chair
    if ((curX > -2.55 && dest.x < -3.55) || (curX < -3.55 && dest.x > -2.55)) {
      if (curZ < -10.15 || dest.z < -10.15) {
        route.push(new THREE.Vector3(-2.85, topY, -9.90));
      }
    }
    if ((curX < 2.55 && dest.x > 3.55) || (curX > 3.55 && dest.x < 2.55)) {
      if (curZ < -10.15 || dest.z < -10.15) {
        route.push(new THREE.Vector3(2.85, topY, -9.90));
      }
    }
    route.push(new THREE.Vector3(dest.x, dest.y, dest.z));
    this.waypoints = route;
    this.isWalking = true;
    this.onArriveCallback = () => {
      this.isWalking = false;
      this.targetRotationY = dest.rotY;
    };
    this.currentStation = nextStation;
  }

  update(elapsedSec, dt) {
    if (!this.group.visible) return;

    if (this.eyeMeshes.length === 2) {
      const blink = (elapsedSec + 1.1) % 4.8;
      const sy = blink < 0.13 ? Math.max(0.12, Math.abs(blink - 0.065) * 14) : 1.0;
      this.eyeMeshes[0].scale.y = sy;
      this.eyeMeshes[1].scale.y = sy;
    }

    if (this.isWalking && this.waypoints.length > 0) {
      const target = this.waypoints[0];
      const pos = this.group.position;
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist < 0.08) {
        pos.copy(target);
        this.waypoints.shift();
        if (this.waypoints.length === 0) {
          this.isWalking = false;
          if (this.onArriveCallback) {
            const cb = this.onArriveCallback;
            this.onArriveCallback = null;
            cb();
          }
        }
      } else {
        const step = Math.min(dist, this.walkSpeed * dt);
        pos.x += (dx / dist) * step;
        pos.y += (dy / dist) * step;
        pos.z += (dz / dist) * step;
        if (Math.hypot(dx, dz) > 0.02) {
          this.targetRotationY = Math.atan2(dx, dz);
        }
      }
    }

    let angleDiff = this.targetRotationY - this.group.rotation.y;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    this.group.rotation.y += angleDiff * Math.min(1, dt * 8.5);

    this.applyLiturgicalPose(elapsedSec, dt);
  }

  applyLiturgicalPose(t, dt) {
    const lerp = Math.min(1, dt * 8.5);
    let hipY = this.standingHipY;
    let torsoX = 0.02;
    let headX = 0.03;
    let lThighX = 0, rThighX = 0;
    let lKneeX = 0, rKneeX = 0;
    let lArmX = -0.68, rArmX = -0.68;
    let lArmZ = -0.26, rArmZ = 0.26;
    let lElbowX = -1.08, rElbowX = -1.08;

    if (this.isWalking) {
      const cycle = t * 7.4;
      const swing = Math.sin(cycle);
      hipY = this.standingHipY + Math.abs(Math.cos(cycle)) * 0.02;
      torsoX = 0.03;
      lThighX = -swing * 0.36;
      rThighX = swing * 0.36;
      lKneeX = Math.max(0, swing * 0.34);
      rKneeX = Math.max(0, -swing * 0.34);
      lArmX = -0.68;
      rArmX = -0.68;
      lArmZ = -0.26;
      rArmZ = 0.26;
      lElbowX = -1.08;
      rElbowX = -1.08;
    } else {
      const breath = Math.sin(t * 1.5) * 0.02;
      switch (this.gesture) {
        case 'bow_altar':
          torsoX = 0.46;
          headX = 0.24;
          break;

        case 'orans':
          torsoX = 0.02 + breath;
          headX = -0.04 + Math.sin(t * 1.2) * 0.03;
          lArmX = -0.88 + Math.sin(t * 1.4) * 0.04;
          rArmX = -0.88 + Math.sin(t * 1.4) * 0.04;
          lArmZ = 0.68;
          rArmZ = -0.68;
          lElbowX = -0.52;
          rElbowX = -0.52;
          break;

        case 'proclaim_book':
          torsoX = 0.08 + breath;
          headX = 0.14 + Math.sin(t * 2.6) * 0.05;
          lArmX = -0.72;
          lArmZ = 0.12;
          lElbowX = -0.65;
          rArmX = -0.95 + Math.sin(t * 2.2) * 0.14;
          rArmZ = -0.25;
          rElbowX = -0.55;
          break;

        case 'homily':
          torsoX = 0.03 + breath;
          headX = 0.03 + Math.sin(t * 2.4) * 0.05;
          lArmX = -0.78 + Math.sin(t * 1.9) * 0.14;
          rArmX = -0.78 + Math.cos(t * 1.9) * 0.14;
          lArmZ = 0.34;
          rArmZ = -0.34;
          lElbowX = -0.68;
          rElbowX = -0.68;
          break;

        case 'offertory_lift':
          torsoX = 0.05;
          headX = -0.08;
          lArmX = -1.25;
          rArmX = -1.25;
          lArmZ = -0.16;
          rArmZ = 0.16;
          lElbowX = -0.48;
          rElbowX = -0.48;
          break;

        case 'elevate_high':
          torsoX = -0.05;
          headX = -0.28;
          lArmX = -2.22;
          rArmX = -2.22;
          lArmZ = -0.12;
          rArmZ = 0.12;
          lElbowX = -0.28;
          rElbowX = -0.28;
          break;

        case 'holding_host':
          torsoX = 0.03;
          headX = 0.02;
          lArmX = -0.78;
          lArmZ = -0.22;
          lElbowX = -0.92;
          rArmX = -1.12;
          rArmZ = 0.16;
          rElbowX = -0.74;
          break;

        case 'blessing':
          torsoX = 0.02;
          headX = 0.02;
          lArmX = -0.66;
          lArmZ = -0.28;
          lElbowX = -1.12;
          rArmX = -1.48 + Math.sin(t * 2.1) * 0.20;
          rArmZ = -0.18 + Math.cos(t * 1.05) * 0.22;
          rElbowX = -0.42;
          break;

        case 'seated_listen':
          hipY = this.standingHipY - 0.23;
          torsoX = 0.03 + breath * 0.5;
          headX = 0.06 + Math.sin(t * 1.2) * 0.025;
          lThighX = -1.32;
          rThighX = -1.32;
          lKneeX = 1.32;
          rKneeX = 1.32;
          lArmX = -0.52;
          rArmX = -0.52;
          lArmZ = -0.16;
          rArmZ = 0.16;
          lElbowX = -0.82;
          rElbowX = -0.82;
          break;

        case 'folded_hands':
        default:
          torsoX = 0.04 + breath;
          headX = 0.06 + Math.sin(t * 1.3) * 0.03;
          lArmX = -0.70;
          rArmX = -0.70;
          lArmZ = -0.26;
          rArmZ = 0.26;
          lElbowX = -1.10;
          rElbowX = -1.10;
          break;
      }
    }

    this.hips.position.y += (hipY - this.hips.position.y) * lerp;
    this.torso.rotation.x += (torsoX - this.torso.rotation.x) * lerp;
    this.headGroup.rotation.x += (headX - this.headGroup.rotation.x) * lerp;

    this.leftLeg.root.rotation.x += (lThighX - this.leftLeg.root.rotation.x) * lerp;
    this.rightLeg.root.rotation.x += (rThighX - this.rightLeg.root.rotation.x) * lerp;
    this.leftLeg.knee.rotation.x += (lKneeX - this.leftLeg.knee.rotation.x) * lerp;
    this.rightLeg.knee.rotation.x += (rKneeX - this.rightLeg.knee.rotation.x) * lerp;

    this.leftArm.root.rotation.x += (lArmX - this.leftArm.root.rotation.x) * lerp;
    this.rightArm.root.rotation.x += (rArmX - this.rightArm.root.rotation.x) * lerp;
    this.leftArm.root.rotation.z += (lArmZ - this.leftArm.root.rotation.z) * lerp;
    this.rightArm.root.rotation.z += (rArmZ - this.rightArm.root.rotation.z) * lerp;
    this.leftArm.elbow.rotation.x += (lElbowX - this.leftArm.elbow.rotation.x) * lerp;
    this.rightArm.elbow.rotation.x += (rElbowX - this.rightArm.elbow.rotation.x) * lerp;
  }

  getNameplateWorldPosition(outVec) {
    outVec.copy(this.group.position);
    outVec.y += 0.06;
    return outVec;
  }
}

// ============================================================================
// 3D LAY LITURGICAL SERVER & LECTOR (Người Phục Vụ Phụng Vụ & Đọc Sách Thánh)
// ============================================================================
export class LectorCharacter {
  constructor(cathedral, glowTex) {
    this.cathedral = cathedral;
    this.glowTex = glowTex;
    this.roleLabel = '📖 Người Phục Vụ';

    this.group = new THREE.Group();
    this.group.scale.setScalar(1.04);
    this.group.visible = false;

    this.hips = new THREE.Group();
    this.group.add(this.hips);

    this.standingHipY = 0.74;
    this.hips.position.y = this.standingHipY;

    this.currentStation = 'hidden';
    this.gesture = 'folded_hands';
    this.isWalking = false;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 2.25;
    this.targetRotationY = 0;
    this.eyeMeshes = [];

    this.buildLectorServerMesh();
  }

  buildLectorServerMesh() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4ceb0, roughness: 0.50 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.45 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.40 });

    const cassockMat = new THREE.MeshStandardMaterial({
      color: 0x7c1520,
      emissive: 0x260509,
      emissiveIntensity: 0.22,
      roughness: 0.48
    });

    const surpliceMat = new THREE.MeshStandardMaterial({
      color: 0xfdfcf8,
      emissive: 0x222633,
      emissiveIntensity: 0.16,
      roughness: 0.42
    });

    const marianBlueMat = new THREE.MeshStandardMaterial({
      color: 0x24569c,
      emissive: 0x0b1f40,
      emissiveIntensity: 0.28,
      roughness: 0.36
    });

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xffdf8c,
      emissive: 0xd99b2e,
      emissiveIntensity: 0.55,
      roughness: 0.26,
      metalness: 0.75
    });

    const cassockSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.238, 0.66, 18), cassockMat);
    cassockSkirt.position.y = -0.33;
    cassockSkirt.castShadow = true;
    this.hips.add(cassockSkirt);

    const cottaSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.214, 0.34, 18), surpliceMat);
    cottaSkirt.position.y = -0.15;
    cottaSkirt.castShadow = true;
    this.hips.add(cottaSkirt);

    const laceHem = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.217, 0.028, 18), goldTrimMat);
    laceHem.position.y = -0.31;
    this.hips.add(laceHem);

    this.torso = new THREE.Group();
    this.torso.position.y = 0.05;
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.145, 0.42, 16), surpliceMat);
    chest.position.y = 0.21;
    chest.scale.set(1.06, 1, 0.78);
    chest.castShadow = true;
    this.torso.add(chest);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.048, 14), cassockMat);
    collar.position.y = 0.43;
    this.torso.add(collar);

    const sashL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.018), marianBlueMat);
    sashL.position.set(-0.045, 0.30, 0.114);
    sashL.rotation.z = 0.22;
    this.torso.add(sashL);

    const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.018), marianBlueMat);
    sashR.position.set(0.045, 0.30, 0.114);
    sashR.rotation.z = -0.22;
    this.torso.add(sashR);

    const medalCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.022), goldTrimMat);
    medalCrossV.position.set(0, 0.17, 0.118);
    this.torso.add(medalCrossV);
    const medalCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.02, 0.022), goldTrimMat);
    medalCrossH.position.set(0, 0.185, 0.118);
    this.torso.add(medalCrossH);

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.46;
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 14), skinMat);
    neck.position.y = 0.03;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.124, 20, 18), skinMat);
    head.position.y = 0.152;
    head.scale.set(0.94, 1.04, 0.95);
    head.castShadow = true;
    this.headGroup.add(head);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.130, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
      hairMat
    );
    hairCap.position.set(0, 0.162, -0.012);
    hairCap.rotation.x = -0.22;
    this.headGroup.add(hairCap);

    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), hairMat);
    hairBun.position.set(0, 0.132, -0.132);
    this.headGroup.add(hairBun);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), goldTrimMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.136, -0.144);
    this.headGroup.add(pin);

    this.eyeMeshes = addLiturgicalFaceDetails(this.headGroup, skinMat, hairMat, {
      isFemale: true,
      withGlasses: false
    });

    this.leftArm = this.createServerArm(surpliceMat, marianBlueMat, skinMat);
    this.leftArm.root.position.set(0.195, 0.37, 0);
    this.torso.add(this.leftArm.root);

    this.rightArm = this.createServerArm(surpliceMat, marianBlueMat, skinMat);
    this.rightArm.root.position.set(-0.195, 0.37, 0);
    this.torso.add(this.rightArm.root);

    this.leftLeg = createRoundedLiturgicalLeg(cassockMat, shoeMat);
    this.leftLeg.root.position.set(0.07, -0.03, 0);
    this.hips.add(this.leftLeg.root);

    this.rightLeg = createRoundedLiturgicalLeg(cassockMat, shoeMat);
    this.rightLeg.root.position.set(-0.07, -0.03, 0);
    this.hips.add(this.rightLeg.root);

    if (this.glowTex) {
      this.groundHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.26, 1.26),
        new THREE.MeshBasicMaterial({
          map: this.glowTex,
          color: 0x9ec8ff,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.groundHalo.rotation.x = -Math.PI / 2;
      this.groundHalo.position.y = 0.025;
      this.group.add(this.groundHalo);
    }
  }

  createServerArm(surpliceMat, trimMat, skinMat) {
    const root = new THREE.Group();
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.049, 12, 10), surpliceMat);
    root.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.23, 14), surpliceMat);
    upper.position.y = -0.105;
    root.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.21;
    root.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.049, 12, 10), surpliceMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.21, 14), surpliceMat);
    forearm.position.y = -0.095;
    elbow.add(forearm);

    const cuffTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.061, 0.024, 14), trimMat);
    cuffTrim.position.y = -0.19;
    elbow.add(cuffTrim);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 10), skinMat);
    hand.scale.set(0.84, 1.15, 0.72);
    hand.position.y = -0.22;
    elbow.add(hand);

    return { root, elbow };
  }

  getStationCoords(station) {
    const topY = this.cathedral.sanctuaryTopY || 1.05;
    switch (station) {
      case 'ambo':
        return { x: -4.71, y: topY, z: -10.23, rotY: 0.12 };
      case 'altar_server':
        return { x: -2.18, y: topY, z: -11.08, rotY: 0.32 };
      case 'sanctuary_side':
      default:
        return { x: -5.42, y: topY, z: -11.25, rotY: 0.24 };
    }
  }

  syncMassState(massState = {}, { instant = false } = {}) {
    if (!massState || !massState.active) {
      if (this.group.visible && this.currentStation !== 'procession_out') {
        this.group.visible = false;
      }
      this.currentStation = 'hidden';
      return;
    }

    this.roleLabel = massState.lectorRoleLabel || '📖 Người Phục Vụ';
    const nextStation = massState.lectorStation || 'sanctuary_side';
    this.gesture = massState.lectorGesture || 'folded_hands';

    if (instant) {
      this.waypoints = [];
      this.isWalking = false;
      if (nextStation === 'hidden') {
        this.group.visible = false;
        this.currentStation = 'hidden';
        return;
      }
      this.group.visible = true;
      const destKey =
        nextStation === 'procession_in' || nextStation === 'procession_out'
          ? 'sanctuary_side'
          : nextStation;
      const dest = this.getStationCoords(destKey);
      this.group.position.set(dest.x, dest.y, dest.z);
      this.group.rotation.y = dest.rotY;
      this.targetRotationY = dest.rotY;
      this.currentStation = nextStation;
      return;
    }

    if (nextStation === this.currentStation) return;

    if (nextStation === 'hidden') {
      if (!(this.currentStation === 'procession_out' && this.isWalking)) {
        this.group.visible = false;
        this.waypoints = [];
        this.isWalking = false;
      }
      this.currentStation = 'hidden';
      return;
    }

    const topY = this.cathedral.sanctuaryTopY || 1.05;

    if (nextStation === 'procession_in') {
      this.group.visible = true;
      this.group.position.set(0, 0, 24.6);
      this.group.rotation.y = Math.PI;
      this.targetRotationY = Math.PI;
      this.walkSpeed = 2.48;
      this.waypoints = [
        new THREE.Vector3(0, 0, -7.20),
        new THREE.Vector3(-1.35, 0.63, -8.55),
        new THREE.Vector3(-2.85, topY, -9.90),
        new THREE.Vector3(-5.42, topY, -11.25)
      ];
      this.isWalking = true;
      this.onArriveCallback = () => {
        this.isWalking = false;
        this.targetRotationY = 0.24;
      };
      this.currentStation = nextStation;
      return;
    }

    if (nextStation === 'procession_out') {
      this.group.visible = true;
      this.currentStation = nextStation;
      this.isWalking = false;
      this.waypoints = [];
      this.targetRotationY = Math.PI;
      this.gesture = 'bow_altar';

      setTimeout(() => {
        if (this.currentStation !== 'procession_out') return;
        this.gesture = 'folded_hands';
        this.walkSpeed = 2.48;
        this.waypoints = [
          new THREE.Vector3(-2.85, topY, -9.90),
          new THREE.Vector3(-1.15, 0.63, -8.55),
          new THREE.Vector3(0, 0, -7.20),
          new THREE.Vector3(0, 0, 25.8)
        ];
        this.isWalking = true;
        this.onArriveCallback = () => {
          this.isWalking = false;
          this.group.visible = false;
        };
      }, 1700);
      return;
    }

    this.group.visible = true;
    const dest = this.getStationCoords(nextStation);
    this.walkSpeed = 2.15;
    const curX = this.group.position.x;
    const curZ = this.group.position.z;
    const route = [];
    // Route smoothly in front of Baldachin front columns (±3.05, -11.05) when crossing between Altar & Ambo/Chair
    if ((curX > -2.55 && dest.x < -3.55) || (curX < -3.55 && dest.x > -2.55)) {
      if (curZ < -10.15 || dest.z < -10.15) {
        route.push(new THREE.Vector3(-2.85, topY, -9.90));
      }
    }
    if ((curX < 2.55 && dest.x > 3.55) || (curX > 3.55 && dest.x < 2.55)) {
      if (curZ < -10.15 || dest.z < -10.15) {
        route.push(new THREE.Vector3(2.85, topY, -9.90));
      }
    }
    route.push(new THREE.Vector3(dest.x, dest.y, dest.z));
    this.waypoints = route;
    this.isWalking = true;
    this.onArriveCallback = () => {
      this.isWalking = false;
      this.targetRotationY = dest.rotY;
    };
    this.currentStation = nextStation;
  }

  update(elapsedSec, dt) {
    if (!this.group.visible) return;

    if (this.eyeMeshes.length === 2) {
      const blink = (elapsedSec + 2.4) % 4.5;
      const sy = blink < 0.13 ? Math.max(0.12, Math.abs(blink - 0.065) * 14) : 1.0;
      this.eyeMeshes[0].scale.y = sy;
      this.eyeMeshes[1].scale.y = sy;
    }

    if (this.isWalking && this.waypoints.length > 0) {
      const target = this.waypoints[0];
      const pos = this.group.position;
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist < 0.08) {
        pos.copy(target);
        this.waypoints.shift();
        if (this.waypoints.length === 0) {
          this.isWalking = false;
          if (this.onArriveCallback) {
            const cb = this.onArriveCallback;
            this.onArriveCallback = null;
            cb();
          }
        }
      } else {
        const step = Math.min(dist, this.walkSpeed * dt);
        pos.x += (dx / dist) * step;
        pos.y += (dy / dist) * step;
        pos.z += (dz / dist) * step;
        if (Math.hypot(dx, dz) > 0.02) {
          this.targetRotationY = Math.atan2(dx, dz);
        }
      }
    }

    let angleDiff = this.targetRotationY - this.group.rotation.y;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    this.group.rotation.y += angleDiff * Math.min(1, dt * 8.5);

    this.applyPose(elapsedSec, dt);
  }

  applyPose(t, dt) {
    const lerp = Math.min(1, dt * 8.5);
    let hipY = this.standingHipY;
    let torsoX = 0.02;
    let headX = 0.04;
    let lThighX = 0;
    let rThighX = 0;
    let lKneeX = 0;
    let rKneeX = 0;
    let lArmX = -0.68;
    let rArmX = -0.68;
    let lArmZ = -0.25;
    let rArmZ = 0.25;
    let lElbowX = -1.08;
    let rElbowX = -1.08;

    if (this.isWalking) {
      const cycle = t * 7.6;
      const swing = Math.sin(cycle);
      hipY = this.standingHipY + Math.abs(Math.cos(cycle)) * 0.018;
      lThighX = -swing * 0.34;
      rThighX = swing * 0.34;
      lKneeX = Math.max(0, swing * 0.32);
      rKneeX = Math.max(0, -swing * 0.32);
    } else {
      const breath = Math.sin(t * 1.6) * 0.02;
      switch (this.gesture) {
        case 'bow_altar':
          torsoX = 0.44;
          headX = 0.22;
          break;

        case 'proclaim_book':
          torsoX = 0.08 + breath;
          headX = 0.13 + Math.sin(t * 2.5) * 0.045;
          lArmX = -0.74;
          lArmZ = 0.10;
          lElbowX = -0.62;
          rArmX = -0.86 + Math.sin(t * 2.1) * 0.10;
          rArmZ = -0.18;
          rElbowX = -0.58;
          break;

        case 'cantor_sing':
          torsoX = 0.03 + breath;
          headX = -0.03 + Math.sin(t * 2.2) * 0.045;
          lArmX = -0.74;
          lArmZ = 0.14;
          lElbowX = -0.66;
          rArmX = -1.02 + Math.sin(t * 2.0) * 0.12;
          rArmZ = -0.24;
          rElbowX = -0.52;
          break;

        case 'kneel_adore':
          hipY = this.standingHipY - 0.31;
          torsoX = 0.08 + breath * 0.5;
          headX = -0.12;
          lThighX = -0.22;
          rThighX = -0.22;
          lKneeX = 1.56;
          rKneeX = 1.56;
          break;

        case 'folded_hands':
        default:
          torsoX = 0.03 + breath;
          headX = 0.04 + Math.sin(t * 1.2) * 0.025;
          break;
      }
    }

    this.hips.position.y += (hipY - this.hips.position.y) * lerp;
    this.torso.rotation.x += (torsoX - this.torso.rotation.x) * lerp;
    this.headGroup.rotation.x += (headX - this.headGroup.rotation.x) * lerp;

    this.leftLeg.root.rotation.x += (lThighX - this.leftLeg.root.rotation.x) * lerp;
    this.rightLeg.root.rotation.x += (rThighX - this.rightLeg.root.rotation.x) * lerp;
    this.leftLeg.knee.rotation.x += (lKneeX - this.leftLeg.knee.rotation.x) * lerp;
    this.rightLeg.knee.rotation.x += (rKneeX - this.rightLeg.knee.rotation.x) * lerp;

    this.leftArm.root.rotation.x += (lArmX - this.leftArm.root.rotation.x) * lerp;
    this.rightArm.root.rotation.x += (rArmX - this.rightArm.root.rotation.x) * lerp;
    this.leftArm.root.rotation.z += (lArmZ - this.leftArm.root.rotation.z) * lerp;
    this.rightArm.root.rotation.z += (rArmZ - this.rightArm.root.rotation.z) * lerp;
    this.leftArm.elbow.rotation.x += (lElbowX - this.leftArm.elbow.rotation.x) * lerp;
    this.rightArm.elbow.rotation.x += (rElbowX - this.rightArm.elbow.rotation.x) * lerp;
  }

  getNameplateWorldPosition(outVec) {
    outVec.copy(this.group.position);
    outVec.y += 0.05;
    return outVec;
  }
}
