import * as THREE from 'three';
import { getSphereGeo, getCylGeo, getSharedStdMat } from './shared-assets.js';

const BEAD_R = 0.012;
const FATHER_R = 0.018;
const BEAD_COUNT = 10;

/**
 * Tạo vật liệu gỗ nâu cho các hạt chuỗi Mân Côi.
 * @returns {THREE.MeshStandardMaterial}
 */
function getWoodMat() {
  return getSharedStdMat({ color: 0x6b3a2a, roughness: 0.85 });
}

/**
 * Tạo thánh giá nhỏ bằng vàng gắn dưới cùng chuỗi Mân Côi.
 * @param {THREE.Material} goldMat - Vật liệu vàng dùng chung.
 * @returns {THREE.Group}
 */
function buildMiniCross(goldMat) {
  const cross = new THREE.Group();
  const vert = new THREE.Mesh(getCylGeo(0.006, 0.006, 0.05, 6), goldMat);
  cross.add(vert);
  const horiz = new THREE.Mesh(getCylGeo(0.005, 0.005, 0.032, 6), goldMat);
  horiz.rotation.z = Math.PI / 2;
  horiz.position.y = 0.012;
  cross.add(horiz);
  return cross;
}

/**
 * Xây dựng chuỗi tràng hạt Mân Côi 3D gắn vào thân nhân vật.
 * Chuỗi gồm 1 thánh giá vàng nhỏ, 1 hạt lớn (Kinh Lạy Cha) và
 * {@link BEAD_COUNT} hạt nhỏ xếp theo đường cong nhẹ phía trước ngực.
 *
 * Kết quả được lưu vào `char.handRosaryGroup` và gắn vào `char.torso`.
 * Mặc định ẩn (`visible = false`).
 *
 * @param {object} char - Đối tượng nhân vật có thuộc tính `torso`.
 */
export function buildHeldRosaryProp(char) {
  const goldMat = getSharedStdMat({ color: 0xd4a843, metalness: 0.7, roughness: 0.3 });
  const woodMat = getWoodMat();

  char.handRosaryGroup = new THREE.Group();
  char.handRosaryGroup.position.set(0, 0.18, 0.22);
  char.handRosaryGroup.visible = false;

  // Thánh giá nhỏ ở dưới cùng
  const cross = buildMiniCross(goldMat);
  cross.position.y = -0.08;
  char.handRosaryGroup.add(cross);

  // Hạt lớn Kinh Lạy Cha ngay trên thánh giá
  const fatherBead = new THREE.Mesh(getSphereGeo(FATHER_R, 8, 8), goldMat);
  fatherBead.position.set(0, -0.045, 0);
  char.handRosaryGroup.add(fatherBead);

  // Chuỗi hạt nhỏ uốn cong nhẹ lên trên
  for (let i = 0; i < BEAD_COUNT; i++) {
    const t = (i + 1) / (BEAD_COUNT + 1);
    const bead = new THREE.Mesh(getSphereGeo(BEAD_R, 8, 8), woodMat);
    bead.position.set(Math.sin(t * 0.6) * 0.02, -0.03 + t * 0.07, 0);
    char.handRosaryGroup.add(bead);
  }

  char.torso.add(char.handRosaryGroup);
}
