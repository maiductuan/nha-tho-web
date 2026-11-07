/**
 * @fileoverview 3D Parishioner, Priest, and Lector Configuration & Palettes.
 * Exports BODY_TYPES, FEMALE_HAIR_STYLES, MALE_HAIR_STYLES, CHARACTER_ACCESSORIES,
 * FEMALE_OUTFITS, MALE_OUTFITS, HAIR_COLORS, SKIN_TONES, LATHE_PROFILES, and
 * LITURGICAL_VESTMENT_COLORS used across the 3D scene and Entry/Profile UI modals.
 */

/**
 * Converts a tuple `[id, label, icon, scaleY, widthScale, depthScale, headScale, postureTilt, silverHair]`
 * into a structured body type preset object.
 */
function createBodyTypePreset([
  id,
  label,
  icon,
  scaleY,
  widthScale,
  depthScale,
  headScale,
  postureTilt,
  silverHair
]) {
  return { id, label, icon, scaleY, widthScale, depthScale, headScale, postureTilt, silverHair };
}

/**
 * 6 Body Shape & Stature Presets (Array of objects with .id, .label, .icon, and scale factors).
 * Used directly by entry-queue-modal.js (`BODY_TYPES.some(...)`, `BODY_TYPES.forEach(...)`),
 * profile-storage.js, and ParishionerCharacter (`getBodyTypeConfig`).
 */
export const BODY_TYPES = [
  ['balanced', 'Cân Đối', '🧍', 1.0, 1.0, 1.0, 1.0, 0.0, false],
  ['tall_slim', 'Cao Thanh Mảnh', '🌿', 1.065, 0.91, 0.92, 0.96, 0.0, false],
  ['petite', 'Nhỏ Nhắn', '🌸', 0.92, 0.93, 0.94, 1.05, 0.0, false],
  ['athletic', 'Vững Chãi', '🛡️', 1.02, 1.11, 1.08, 0.98, 0.0, false],
  ['youth', 'Thiếu Nhi', '🕊️', 0.83, 0.86, 0.88, 1.12, 0.0, false],
  ['elder', 'Bậc Cao Niên', '🙏', 0.95, 1.03, 1.05, 1.01, 0.06, true]
].map(createBodyTypePreset);

/**
 * 6 Female Hairstyles (Curved 3D Sculpted Meshes).
 * Each entry provides an integer `id` (0..5) and Vietnamese `label` for UI chips.
 */
export const FEMALE_HAIR_STYLES = [
  'Tóc Búi Trâm Vàng',
  'Tóc Xõa Dài Uốn Sóng',
  'Tóc Ngang Vai Dịu Dàng',
  'Tóc Tết Đôi Thiếu Nữ',
  'Tóc Búi Cao Thanh Lịch',
  'Mấn Lụa Truyền Thống'
].map((label, id) => ({ id, label }));

/**
 * 6 Male Hairstyles (Curved 3D Sculpted Meshes).
 * Each entry provides an integer `id` (0..5) and Vietnamese `label` for UI chips.
 */
export const MALE_HAIR_STYLES = [
  'Rẽ Ngôi Lịch Lãm',
  'Vuốt Ngược Hiện Đại',
  'Tóc Ngắn Gọn Gàng',
  'Tóc Bồng Tự Nhiên',
  'Tóc Cổ Điển Trang Trọng',
  'Khăn Đóng Truyền Thống'
].map((label, id) => ({ id, label }));

/**
 * 5 Sacred & Fashion Accessories selectable in the avatar customization modal.
 * Each item defines an integer `id`, internal `key`, and Vietnamese `label`.
 */
export const CHARACTER_ACCESSORIES = [
  ['none', 'Không đeo'],
  ['glasses', 'Kính Gọng Vàng'],
  ['cross', 'Dây Chuyền Thánh Giá'],
  ['veil', 'Khăn Voan / Khăn Quàng'],
  ['rosary', 'Chuỗi Mân Côi']
].map(([key, label], id) => ({ id, key, label }));

/**
 * Converts a compact outfit tuple `[label, swatch, style, top, skirt, pants, accent, shoe]`
 * into a structured outfit palette entry.
 */
function createOutfitEntry([label, swatch, style, top, skirt, pants, accent, shoe], id) {
  return { id, label, swatch, style, top, skirt, pants, accent, shoe };
}

/**
 * Female liturgical and traditional Vietnamese outfit presets (12 outfits).
 * Includes CSS `swatch`, garment `style`, and 3D hex colors (`top`, `skirt`, `pants`, `accent`, `shoe`).
 */
export const FEMALE_OUTFITS = [
  ['Áo Dài Hồng Phấn', '#df7b96', 'aodai', 0xdf7b96, 0xd86b88, 0xf7f2e8, 0xf6d379, 0x4a2c24],
  ['Áo Dài Trắng Tinh Khôi', '#f6f3eb', 'aodai', 0xf6f3eb, 0xf2ede2, 0xe6decb, 0xe5be5c, 0x5c3e2e],
  ['Áo Dài Xanh Thiên Thanh', '#5893d4', 'aodai', 0x5893d4, 0x4c85c4, 0xf5f1e6, 0xf2d176, 0x2c221e],
  ['Áo Dài Tím Huế', '#8b63b5', 'aodai', 0x8b63b5, 0x7c55a6, 0xf6f1e6, 0xf3cf7a, 0x2e1f28],
  ['Áo Dài Gấm Đỏ & Mấn Vàng', '#b82937', 'aodai_brocade', 0xb82937, 0xa4202d, 0xf8e7b8, 0xf4c852, 0x47151a],
  ['Đầm Midi Kem Thanh Lịch', '#ebd8be', 'midi_dress', 0xebd8be, 0xdfc7a7, 0xf2cfb3, 0x8f5b38, 0x4f3222],
  ['Đầm Xanh Ngọc Bích', '#2e856e', 'midi_dress', 0x2e856e, 0x26735e, 0xf2cfb3, 0xe8c368, 0x2b1f1a],
  ['Áo Kiểu Trắng & Chân Váy Đỏ Đô', '#8d2436', 'blouse_skirt', 0xf7f4ed, 0x8d2436, 0xf2cfb3, 0xd9a84e, 0x38181e],
  ['Thiếu Nhi Thánh Thể (Nữ)', '#2b569a', 'tntt_female', 0xf8f9fc, 0x243b6b, 0xf2cfb3, 0xd92b2b, 0x1e2229],
  ['Áo Choàng Ca Đoàn Thanh Khiết', '#27487d', 'choir_robe', 0x244273, 0x1f3a66, 0x1c222e, 0xf0c85a, 0x1a1512],
  ['Áo Bà Ba Lụa Tơ Tằm', '#d99b52', 'baba_silk', 0xd99b52, 0xc98b42, 0xf6f3eb, 0xf5e6b8, 0x3d2a1d],
  ['Vest Nữ Công Sở Kem', '#cbb394', 'blazer_skirt', 0xd1b999, 0x544234, 0xf3cfb2, 0xfaf4ea, 0x302218]
].map(createOutfitEntry);

/**
 * Male liturgical and formal outfit presets (12 outfits).
 * Includes CSS `swatch`, garment `style`, and 3D hex colors (`top`, `skirt`, `pants`, `accent`, `shoe`).
 */
export const MALE_OUTFITS = [
  ['Sơ Mi Trắng & Quần Tây', '#f4f0e8', 'dress_shirt', 0xf4f0e8, null, 0x262e3b, 0x4a321f, 0x1d1612],
  ['Vest Đen & Cà Vạt Đỏ', '#262b34', 'suit_tie', 0x252a34, null, 0x1e222b, 0xa8202c, 0x141110],
  ['Vest Xanh Navy Hoàng Gia', '#233c63', 'suit_tie', 0x233c63, null, 0x1b2f4f, 0xdba642, 0x2b1b12],
  ['Áo Dài Nam Gấm Xanh Lam', '#25528f', 'aodai_male', 0x25528f, 0x1f477d, 0xf5f1e6, 0xe6ba56, 0x241914],
  ['Áo Dài Nam Gấm Vàng Đồng', '#c48f36', 'aodai_male', 0xc48f36, 0xb37f29, 0xf7f2e4, 0xfff0b8, 0x2e1d12],
  ['Thiếu Nhi Thánh Thể (Nam)', '#d9383a', 'tntt_male', 0xf8f9fc, null, 0x213357, 0xd92b2b, 0x1f232b],
  ['Lễ Sinh / Giúp Lễ Cung Thánh', '#9e1c28', 'altar_server', 0xfaf7f0, 0x9c1926, 0x26171a, 0xe8be58, 0x1c1412],
  ['Áo Choàng Ca Đoàn Nam', '#2d4b82', 'choir_robe', 0x284375, 0x233b69, 0x1e2430, 0xe8bd56, 0x1a1512],
  ['Sơ Mi Xanh Thiên Thanh', '#5e88b5', 'dress_shirt', 0x6792bf, null, 0x263242, 0x3b2819, 0x291b13],
  ['Áo Gile & Sơ Mi Cổ Điển', '#5e422f', 'vest_shirt', 0x5c3f2c, null, 0x2e231c, 0xf6f0e4, 0x241710],
  ['Áo Polo Kem Lịch Sự', '#dfd4bc', 'polo_casual', 0xe3d8c1, null, 0x383e36, 0x4f634e, 0x2b2017],
  ['Áo Nâu Đoàn Trưởng', '#75492b', 'dress_shirt', 0x734729, null, 0x332114, 0xd9a84e, 0x21140d]
].map(createOutfitEntry);

/**
 * Natural hair color hex values for procedural selection.
 */
export const HAIR_COLORS = [0x1a1310, 0x261a12, 0x332217, 0x1f1816, 0x3d2a1d];

/**
 * Skin tone palettes for female and male parishioners.
 */
export const SKIN_TONES_FEMALE = [0xf7d5b9, 0xf4ceb0, 0xf0c7a6, 0xf9dcc3];
export const SKIN_TONES_MALE = [0xf0c7a5, 0xebc09c, 0xe5b791, 0xf3ceb0];

/**
 * Lathe profile points [radius, y] for sculpted female/male torsos and skirts.
 */
export const LATHE_PROFILES = {
  femaleTorso: [
    [0.01, 0.0],
    [0.132, 0.02],
    [0.124, 0.1],
    [0.114, 0.17],
    [0.142, 0.27],
    [0.146, 0.34],
    [0.134, 0.4],
    [0.068, 0.435],
    [0.01, 0.44]
  ],
  maleTorso: [
    [0.01, 0.0],
    [0.138, 0.02],
    [0.134, 0.12],
    [0.142, 0.22],
    [0.158, 0.33],
    [0.154, 0.39],
    [0.132, 0.425],
    [0.072, 0.445],
    [0.01, 0.45]
  ],
  longSkirt: [
    [0.125, 0.04],
    [0.155, -0.08],
    [0.205, -0.26],
    [0.255, -0.46],
    [0.275, -0.58]
  ],
  midiSkirt: [
    [0.122, 0.04],
    [0.162, -0.08],
    [0.215, -0.24],
    [0.248, -0.39]
  ]
};

/**
 * Liturgical color palette for Priest chasuble/stole and Altar Server sash.
 */
export const LITURGICAL_COLORS = {
  green: { main: 0x1c6b3a, trim: 0xe8c252, inner: 0x134d29 },
  purple: { main: 0x5b287a, trim: 0xe2bc52, inner: 0x3e1954 },
  white: { main: 0xf7f2e4, trim: 0xe6b840, inner: 0xe6dec8 },
  red: { main: 0xa61c28, trim: 0xf0c850, inner: 0x78111b },
  gold: { main: 0xf4dc9c, trim: 0xffe699, inner: 0x9c1c2b }
};

/**
 * Vestment chasuble & trim hex colors keyed by liturgical color name.
 */
export const LITURGICAL_VESTMENT_COLORS = {
  green: { chasuble: 0x1c6b3a, trim: 0xe8c252 },
  purple: { chasuble: 0x5b287a, trim: 0xe2bc52 },
  white: { chasuble: 0xf7f2e4, trim: 0xe6b840 },
  red: { chasuble: 0xa61c28, trim: 0xf0c850 },
  gold: { chasuble: 0xf4dc9c, trim: 0xffe699 }
};
