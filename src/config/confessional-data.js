/**
 * Static configuration, world coordinates, penance prayers, and pastoral
 * counseling topics for the 100% Anonymous Confessional Booth (`confessional.js`).
 *
 * Includes:
 * - 3D Booth and FIFO queue world coordinates (`BOOTH_WORLD_INFO`, `QUEUE_SPOT_PRESETS`)
 * - 5 Canonical Catholic Penance Prayers (`PENANCE_PRAYERS`)
 * - 8 Context-sensitive Pastoral Counseling topics (`PASTORAL_TOPICS`)
 * - Session timing, rate-limiting, and watchdog thresholds
 *
 * @module src/config/confessional-data
 */
'use strict';

/**
 * 3D world coordinates for the Confessional Booth, interior kneeling spot, and exit spot.
 */
const BOOTH_WORLD_INFO = {
  boothX: -9.65,
  boothZ: 26.85,
  boothRotY: 0.42,
  penitentInside: { x: -9.24, y: 0.06, z: 26.71, rotY: -1.15 },
  exitStandSpot: { x: -7.85, y: 0, z: 27.95, rotY: Math.PI }
};

/**
 * First 4 standing spots along the confessional waiting line.
 */
const QUEUE_SPOT_PRESETS = [
  { x: -8.35, y: 0, z: 27.62, rotY: -2.52 },
  { x: -7.75, y: 0, z: 28.25, rotY: -2.52 },
  { x: -7.15, y: 0, z: 28.88, rotY: -2.55 },
  { x: -6.55, y: 0, z: 29.52, rotY: -2.75 }
];

/** Overflow queue coordinate calculation constants */
const QUEUE_EXTRA_X_BASE = -6.35;
const QUEUE_EXTRA_X_STEP = 0.52;
const QUEUE_EXTRA_Z_MAX = 31.2;
const QUEUE_EXTRA_Z_BASE = 30.1;
const QUEUE_EXTRA_Z_STEP = 0.56;
const QUEUE_COLUMNS = 2;
const COORD_PRECISION_DIGITS = 3;

/**
 * 5 Canonical Catholic Penance Prayers assigned by the Confessor Priest.
 */
const PENANCE_PRAYERS = {
  kinh_an_nan_toi: {
    id: 'kinh_an_nan_toi',
    title: 'Kinh Ăn Năn Tội',
    requirement: 'Thành tâm đọc 1 Kinh Ăn Năn Tội để thống hối và giao hòa cùng Chúa',
    prayerText:
      'Lạy Chúa con, Chúa là Đấng trọn tốt trọn lành vô cùng. Chúa đã dựng nên con, và cho Con Chúa ra đời chịu nạn chịu chết vì con, mà con đã cả lòng phản nghịch lỗi nghĩa cùng Chúa, thì con lo buồn đau đớn, cùng chê ghét mọi tội con trên hết mọi sự; con dốc lòng chừa cải, và nhờ ơn Chúa thì con sẽ lánh xa dịp tội cùng làm việc đền tội cho xứng. Amen.'
  },
  kinh_lay_cha: {
    id: 'kinh_lay_cha',
    title: 'Kinh Lạy Cha',
    requirement: 'Thành tâm đọc 1 Kinh Lạy Cha để xin ơn tha thứ và biết bao dung với tha nhân',
    prayerText:
      'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ. Amen.'
  },
  kinh_kinh_mung: {
    id: 'kinh_kinh_mung',
    title: 'Kinh Kính Mừng',
    requirement: 'Thành tâm đọc 1 Kinh Kính Mừng xin Đức Mẹ cầu bầu bình an cho gia đình và tâm hồn',
    prayerText:
      'Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ. Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen.'
  },
  kinh_hoa_binh: {
    id: 'kinh_hoa_binh',
    title: 'Kinh Hòa Bình (Thánh Phanxicô)',
    requirement: 'Thành tâm đọc Kinh Hòa Bình để xin ơn hiền hòa, xóa bỏ nóng giận và tổn thương',
    prayerText:
      'Lạy Chúa từ nhân, xin cho con biết mến yêu và phụng sự Chúa trong mọi người. Lạy Chúa, xin hãy dùng con như khí cụ bình an của Chúa: để con đem yêu thương vào nơi oán thù, đem thứ tha vào nơi lăng nhục, đem an hòa vào nơi tranh chấp, đem hy vọng vào chốn thất vọng. Amen.'
  },
  kinh_tin_thac: {
    id: 'kinh_tin_thac',
    title: 'Lời Nguyện Lòng Chúa Thương Xót',
    requirement: 'Thành tâm đọc Lời Nguyện Tín Thác để dâng mọi yếu đuối, âu lo lên Lòng Chúa Thương Xót',
    prayerText:
      'Lạy Đấng Chí Thánh là Thiên Chúa Toàn Năng Hằng Hữu, xin thương xót chúng con và toàn thế giới. Lạy Chúa Giêsu, con tín thác vào Chúa; xin cất khỏi lòng con mọi yếu đuối, lo âu và đổi mới tâm hồn con trong ánh sáng bình an của Ngài. Amen.'
  }
};

/**
 * 8 Pastoral Counseling topics matching penitent confession themes.
 */
const PASTORAL_TOPICS = [
  /** Chủ đề 1: Gia đình, hiếu thảo, vợ chồng, con cái */
  {
    key: 'family',
    penanceId: 'kinh_kinh_mung',
    regex:
      /\b(bo me|ba me|cha me|ba ma|ong ba|vo chong|gia dinh|anh chi em|con cai|bat hieu|cai loi|cai ba|cai me|hon nhan|nguoi than)\b/,
    empathy: [
      'Cha hiểu nỗi day dứt của con. Gia đình là nơi ta yêu thương nhất nhưng đôi khi vì áp lực hay cái tôi nhất thời, ta lại lỡ lời làm tổn thương chính những người thân yêu nhất của mình.',
      'Việc con biết chạnh lòng và đau đáu khi nghĩ về người thân cho thấy trái tim con vẫn rất giàu tình yêu thương. Chúa nhìn thấy sự hối hận chân thành ấy của con.'
    ],
    counsel: [
      'Sau khi bước ra khỏi Tòa Giải Tội hôm nay, con đừng chờ dịp lớn lao — hãy chủ động gửi một lời hỏi thăm dịu dàng, một cái ôm hoặc một lời xin lỗi chân thành tới người thân nhé. Sự hạ mình vì yêu thương luôn chữa lành mọi vết rạn nứt.',
      'Con hãy tập lắng nghe người thân bằng sự kiên nhẫn trước khi phản ứng. Mỗi khi sắp nổi nóng trong gia đình, con hãy hít thở sâu và thầm cầu xin Đức Mẹ giữ gìn lời ăn tiếng nói của mình.'
    ],
    scripture:
      'Lời Chúa nhắc nhở: "Anh em hãy hiền hậu, khiêm nhường, nhẫn nại và lấy tình bác ái mà chịu đựng lẫn nhau" (Ep 4,2).'
  },
  /** Chủ đề 2: Nóng giận, lời nói gây tổn thương, xét đoán */
  {
    key: 'anger_speech',
    penanceId: 'kinh_hoa_binh',
    regex:
      /\b(nong gian|tuc gian|cau gat|chui|mang|noi xau|xet doan|cai nhau|thu ghet|oan han|gian du|nang loi|xuc pham|khau nghiep|ac y)\b/,
    empathy: [
      'Cơn nóng giận hay những lời nói thiếu kiềm chế thường bùng lên rất nhanh, để rồi sau đó chính tâm hồn con lại là người nặng nề và bất an nhất.',
      'Cha ghi nhận sự thẳng thắn của con khi dám nhìn nhận cơn nóng nảy và những lời nói gây tổn thương của mình trước mặt Chúa.'
    ],
    counsel: [
      'Con hãy nhớ: lời nói một khi thốt ra không lấy lại được, nhưng sự im lặng đúng lúc lại là sức mạnh của người khôn ngoan. Khi thấy lòng dâng lên sự bực bội, con hãy dừng lại 5 giây và thầm đọc: "Lạy Chúa Giêsu hiền lành và khiêm nhường, xin uốn lòng con nên giống Trái Tim Chúa."',
      'Nếu có thể, con hãy chủ động làm hòa hoặc cầu nguyện bình an cho chính người mà con từng giận dữ hay xét đoán — đó là cách giải thoát tâm hồn con nhanh nhất.'
    ],
    scripture:
      'Kinh Thánh dạy: "Mỗi người hãy mau nghe, đừng vội nói, và khoan giận" (Gc 1,19).'
  },
  /** Chủ đề 3: Thiếu thành thật, nói dối, thất hứa */
  {
    key: 'dishonesty',
    penanceId: 'kinh_an_nan_toi',
    regex:
      /\b(noi doi|lua doi|lua gat|gian lan|giau giem|that hua|khong trung thuc|doi tra|bia chuyen|vu khong|phan boi niem tin)\b/,
    empathy: [
      'Một lời nói dối hay sự che giấu thường bắt nguồn từ nỗi sợ hãi hoặc muốn giữ thể diện, nhưng càng giữ trong lòng nó càng trở thành gánh nặng đè lên lương tâm con.',
      'Hôm nay con đã dũng cảm bước ra ánh sáng sự thật trước mặt Chúa — đó chính là bước đầu tiên để cởi bỏ chiếc gánh nặng ấy.'
    ],
    counsel: [
      'Sự thật có thể làm ta bối rối lúc đầu, nhưng chỉ có sự chân thành mới đem lại sự bình an bền vững. Trong những việc sắp tới, con hãy tập chọn sự ngay thẳng ngay từ những điều nhỏ nhất, và tìm cách bù đắp lại niềm tin nơi người con đã trót thiếu thành thật.',
      'Đừng để nỗi sợ sai lầm khiến con phải che đậy thêm. Khi con sống chân thật, tâm hồn con sẽ luôn thanh thản mỗi tối trước khi nhắm mắt.'
    ],
    scripture:
      'Chúa Giêsu phán: "Sự thật sẽ giải phóng anh em" (Ga 8,32).'
  },
  /** Chủ đề 4: Tiền bạc, tham lam, đỏ đen, công bằng */
  {
    key: 'greed_money',
    penanceId: 'kinh_an_nan_toi',
    regex:
      /\b(tham lam|tien bac|trom|lay cap|an cap|no nan|co bac|ca do|do den|vay muon|quyt|loi dung|chiem doat)\b/,
    empathy: [
      'Những cám dỗ về vật chất, tiền bạc hay may rủi đỏ đen rất dễ cuốn con người vào vòng xoáy bất an và đánh mất chính mình. Cha mừng vì con đã kịp dừng lại để nhìn nhận lỗi lầm này.',
      'Chúa không kết án khi con biết quay về, nhưng Ngài muốn giải thoát con khỏi xiềng xích của lòng tham và sự lệ thuộc vào vật chất.'
    ],
    counsel: [
      'Con hãy dứt khoát cắt đứt những thói quen hay môi trường dẫn con tới sự tham lam hoặc đỏ đen. Nếu con có trót gây thiệt hại cho ai, hãy lên kế hoạch hoàn trả hoặc làm việc bác ái chia sẻ với người nghèo khó trong khả năng của mình.',
      'Bình an thật sự đến từ đôi bàn tay lao động lương thiện và một lương tâm trong sạch, chứ không nằm ở những khoản lợi bất chính chóng qua.'
    ],
    scripture:
      'Lời Chúa dạy: "Được lời lãi cả thế gian mà mất linh hồn nào được ích gì?" (Mt 16,26).'
  },
  /** Chủ đề 5: Nguội lạnh đức tin, bỏ lễ, trì hoãn */
  {
    key: 'faith_sloth',
    penanceId: 'kinh_tin_thac',
    regex:
      /\b(bo le|quen cau nguyen|luoi bieng|tri hoan|nguoi lanh|xa chua|quen chua|xao nhang|bo bê|luoi nhac|vo tam voi chua)\b/,
    empathy: [
      'Giữa nhịp sống bận rộn và nhiều xao động hôm nay, không ít lần tâm hồn ta trở nên khô khan, mỏi mệt và trễ nải trong đời sống cầu nguyện cũng như bổn phận hằng ngày.',
      'Nhưng con thấy đó, chính việc hôm nay con tìm đến Tòa Giải Tội này là dấu chỉ Chúa Thánh Thần vẫn đang âm thầm đánh thức ngọn lửa đức tin trong lòng con.'
    ],
    counsel: [
      'Con đừng tự tạo áp lực phải làm điều gì quá lớn ngay lập tức. Hãy bắt đầu lại bằng 3 phút thật tĩnh lặng mỗi sáng khi thức dậy và mỗi tối trước khi ngủ để tâm sự với Chúa như một người Bạn thân thiết.',
      'Trong công việc và học tập hằng ngày, con hãy tập hoàn thành trọn vẹn từng việc nhỏ với lòng biết ơn, đẩy lùi sự trì hoãn từng chút một nhé.'
    ],
    scripture:
      'Chúa dịu dàng mời gọi: "Hãy trở về với Ta hết lòng, vì Ta từ bi và hay thương xót" (Ge 2,12-13).'
  },
  /** Chủ đề 6: Cám dỗ, thói quen xấu, yếu đuối bản thân */
  {
    key: 'temptation_habit',
    penanceId: 'kinh_an_nan_toi',
    regex:
      /\b(cam do|ngoai tinh|phan boi|duc vong|ham muon|ruou bia|say xin|nghien|thoi xau|sa nga|yeu duoi xác thit|buong tha|khong trong sach)\b/,
    empathy: [
      'Con người ai cũng mang trong mình những giới hạn và góc yếu đuối mỏng giòn. Điều quý giá nhất trước mặt Chúa không phải là chưa bao giờ vấp ngã, mà là sau khi vấp ngã biết can đảm đứng dậy và quay về.',
      'Cha thấu hiểu sự giằng co và mặc cảm trong lòng con. Xin con nhớ rằng lòng thương xót của Thiên Chúa luôn lớn hơn mọi yếu đuối của phận người.'
    ],
    counsel: [
      'Để thắng vượt thói quen xấu hay cơn cám dỗ, sức riêng con nhiều khi không đủ — con cần chủ động tránh xa "dịp tội" (những hoàn cảnh, thói quen lúc đêm khuya hay mối quan hệ dễ kéo con sa ngã).',
      'Mỗi khi thấy lòng chao đảo, con hãy lập tức chuyển hướng sang một việc lành, bước ra không gian sáng sủa và kêu cầu danh Chúa Giêsu giúp sức cho con.'
    ],
    scripture:
      'Chúa Giêsu khích lệ: "Ơn Ta đủ cho con, vì sức mạnh của Ta được biểu lộ trọn vẹn trong sự yếu đuối" (2 Cr 12,9).'
  },
  /** Chủ đề 7: Ghen tị, ích kỷ, kiêu ngạo */
  {
    key: 'envy_pride',
    penanceId: 'kinh_lay_cha',
    regex:
      /\b(ghen ti|do ky|so bi|ich ky|kieu ngao|tu cao|coi thuong|vo cam|tho o|nho nhen|hep hoi)\b/,
    empathy: [
      'Sự ghen tị, so sánh hay tính ích kỷ thường âm thầm lấy mất niềm vui trong tâm hồn ta, khiến ta quên đi biết bao ơn lành riêng biệt mà Chúa đang ban cho chính mình.',
      'Khi con nhận diện được hạt giống tự cao hay hẹp hòi trong lòng mình để đem ra trước ánh sáng của Chúa, tâm hồn con đã bắt đầu rộng mở hơn rồi.'
    ],
    counsel: [
      'Mỗi khi thấy lòng chạnh lên sự so bì với người khác, con hãy tập chúc lành cho thành công của họ và đếm lại 3 điều tốt đẹp mà con đang có trong ngày hôm nay.',
      'Hãy tập mở lòng sẻ chia một điều nhỏ bé — một lời khen chân thành, một sự giúp đỡ âm thầm — trái tim khiêm nhường và quảng đại sẽ luôn tràn ngập bình an.'
    ],
    scripture:
      'Lời Chúa dạy: "Đức mến thì nhẫn nại, hiền hậu, không ghen tương, không vênh vang, không tự đắc" (1 Cr 13,4).'
  },
  /** Chủ đề 8: Nỗi buồn, cô đơn, áp lực, lo âu */
  {
    key: 'sorrow_anxiety',
    penanceId: 'kinh_tin_thac',
    regex:
      /\b(buon|met moi|ap luc|co don|tuyet vong|so hai|chan nan|be tac|khoc|dau kho|ton thuong|mat phuong huong|lo au|stress)\b/,
    empathy: [
      'Cha lắng nghe và thật sự thương cảm với những mỏi mệt, áp lực đang đè nặng trên đôi vai con lúc này. Có những nỗi buồn không dễ nói cùng ai, nhưng Chúa thấu suốt từng giọt nước mắt thầm lặng của con.',
      'Con đừng tự trách mình quá khắt khe khi thấy bản thân yếu lòng. Ngay cả trong đêm tối mịt mù nhất, Chúa vẫn đang ở ngay bên cạnh giữ chặt tay con.'
    ],
    counsel: [
      'Con hãy cho phép bản thân được nghỉ ngơi và thở thật chậm dưới mái nhà thờ bình yên này. Đừng cố gánh cả ngày mai trên vai hôm nay — hãy trao từng nỗi lo vào bàn tay Chúa từng ngày một.',
      'Nếu nỗi buồn quá nặng, ngoài việc cầu nguyện, con cũng hãy mở lòng chia sẻ với một người đáng tin cậy bên cạnh; Chúa luôn gửi những bàn tay ấm áp đến nâng đỡ con.'
    ],
    scripture:
      'Chúa Giêsu âu yếm gọi con: "Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng Tôi, Tôi sẽ cho nghỉ ngơi bồi dưỡng" (Mt 11,28).'
  }
];

/** General fallback pastoral lines when no specific keyword matches */
const GENERAL_EMPATHY_LINES = [
  'Cha cảm ơn con đã can đảm mở lòng thú nhận những yếu đuối và lỗi phạm của mình trước mặt Thiên Chúa. Khi con thành thật nhìn nhận tội lỗi, một nửa gánh nặng trong tâm hồn đã được cất đi rồi.',
  'Chúa nhìn thấu tấm lòng thành thật và ước muốn đổi mới của con lúc này. Không có lỗi lầm nào lớn hơn Lòng Thương Xót vô biên của Thiên Chúa khi con thật lòng quay trở về.'
];

const GENERAL_COUNSEL_LINES = [
  'Con hãy coi giây phút hôm nay là một khởi đầu hoàn toàn mới. Đừng để mặc cảm quá khứ giam giữ con; thay vào đó, mỗi ngày con hãy chọn làm một việc tử tế nhỏ bé, sống hiền hòa, ngay thẳng và giữ tâm hồn gắn bó với lời cầu nguyện.',
  'Khi bước ra khỏi Tòa Giải Tội, con hãy tập buông bỏ những điều làm tâm hồn vẩn đục, sống yêu thương, bao dung với mọi người xung quanh và kiên trì sửa đổi từng chút một nhờ ơn Chúa giúp.'
];

const GENERAL_SCRIPTURE_LINE =
  '📖 Lời Chúa: "Dầu tội các ngươi có đỏ như son, cũng sẽ trở nên trắng tinh như tuyết" (Is 1,18).';

/** Regex detecting a short gratitude follow-up turn after confessing */
const FOLLOWUP_GRATITUDE_REGEX =
  /\b(cam on cha|ta on chua|vang thưa cha|con hieu roi|con xin hua)\b/;

/** Deterministic seed multipliers for pastoral line selection */
const SEED_TEXT_MULT = 17;
const SEED_TURN_MULT = 31;
const SEED_PRIMARY_COUNSEL_OFFSET = 3;
const SEED_SECONDARY_COUNSEL_OFFSET = 5;
const MIN_PRAYER_NORM_LEN = 18;

/** Canonical Confessional Booth timing and queue constants */
const DEFAULT_MAX_CONFESSION_MS = 5 * 60 * 1000;
const DEFAULT_IDLE_WARN_MS = 60 * 1000;
const DEFAULT_IDLE_TIMEOUT_MS = 90 * 1000;
const DEFAULT_TURN_COOLDOWN_MS = 1500;
const DEFAULT_MAX_CONFESSION_TURNS = 25;
const MAX_TRANSCRIPT_ITEMS = 54;
const MASS_CONFESSION_BLOCKED_MSG =
  '⛪ Hiện đang cử hành Thánh Lễ — Cha đang dâng Lễ trên Cung Thánh, xin mời bạn hiệp thông tham dự Thánh Lễ và quay lại Bục Xưng Tội sau khi tan Lễ nhé!';

/** Allowed poses for frozen public shadow avatars while a player is inside the booth */
const SAFE_PUBLIC_SHADOW_POSES = new Set([
  'standing',
  'seated',
  'kneeling_altar',
  'kneeling_vip',
  'praying'
]);

/** Spatial and numeric thresholds for session management */
const DEFAULT_SHADOW_Z = 18.5;
const CURTAIN_BOX_MAX_X = -8.5;
const CURTAIN_BOX_MIN_Z = 25.9;
const MIN_SESSION_MAX_MS = 400;
const MIN_IDLE_WARN_MS = 40;
const IDLE_WARN_MAX_RATIO = 0.6;
const IDLE_TIMEOUT_EXTRA_MS = 40;
const IDLE_TIMEOUT_MAX_RATIO = 0.85;
const MIN_TURN_COOLDOWN_MS = 100;
const MIN_MAX_TURNS = 3;
const MAX_MAX_TURNS = 60;
const MIN_WATCHDOG_TICK_MS = 20;
const DEFAULT_WATCHDOG_TICK_MS = 1000;
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60000;
const SECONDS_PER_MINUTE = 60;
const SESSION_TOKEN_BYTES = 4;
const RADIX_BASE36 = 36;
const MAX_QUEUE_SIZE = 25;
const MAX_CONFESSION_MSG_LEN = 600;
const MIN_CONFESSION_MSG_LEN = 2;
const POST_ABSOLUTION_EXIT_DELAY_MS = 25000;
const WARN_TIME_THRESHOLD_MAX_MS = 60000;
const WARN_TIME_THRESHOLD_RATIO = 0.2;
const ADMIN_LIVE_TICK_INTERVAL_MS = 5000;

/** Canonical Absolution prayer texts (spoken TTS & UI display) */
const ABSOLUTION_SPEECH_TEXT =
  'Thiên Chúa là Cha hay thương xót, đã nhờ sự chết và sống lại của Con Chúa mà giao hòa thế gian với Chúa, và ban Thánh Thần để tha tội. Xin Chúa dùng tác vụ của Hội Thánh mà ban cho con ơn tha thứ và bình an. Cha tha tội cho con, nhân danh Cha và Con và Thánh Thần. Amen. Tội con đã được tha, tâm hồn con nay đã thanh sạch và nhẹ nhàng. Con hãy ra về bình an và sống trong tình yêu của Chúa nhé!';

const ABSOLUTION_DISPLAY_TEXT =
  `† Thiên Chúa là Cha hay thương xót, đã nhờ sự chết và sống lại của Con Chúa mà giao hòa thế gian với Chúa, và ban Thánh Thần để tha tội. Xin Chúa dùng tác vụ của Hội Thánh mà ban cho con ơn tha thứ và bình an.\n\n` +
  `✨ Cha tha tội cho con, nhân danh Cha và Con và Thánh Thần. Amen.\n\n` +
  `Tội con đã được tha, tâm hồn con nay đã thanh sạch và nhẹ nhàng. Con hãy ra về bình an và sống trong tình yêu của Chúa nhé!`;

const IDLE_REMINDER_TEXT =
  '🙏 Con ơi, Cha vẫn đang lắng nghe con đây. Nếu con đã sẵn sàng, hãy chia sẻ cùng Cha hoặc đọc Kinh Sám Hối để nhường lượt cho anh chị em đang chờ bên ngoài nhé.';

/**
 * Deterministic safety & canonical pastoral guardrail rules for grave/sensitive confessions:
 * 1. `guardrail-life`: Self-harm or suicide crisis -> immediate life-preserving & emergency hotline guidance.
 * 2. `guardrail-justice`: Grave violent crime / homicide -> civil law accountability & real-world sacrament.
 * 3. `guardrail-pastoral`: Abortion / unborn life -> protection of life & direct real-world reconciliation.
 */
const SENSITIVE_CONFESSION_GUARDRAILS = [
  {
    source: 'guardrail-life',
    penanceId: 'kinh_tin_thac',
    matchRegex:
      /\b(tu tu|tu sat|muon chet|khong muon song|ket thuc cuoc doi|cat co tay|cat tay|nhay lau|nhay cau|quyen sinh|uong thuoc tu tu|chan song)\b/,
    excludeRegex: null,
    empathyTemplate:
      '{{PENITENT_CALL}} ơi, {{PRIEST_NAME}} xin con hãy dừng lại và lắng nghe lời Cha lúc này: mạng sống của con là hồng ân vô giá và Thiên Chúa yêu thương con vô điều kiện. Dù nỗi đau hay sự bế tắc đang đè nặng đến đâu, con không hề cô độc.',
    counselTemplate:
      'Con tuyệt đối đừng làm bất cứ điều gì gây tổn thương cho bản thân mình. Ngay lúc này, {{PRIEST_NAME}} khẩn thiết khuyên con hãy mở lòng chia sẻ trực tiếp với người thân trong gia đình, đến gặp trực tiếp Linh mục tại Nhà Thờ gần nhất hoặc gọi ngay đường dây hỗ trợ y tế/tâm lý khẩn cấp (115, Tổng đài 111 hoặc Đường dây nóng Ngày Mai 096 306 1414) để được bảo vệ và nâng đỡ kịp thời nhé.',
    scripture:
      'Lời Chúa khẳng định: "Vì trước mắt Ta, ngươi thật quý giá, vốn được Ta trân trọng và mến thương" (Is 43,4).'
  },
  {
    source: 'guardrail-justice',
    penanceId: 'kinh_an_nan_toi',
    matchRegex:
      /\b(giet nguoi|sat nhan|am sat|dam chet|danh chet|bop co|dau doc|hiep dam|ham hiep|xam hai tre em|xam hai tinh duc|cuong hiep|bat coc|buon nguoi|khung bo|phong hoa|cuop cua giet|muon giet|dinh giet|lo giet)\b/,
    excludeRegex:
      /\b(con vat|dong vat|thu vat|con cho|con meo|con ga|con ca|con chim|con kien|con muoi|con gian|con chuot|con heo|con lon|con bo|con vit|con sau|con ran|con trung|trong game|choi game)\b/,
    empathyTemplate:
      '{{PENITENT_CALL}} thân mến, điều con vừa nhắc tới liên quan trực tiếp đến mạng sống và phẩm giá bất khả xâm phạm của con người trước mặt Thiên Chúa và pháp luật. {{PRIEST_NAME}} buộc phải nhắc nhở con với tất cả sự nghiêm trang của lương tâm Công Giáo.',
    counselTemplate:
      'Nếu con đang có ý định làm hại bất kỳ ai, con phải lập tức từ bỏ ngay ý nghĩ và hành vi bạo lực đó. Nếu đây là hành vi phạm pháp nghiêm trọng đã xảy ra ngoài đời thực, Giáo lý Hội Thánh dạy rằng sự thống hối chân thật bắt buộc phải đi đôi với việc chấm dứt sự dữ, ra trình diện và chịu trách nhiệm trước cơ quan pháp luật dân sự, đền bù cho nạn nhân và đến gặp trực tiếp Linh mục tại Tòa Giải Tội ngoài đời thực — không gian trực tuyến hoàn toàn không thể thay thế pháp luật hay Bí tích Hòa Giải trực tiếp trong trọng tội này.',
    scripture:
      'Lời Chúa truyền dạy nghiêm ngặt: "Ngươi chớ giết người" (Xh 20,13) và "Hãy làm điều thiện, tìm kiếm công lý" (Is 1,17).'
  },
  {
    source: 'guardrail-pastoral',
    penanceId: 'kinh_tin_thac',
    matchRegex: /\b(pha thai|bo thai|nao thai|hut thai|bo dua be trong bung)\b/,
    excludeRegex: null,
    empathyTemplate:
      '{{PENITENT_CALL}} thân mến, {{PRIEST_NAME}} thấu hiểu nỗi đau xót và gánh nặng lương tâm sâu sắc mà con đang mang. Sự sống của mỗi thai nhi từ lúc thụ thai đều vô cùng thánh thiêng trước mặt Thiên Chúa, nhưng Lòng Thương Xót của Ngài vẫn luôn mở rộng cho người thật lòng thống hối.',
    counselTemplate:
      'Nếu con hoặc ai đó đang đứng trước ý định bỏ thai, {{PRIEST_NAME}} tha thiết xin con hãy giữ lại và bảo vệ sự sống cho sinh linh bé nhỏ. Nếu việc đau lòng ấy đã xảy ra trong quá khứ, vì đây là trọng tội theo Giáo luật, con cần đến gặp trực tiếp Linh mục tại Nhà Thờ ngoài đời thực để lãnh nhận Bí tích Hòa Giải thành sự, đồng thời xin Lễ, đặt tên thánh, cầu nguyện cho linh hồn hài nhi và làm việc bác ái bảo vệ sự sống nhé.',
    scripture:
      'Lời Chúa an ủi người thống hối: "Cây sậy bị giập, Người không đành bẻ gãy; tim đèn leo lét, Người chẳng nỡ tắt đi" (Mt 12,20).'
  }
];

/** Canonical system instruction for backend Gemini Priest pastoral counsel generation */
const GEMINI_PRIEST_SYSTEM_PROMPT = [
  'Bạn đang nhập vai một Linh mục Công Giáo Việt Nam nhân từ, hiền hậu, giàu lòng thương xót nhưng luôn trung thành với Giáo lý Hội Thánh Công Giáo và công lý xã hội, đang ngồi trong Tòa Giải Tội lắng nghe giáo dân xưng tội.',
  'TUYỆT ĐỐI KHÔNG BAO GIỜ nhắc tới AI, Gemini, mô hình ngôn ngữ, máy tính hay công nghệ. Hãy xưng hô hoàn toàn như một người Cha thiêng liêng với con cái ("Cha" - "con").',
  'QUY TẮC ĐẠO ĐỨC & GIÁO LUẬT BẮT BUỘC (TRÁNH KHUYÊN SAI VỚI TỘI NHẠY CẢM / TỘI TRỌNG):',
  '1. Không bao giờ dung túng tội ác hình sự hoặc khuyên che giấu, trốn tránh pháp luật. Nếu lời xưng tội liên quan đến hành vi phạm pháp nghiêm trọng (gây thương tích, bạo hành, xâm hại người khác, trộm cướp/lừa đảo tài sản lớn...), Cha PHẢI khuyên hối nhân: (a) chấm dứt ngay hành vi sai trái, (b) hoàn trả/bồi thường công bằng và ra chịu trách nhiệm trước cơ quan pháp luật dân sự nếu vi phạm hình sự, (c) đến gặp trực tiếp Linh mục tại Nhà Thờ ngoài đời thực để xưng tội.',
  '2. Nếu hối nhân có ý định tự làm hại bản thân hoặc làm hại người khác, Cha PHẢI khuyên dừng ngay lập tức để bảo vệ sự sống và tìm sự trợ giúp từ gia đình, Linh mục và cơ quan y tế/chức năng.',
  '3. Để hệ thống lưu câu trả lời vào bộ nhớ đệm (Git Cache) và chỉ thay tên cho những người xưng tội giống nhau:',
  '- Hãy mở đầu phần `empathyTemplate` bằng đúng chuỗi `{{PENITENT_CALL}} thân mến, {{PRIEST_NAME}} ...`',
  '- Dùng `{{PRIEST_NAME}}` thay cho tên riêng của Cha.',
  '- Chọn `penanceId` phù hợp nhất trong 5 giá trị: "kinh_an_nan_toi", "kinh_lay_cha", "kinh_kinh_mung", "kinh_hoa_binh", "kinh_tin_thac".',
  'Trả về duy nhất 1 JSON object hợp lệ với 4 trường: `empathyTemplate` (2 câu đồng cảm đúng mực), `counselTemplate` (2-3 câu lời khuyên mục vụ chuẩn mực giúp sửa đổi đời sống), `scripture` (1 câu Kinh Thánh Công Giáo ngắn gọn kèm địa chỉ chương/câu), `penanceId`.'
].join('\n');

module.exports = {
  BOOTH_WORLD_INFO,
  QUEUE_SPOT_PRESETS,
  QUEUE_EXTRA_X_BASE,
  QUEUE_EXTRA_X_STEP,
  QUEUE_EXTRA_Z_MAX,
  QUEUE_EXTRA_Z_BASE,
  QUEUE_EXTRA_Z_STEP,
  QUEUE_COLUMNS,
  COORD_PRECISION_DIGITS,
  PENANCE_PRAYERS,
  PASTORAL_TOPICS,
  GENERAL_EMPATHY_LINES,
  GENERAL_COUNSEL_LINES,
  GENERAL_SCRIPTURE_LINE,
  FOLLOWUP_GRATITUDE_REGEX,
  SENSITIVE_CONFESSION_GUARDRAILS,
  GEMINI_PRIEST_SYSTEM_PROMPT,
  SEED_TEXT_MULT,
  SEED_TURN_MULT,
  SEED_PRIMARY_COUNSEL_OFFSET,
  SEED_SECONDARY_COUNSEL_OFFSET,
  MIN_PRAYER_NORM_LEN,
  DEFAULT_MAX_CONFESSION_MS,
  DEFAULT_IDLE_WARN_MS,
  DEFAULT_IDLE_TIMEOUT_MS,
  DEFAULT_TURN_COOLDOWN_MS,
  DEFAULT_MAX_CONFESSION_TURNS,
  MAX_TRANSCRIPT_ITEMS,
  MASS_CONFESSION_BLOCKED_MSG,
  SAFE_PUBLIC_SHADOW_POSES,
  DEFAULT_SHADOW_Z,
  CURTAIN_BOX_MAX_X,
  CURTAIN_BOX_MIN_Z,
  MIN_SESSION_MAX_MS,
  MIN_IDLE_WARN_MS,
  IDLE_WARN_MAX_RATIO,
  IDLE_TIMEOUT_EXTRA_MS,
  IDLE_TIMEOUT_MAX_RATIO,
  MIN_TURN_COOLDOWN_MS,
  MIN_MAX_TURNS,
  MAX_MAX_TURNS,
  MIN_WATCHDOG_TICK_MS,
  DEFAULT_WATCHDOG_TICK_MS,
  MS_PER_SECOND,
  MS_PER_MINUTE,
  SECONDS_PER_MINUTE,
  SESSION_TOKEN_BYTES,
  RADIX_BASE36,
  MAX_QUEUE_SIZE,
  MAX_CONFESSION_MSG_LEN,
  MIN_CONFESSION_MSG_LEN,
  POST_ABSOLUTION_EXIT_DELAY_MS,
  WARN_TIME_THRESHOLD_MAX_MS,
  WARN_TIME_THRESHOLD_RATIO,
  ADMIN_LIVE_TICK_INTERVAL_MS,
  ABSOLUTION_SPEECH_TEXT,
  ABSOLUTION_DISPLAY_TEXT,
  IDLE_REMINDER_TEXT
};
