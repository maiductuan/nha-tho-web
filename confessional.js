const crypto = require('crypto');
const {
  formatConfessionalTextForSpeech,
  normalizeCatholicVietnameseForTts,
  prewarmDialogueTurns
} = require('./tts_engine');

// ============================================================================
// TÒA GIẢI TỘI — BỤC XƯNG TỘI 100% ẨN DANH (confessional.js)
// - Xưng tội từng người 1 (FIFO Queue khi có nhiều người cùng vào)
// - Cha Giải Tội lắng nghe, khuyên nhủ tâm lý & thiêng liêng theo ngữ cảnh,
//   và giao Kinh Sám Hối (Việc Đền Tội) trước khi ban Phép Xá Giải
// - 100% Ẩn danh trước toàn bộ người chơi khác trong phòng 3D
// - Lưu trữ đầy đủ vào DB & đồng bộ thời gian thực riêng cho Admin (/admin)
// ============================================================================

const BOOTH_WORLD_INFO = {
  boothX: -9.65,
  boothZ: 26.85,
  boothRotY: 0.42,
  penitentInside: { x: -9.24, y: 0.06, z: 26.71, rotY: -1.15 },
  exitStandSpot: { x: -7.85, y: 0, z: 27.95, rotY: Math.PI }
};

function getQueueSpotCoords(queueIdx = 0) {
  const presets = [
    { x: -8.35, y: 0, z: 27.62, rotY: -2.52 },
    { x: -7.75, y: 0, z: 28.25, rotY: -2.52 },
    { x: -7.15, y: 0, z: 28.88, rotY: -2.55 },
    { x: -6.55, y: 0, z: 29.52, rotY: -2.75 }
  ];
  if (queueIdx >= 0 && queueIdx < presets.length) {
    return presets[queueIdx];
  }
  const extra = Math.max(0, queueIdx - presets.length);
  return {
    x: Number((-6.35 + (extra % 2) * 0.52).toFixed(3)),
    y: 0,
    z: Number(Math.min(31.2, 30.1 + Math.floor(extra / 2) * 0.56).toFixed(3)),
    rotY: Math.PI
  };
}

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

function stripAccents(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

const PASTORAL_TOPICS = [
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

function pickBySeed(arr, seed) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return arr[Math.abs(seed) % arr.length];
}

function generatePastoralCounsel(rawText = '', turnCount = 1, priestName = 'Cha Giuse') {
  const norm = stripAccents(rawText);
  const seed = rawText.length * 17 + turnCount * 31;

  const matched = [];
  for (const topic of PASTORAL_TOPICS) {
    if (topic.regex.test(norm)) {
      matched.push(topic);
    }
  }

  // Follow-up gratitude or short closing question after already confessing
  if (
    turnCount > 1 &&
    matched.length === 0 &&
    /\b(cam on cha|ta on chua|vang thưa cha|con hieu roi|con xin hua)\b/.test(norm)
  ) {
    return {
      isFollowUpNote: true,
      adviceText:
        `Tạ ơn Chúa vì tâm hồn thiện chí của con. ${priestName} luôn cầu nguyện cho con giữ vững quyết tâm tốt đẹp ấy. Khi con sẵn sàng, hãy thành tâm đọc kinh đền tội bên dưới để lãnh nhận ơn xá giải nhé 🙏`,
      penance: null
    };
  }

  let primary = matched[0] || null;
  let secondary = matched[1] || null;

  if (!primary) {
    // Heartfelt general pastoral counsel for any free-form confession
    const generalEmpathy = [
      'Cha cảm ơn con đã can đảm mở lòng thú nhận những yếu đuối và lỗi phạm của mình trước mặt Thiên Chúa. Khi con thành thật nhìn nhận tội lỗi, một nửa gánh nặng trong tâm hồn đã được cất đi rồi.',
      'Chúa nhìn thấu tấm lòng thành thật và ước muốn đổi mới của con lúc này. Không có lỗi lầm nào lớn hơn Lòng Thương Xót vô biên của Thiên Chúa khi con thật lòng quay trở về.'
    ];
    const generalCounsel = [
      'Con hãy coi giây phút hôm nay là một khởi đầu hoàn toàn mới. Đừng để mặc cảm quá khứ giam giữ con; thay vào đó, mỗi ngày con hãy chọn làm một việc tử tế nhỏ bé, sống hiền hòa, ngay thẳng và giữ tâm hồn gắn bó với lời cầu nguyện.',
      'Khi bước ra khỏi Tòa Giải Tội, con hãy tập buông bỏ những điều làm tâm hồn vẩn đục, sống yêu thương, bao dung với mọi người xung quanh và kiên trì sửa đổi từng chút một nhờ ơn Chúa giúp.'
    ];
    const penance = PENANCE_PRAYERS.kinh_an_nan_toi;
    const adviceText =
      `${pickBySeed(generalEmpathy, seed)}\n\n` +
      `💡 Lời khuyên của Cha: ${pickBySeed(generalCounsel, seed + 1)}\n` +
      `📖 Lời Chúa: "Dầu tội các ngươi có đỏ như son, cũng sẽ trở nên trắng tinh như tuyết" (Is 1,18).\n\n` +
      `📿 Việc đền tội sám hối: Con hãy thành tâm đọc 1 ${penance.title} ở khung bên dưới để dâng lòng thống hối lên Chúa nhé.`;

    return {
      isFollowUpNote: false,
      adviceText,
      penance
    };
  }

  const penance = PENANCE_PRAYERS[primary.penanceId] || PENANCE_PRAYERS.kinh_an_nan_toi;
  let empathyPart = pickBySeed(primary.empathy, seed);
  let counselPart = pickBySeed(primary.counsel, seed + 3);

  if (secondary && secondary.key !== primary.key) {
    counselPart += ` Đồng thời, ${pickBySeed(secondary.counsel, seed + 5).replace(/^[A-ZÀ-Ỹ]/, (c) => c.toLowerCase())}`;
  }

  const penancePrompt =
    turnCount <= 1
      ? `📿 Việc đền tội sám hối: Để giao hòa cùng Chúa và thanh luyện tâm hồn, Cha mời con thành tâm đọc 1 **${penance.title}** ngay bên dưới nhé.`
      : `📿 Cha ghi nhận thêm lời thú nhận này của con trong ơn thương xót Chúa. Con hãy thành tâm đọc **${penance.title}** bên dưới để hoàn tất việc đền tội sám hối nhé.`;

  const adviceText =
    `${empathyPart}\n\n` +
    `💡 Lời khuyên của Cha: ${counselPart}\n` +
    `📖 ${primary.scripture}\n\n` +
    penancePrompt.replace(/\*\*/g, '');

  return {
    isFollowUpNote: false,
    adviceText,
    penance
  };
}

function looksLikePrayerRecitation(rawText = '') {
  const norm = stripAccents(rawText);
  if (norm.length < 18) return false;
  return (
    norm.includes('lay chua con, chua la dang tron tot') ||
    norm.includes('lay cha chung con o tren troi') ||
    norm.includes('kinh mung maria day on phuc') ||
    norm.includes('lay chua tu nhan, xin cho con biet men yeu') ||
    norm.includes('lay dang chi thanh la thien chua') ||
    (norm.includes('an nan toi') && norm.includes('amen')) ||
    (norm.includes('doc lòng chua cai') && norm.includes('amen'))
  );
}

// ============================================================================
// CONFESSIONAL BOOTH & 1-BY-1 QUEUE MANAGER FACTORY
// ============================================================================
const DEFAULT_MAX_CONFESSION_MS = 5 * 60 * 1000; // Hard 5-minute limit per confession turn
const DEFAULT_IDLE_WARN_MS = 60 * 1000; // 60s inactivity reminder
const DEFAULT_IDLE_TIMEOUT_MS = 90 * 1000; // 90s inactivity auto-release
const DEFAULT_TURN_COOLDOWN_MS = 1500; // 1.5s minimum gap between penitent messages
const DEFAULT_MAX_CONFESSION_TURNS = 25; // Maximum penitent turns per session
const MAX_TRANSCRIPT_ITEMS = 54;
const MASS_CONFESSION_BLOCKED_MSG =
  '⛪ Hiện đang cử hành Thánh Lễ — Cha đang dâng Lễ trên Cung Thánh, xin mời bạn hiệp thông tham dự Thánh Lễ và quay lại Bục Xưng Tội sau khi tan Lễ nhé!';

function createConfessionalManager({
  io,
  state,
  pushRecentEvent,
  createOrUpdateConfessionRecord,
  onAdminStatsChanged,
  maxSessionDurationMs = DEFAULT_MAX_CONFESSION_MS,
  idleWarnMs = DEFAULT_IDLE_WARN_MS,
  idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  turnCooldownMs = DEFAULT_TURN_COOLDOWN_MS,
  maxTurns = DEFAULT_MAX_CONFESSION_TURNS,
  watchdogTickMs = 1000
}) {
  const sessionMaxMs = Math.max(400, Math.round(Number(maxSessionDurationMs) || DEFAULT_MAX_CONFESSION_MS));
  const effectiveIdleWarnMs = Math.max(40, Math.min(Math.round(Number(idleWarnMs) || DEFAULT_IDLE_WARN_MS), Math.floor(sessionMaxMs * 0.6)));
  const effectiveIdleTimeoutMs = Math.max(effectiveIdleWarnMs + 40, Math.min(Math.round(Number(idleTimeoutMs) || DEFAULT_IDLE_TIMEOUT_MS), Math.floor(sessionMaxMs * 0.85)));
  const effectiveTurnCooldownMs = Math.max(100, Math.round(Number(turnCooldownMs) || DEFAULT_TURN_COOLDOWN_MS));
  const effectiveMaxTurns = Math.max(3, Math.min(60, Math.round(Number(maxTurns) || DEFAULT_MAX_CONFESSION_TURNS)));
  const effectiveWatchdogTickMs = Math.max(20, Math.round(Number(watchdogTickMs) || 1000));
  let activeSession = null;
  let activeHardLimitTimer = null;
  let lastAdminTickAt = 0;
  const queue = []; // Array<{ playerId, socketId, nickname, gender, ipHash, joinedAt }>

  const SAFE_PUBLIC_SHADOW_POSES = new Set([
    'standing',
    'seated',
    'kneeling_altar',
    'kneeling_vip',
    'praying'
  ]);

  function capturePlayerPublicShadowIfNeeded(p) {
    if (!p || p.isBot) return;
    if (!p.publicShadow) {
      const safeX = Number.isFinite(p.x) ? Number(p.x.toFixed(3)) : 0;
      const safeY = Number.isFinite(p.y) ? Number(p.y.toFixed(3)) : 0;
      const safeZ = Number.isFinite(p.z) ? Number(p.z.toFixed(3)) : 18.5;
      const safeRotY = Number.isFinite(p.rotY) ? Number(p.rotY.toFixed(3)) : Math.PI;
      const safePose = SAFE_PUBLIC_SHADOW_POSES.has(p.pose) ? p.pose : 'standing';
      p.publicShadow = {
        x: safeX,
        y: safeY,
        z: safeZ,
        rotY: safeRotY,
        pose: safePose,
        pewSeat: safePose === 'seated' ? p.pewSeat : null,
        kneelSlot: safePose === 'kneeling_altar' ? p.kneelSlot : null
      };
      const insideCurtainBox = safeX < -8.5 && safeZ > 25.9;
      p.preConfessionSpot = insideCurtainBox
        ? { ...BOOTH_WORLD_INFO.exitStandSpot }
        : { x: safeX, y: safeY, z: safeZ, rotY: safeRotY };
    }
  }

  function clearPlayerConfessionalMask(p) {
    if (!p || p.isBot) return BOOTH_WORLD_INFO.exitStandSpot;
    const shadow = p.publicShadow;
    const exitSpot = p.preConfessionSpot || shadow || BOOTH_WORLD_INFO.exitStandSpot;
    p.inConfessional = false;
    p.inConfessionalQueue = false;
    p.x = shadow ? shadow.x : Number(exitSpot.x) || 0;
    p.y = shadow ? shadow.y : Number(exitSpot.y) || 0;
    p.z = shadow ? shadow.z : Number(exitSpot.z) || 18.5;
    p.rotY = shadow ? shadow.rotY : Number.isFinite(exitSpot.rotY) ? Number(exitSpot.rotY) : Math.PI;
    p.pose = shadow ? shadow.pose : 'standing';
    p.pewSeat = shadow ? shadow.pewSeat : null;
    p.kneelSlot = shadow ? shadow.kneelSlot : null;
    p.publicShadow = null;
    p.preConfessionSpot = null;
    return exitSpot;
  }

  function trimTranscriptInPlace(session) {
    if (!session || !Array.isArray(session.transcript)) return;
    while (session.transcript.length > MAX_TRANSCRIPT_ITEMS) {
      if (session.transcript.length > 2) {
        session.transcript.splice(1, 1);
      } else {
        session.transcript.shift();
      }
    }
  }

  function clearHardLimitTimer() {
    if (activeHardLimitTimer) {
      clearTimeout(activeHardLimitTimer);
      activeHardLimitTimer = null;
    }
  }

  function isMassActive() {
    return Boolean(state && state.mass && state.mass.active);
  }

  function getSessionRemainingMs(session = activeSession, now = Date.now()) {
    if (!session || !Number.isFinite(session.expiresAt)) return 0;
    return Math.max(0, session.expiresAt - now);
  }

  function getPriestDisplayName() {
    return (state.settings && state.settings.massPriestName) || 'Cha Giuse';
  }

  function getPublicState() {
    // 100% ANONYMOUS TO PUBLIC: Never expose playerId, nickname, or messages!
    const now = Date.now();
    return {
      busy: Boolean(activeSession),
      massActive: isMassActive(),
      queueCount: queue.length,
      maxDurationMs: sessionMaxMs,
      activeRemainingMs: activeSession ? getSessionRemainingMs(activeSession, now) : 0,
      boothCoords: BOOTH_WORLD_INFO
    };
  }

  function getAdminLiveState() {
    const now = Date.now();
    return {
      busy: Boolean(activeSession),
      massActive: isMassActive(),
      maxDurationMs: sessionMaxMs,
      active: activeSession
        ? {
            sessionKey: activeSession.sessionKey,
            playerId: activeSession.playerId,
            nickname: activeSession.nickname,
            gender: activeSession.gender,
            startedAt: activeSession.startedAt,
            expiresAt: activeSession.expiresAt,
            maxDurationMs: activeSession.maxDurationMs,
            remainingMs: getSessionRemainingMs(activeSession, now),
            hasConfessed: activeSession.hasConfessed,
            penanceTitle: activeSession.penance ? activeSession.penance.title : '',
            penanceCompleted: activeSession.penanceCompleted,
            turnsCount: activeSession.confessionTexts.length
          }
        : null,
      queue: queue.map((q, idx) => ({
        position: idx + 1,
        playerId: q.playerId,
        nickname: q.nickname,
        gender: q.gender,
        waitingSec: Math.max(0, Math.round((now - q.joinedAt) / 1000))
      }))
    };
  }

  function broadcastStateUpdates() {
    // 1. Public anonymous booth state (updates 3D booth sign, red/green lamp & curtain)
    io.emit('church:confessionalState', getPublicState());

    // 2. Individual private queue tickets to waiting players
    queue.forEach((item, idx) => {
      if (item.socketId) {
        io.to(item.socketId).emit('confessional:ticket', {
          status: 'queued',
          position: idx + 1,
          queueCount: queue.length,
          queueSpot: getQueueSpotCoords(idx)
        });
      }
    });

    // 3. Individual private active status to current penitent
    if (activeSession && activeSession.socketId) {
      io.to(activeSession.socketId).emit('confessional:ticket', {
        status: 'active',
        position: 0,
        queueCount: queue.length,
        boothSpot: BOOTH_WORLD_INFO.penitentInside,
        session: buildClientSessionPayload(activeSession)
      });
    }

    // 4. Full real-identity monitor strictly to authenticated Admins
    io.to('admins').emit('admin:confessionalLive', getAdminLiveState());
    if (typeof onAdminStatsChanged === 'function') {
      try {
        onAdminStatsChanged();
      } catch (_e) {}
    }
  }

  function hasAdminListeners() {
    const rooms =
      io && io.sockets && io.sockets.adapter && io.sockets.adapter.rooms;
    const adminRoom = rooms && rooms.get('admins');
    return Boolean(adminRoom && adminRoom.size > 0);
  }

  let isStopped = false;

  async function persistSessionToDb(session, statusOverride = null) {
    if (isStopped || !session || typeof createOrUpdateConfessionRecord !== 'function') return null;
    // Only persist to Admin confession history once the player actually confesses at least 1 message
    if (!session.hasConfessed && !session.dbPersisted) return null;

    trimTranscriptInPlace(session);

    const finalStatus =
      statusOverride ||
      (session.penanceCompleted ? 'absolved' : session.status || 'active');

    try {
      const saved = await createOrUpdateConfessionRecord({
        sessionKey: session.sessionKey,
        playerId: session.playerId,
        nickname: session.nickname,
        gender: session.gender,
        confessionText: session.confessionTexts.join('\n---\n'),
        priestAdvice: session.priestAdvices.join('\n---\n'),
        penancePrayer: session.penance ? session.penance.title : '',
        penanceCompleted: session.penanceCompleted,
        status: finalStatus,
        transcriptJson: JSON.stringify(session.transcript),
        ipHash: session.ipHash || '',
        createdAt: session.startedAt,
        updatedAt: Date.now()
      });
      session.dbPersisted = true;
      if (saved && hasAdminListeners()) {
        io.to('admins').emit('admin:confessionRecordUpdated', { record: saved });
      }
      return saved;
    } catch (err) {
      console.error(' ⚠️ [Confessional DB Persist Error]:', err.message || err);
      return null;
    }
  }

  function buildClientSessionPayload(session) {
    if (!session) return null;
    const now = Date.now();
    return {
      sessionKey: session.sessionKey,
      priestName: getPriestDisplayName(),
      startedAt: session.startedAt,
      expiresAt: session.expiresAt,
      maxDurationMs: session.maxDurationMs || sessionMaxMs,
      remainingMs: getSessionRemainingMs(session, now),
      hasConfessed: session.hasConfessed,
      penance: session.penance,
      penanceCompleted: session.penanceCompleted,
      queueWaitingOutside: queue.length,
      boothSpot: BOOTH_WORLD_INFO.penitentInside,
      transcript: session.transcript
    };
  }

  function startSessionForCandidate(candidate, { fromQueue = false } = {}) {
    clearHardLimitTimer();
    const now = Date.now();
    const expiresAt = now + sessionMaxMs;
    const maxMinLabel = Math.max(1, Math.round(sessionMaxMs / 60000));
    const priestName = getPriestDisplayName();
    const sessionKey = `cf_${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

    const greeting =
      `† Nhân danh Cha và Con và Thánh Thần. Amen.\n` +
      `Bình an của Chúa ở cùng con. ${priestName} đang lắng nghe con đây. ` +
      `Nơi Bục Xưng Tội này hoàn toàn ẩn danh 100% trước cộng đoàn — con hãy an tâm mở lòng thú nhận những lỗi lầm, yếu đuối hay điều đang đè nặng lương tâm con nhé.\n` +
      `(⏱️ Thời gian tối đa mỗi lượt là ${maxMinLabel} phút để tránh làm anh chị em bên ngoài chờ lâu).`;

    activeSession = {
      sessionKey,
      playerId: candidate.playerId,
      socketId: candidate.socketId,
      nickname: candidate.nickname,
      gender: candidate.gender,
      ipHash: candidate.ipHash || '',
      startedAt: now,
      expiresAt,
      maxDurationMs: sessionMaxMs,
      lastActivityAt: now,
      lastConfessionMsgAt: 0,
      inFlightTurn: false,
      absolvedAt: null,
      warnedTimeLimit: false,
      warnedIdle: false,
      hasConfessed: false,
      dbPersisted: false,
      penance: null,
      penanceCompleted: false,
      status: 'active',
      confessionTexts: [],
      priestAdvices: [],
      transcript: [
        {
          id: `m_${now}_greet`,
          sender: 'priest',
          senderLabel: `✟ ${priestName}`,
          text: greeting,
          voiceRole: 'priest',
          spokenText: formatConfessionalTextForSpeech(greeting),
          at: now
        }
      ]
    };

    const priestStyle = (state.settings && state.settings.massPriestVoiceStyle) || 'warm_baritone';
    prewarmDialogueTurns(
      [{ role: 'priest', text: formatConfessionalTextForSpeech(greeting) }],
      priestStyle
    );

    // Exact hard 5-minute timer: automatically exits unfinished penitent & admits next in queue
    activeHardLimitTimer = setTimeout(() => {
      if (activeSession && activeSession.sessionKey === sessionKey) {
        releaseActiveSession('max_time_expired').catch(() => {});
      }
    }, sessionMaxMs);
    if (typeof activeHardLimitTimer.unref === 'function') {
      activeHardLimitTimer.unref();
    }

    // Mask player inside the confessional booth in server player state (preserve frozen publicShadow)
    const p = state.players.get(candidate.playerId);
    if (p && !p.isBot) {
      capturePlayerPublicShadowIfNeeded(p);
      p.pewSeat = null;
      p.kneelSlot = null;
      p.inConfessionalQueue = false;
      p.inConfessional = true;
    }

    if (typeof pushRecentEvent === 'function') {
      pushRecentEvent(
        'confession',
        `🙏 [Tòa Giải Tội - Ẩn danh] ${candidate.nickname} đã bước vào Bục Xưng Tội (tối đa ${maxMinLabel}p)`
      );
    }

    broadcastStateUpdates();

    if (candidate.socketId) {
      io.to(candidate.socketId).emit('confessional:sessionStarted', {
        fromQueue,
        session: buildClientSessionPayload(activeSession)
      });
    }
  }

  function advanceQueueIfPossible() {
    if (activeSession) return;
    if (isMassActive()) {
      broadcastStateUpdates();
      return;
    }
    while (queue.length > 0) {
      const next = queue.shift();
      const livePlayer = state.players.get(next.playerId);
      if (livePlayer && !livePlayer.isBot && livePlayer.socketId) {
        next.socketId = livePlayer.socketId;
        next.nickname = livePlayer.nickname;
        next.gender = livePlayer.gender;
        startSessionForCandidate(next, { fromQueue: true });
        return;
      }
    }
    broadcastStateUpdates();
  }

  async function releaseActiveSession(reason = 'left') {
    if (!activeSession) return null;
    clearHardLimitTimer();
    const finished = activeSession;
    activeSession = null;

    const p = state.players.get(finished.playerId);
    let exitSpot = BOOTH_WORLD_INFO.exitStandSpot;
    if (p && !p.isBot) {
      // Restore player silently to their pre-confession nave shadow spot WITHOUT
      // broadcasting a deanonymizing church:playerMoved packet at booth-release time.
      exitSpot = clearPlayerConfessionalMask(p);
    }

    if (reason === 'max_time_expired' && !finished.penanceCompleted && finished.hasConfessed) {
      const now = Date.now();
      finished.priestAdvices.push('[Hết thời gian 5 phút — hệ thống tự động kết thúc lượt để nhường bục]');
      finished.transcript.push({
        id: `m_${now}_timeout`,
        sender: 'priest',
        senderLabel: `✟ ${getPriestDisplayName()}`,
        text: '⏱️ Đã hết 5 phút của lượt xưng tội, Cha xin tạm khép lại để nhường lượt cho anh chị em đang chờ bên ngoài. Khi nào sẵn sàng con có thể vào lại nhé. Bình an của Chúa ở cùng con!',
        at: now
      });
    } else if (reason === 'idle_timeout' && !finished.penanceCompleted && finished.hasConfessed) {
      const now = Date.now();
      finished.priestAdvices.push('[Không tương tác quá hạn — hệ thống tự động nhường bục cho người kế tiếp]');
      finished.transcript.push({
        id: `m_${now}_idle`,
        sender: 'priest',
        senderLabel: `✟ ${getPriestDisplayName()}`,
        text: '⏳ Do lâu chưa thấy con phản hồi trong lúc bên ngoài có người đang chờ, Cha xin tạm khép lại lượt này nhé. Bình an của Chúa ở cùng con!',
        at: now
      });
    } else if (reason === 'mass_started' && !finished.penanceCompleted && finished.hasConfessed) {
      const now = Date.now();
      finished.priestAdvices.push('[Thánh Lễ bắt đầu — tạm ngưng giải tội để Cha lên Cung Thánh dâng Lễ]');
      finished.transcript.push({
        id: `m_${now}_mass_started`,
        sender: 'priest',
        senderLabel: `✟ ${getPriestDisplayName()}`,
        text: '🔔 Đã đến giờ cử hành Thánh Lễ! Cha cần lên Cung Thánh dâng Lễ cùng cộng đoàn nên xin tạm khép lại lượt xưng tội tại đây. Mời con cùng hiệp thông tham dự Thánh Lễ và quay lại Bục Xưng Tội sau khi tan Lễ nhé. Bình an của Chúa ở cùng con!',
        at: now
      });
    }

    const finalStatus = finished.penanceCompleted ? 'absolved' : 'left';
    await persistSessionToDb(finished, finalStatus);

    if (finished.socketId) {
      io.to(finished.socketId).emit('confessional:ended', {
        reason,
        absolved: finished.penanceCompleted,
        exitSpot,
        notice: reason === 'mass_started' ? MASS_CONFESSION_BLOCKED_MSG : undefined
      });
    }

    if (
      typeof pushRecentEvent === 'function' &&
      (finished.hasConfessed || reason === 'max_time_expired' || reason === 'mass_started')
    ) {
      let logText = `🚪 [Tòa Giải Tội] ${finished.nickname} đã bước ra khỏi Bục Xưng Tội`;
      if (finished.penanceCompleted) {
        logText = `✨ [Tòa Giải Tội] ${finished.nickname} đã đọc kinh sám hối & lãnh ơn xá giải`;
      } else if (reason === 'max_time_expired') {
        logText = `⏱️ [Tòa Giải Tội] ${finished.nickname} đã hết 5 phút xưng tội và tự động bị đưa ra khỏi bục`;
      } else if (reason === 'mass_started') {
        logText = `⛪ [Tòa Giải Tội] ${finished.nickname} tạm rời Bục Xưng Tội để tham dự Thánh Lễ`;
      }
      pushRecentEvent('confession', logText);
    }

    advanceQueueIfPossible();
    return finished;
  }

  // 1. Player clicks the 3D Confessional Booth or HUD button to confess / join queue
  function enterOrQueue(player, { socketId, ipHash = '' } = {}) {
    if (!player || player.isBot) {
      return { ok: false, error: 'Vui lòng bước vào Nhà Thờ trước khi vào Bục Xưng Tội.' };
    }
    if (player.isEphemeralNoCookie) {
      return {
        ok: false,
        code: 'BROWSER_COOKIE_REQUIRED',
        error: 'Trình duyệt của bạn cần bật Cookie phiên hợp lệ để tham gia hàng chờ Tòa Giải Tội.'
      };
    }

    // Forbidden while Holy Mass is in progress (Priest is celebrating Mass on the Sanctuary)
    if (isMassActive()) {
      return {
        ok: false,
        code: 'MASS_ACTIVE',
        error: MASS_CONFESSION_BLOCKED_MSG
      };
    }

    // Already inside the booth! Re-sync active session modal
    if (activeSession && activeSession.playerId === player.playerId) {
      activeSession.socketId = socketId || player.socketId;
      activeSession.lastActivityAt = Date.now();
      return {
        ok: true,
        status: 'active',
        position: 0,
        queueCount: queue.length,
        session: buildClientSessionPayload(activeSession)
      };
    }

    // Already waiting in the queue! Return current queue ticket
    const existingIdx = queue.findIndex((q) => q.playerId === player.playerId);
    if (existingIdx !== -1) {
      queue[existingIdx].socketId = socketId || player.socketId;
      queue[existingIdx].nickname = player.nickname;
      return {
        ok: true,
        status: 'queued',
        position: existingIdx + 1,
        queueCount: queue.length,
        queueSpot: getQueueSpotCoords(existingIdx)
      };
    }

    const cleanIpHash = String(ipHash || '').trim();
    if (cleanIpHash) {
      const ipInActive =
        activeSession &&
        activeSession.ipHash === cleanIpHash &&
        activeSession.playerId !== player.playerId;
      const ipInQueue = queue.some(
        (q) => q.ipHash === cleanIpHash && q.playerId !== player.playerId
      );
      if (ipInActive || ipInQueue) {
        return {
          ok: false,
          code: 'IP_SLOT_LIMIT',
          error:
            'Mỗi kết nối mạng chỉ có thể giữ 1 lượt tại Tòa Giải Tội cùng lúc. Xin vui lòng chờ lượt hiện tại hoàn tất nhé.'
        };
      }
    }

    // Booth is free -> enter immediately!
    if (!activeSession) {
      startSessionForCandidate(
        {
          playerId: player.playerId,
          socketId: socketId || player.socketId,
          nickname: player.nickname,
          gender: player.gender,
          ipHash: cleanIpHash
        },
        { fromQueue: false }
      );
      return {
        ok: true,
        status: 'active',
        position: 0,
        queueCount: queue.length,
        session: buildClientSessionPayload(activeSession)
      };
    }

    if (player.isEphemeralNoCookie) {
      return {
        ok: false,
        code: 'COOKIE_REQUIRED',
        error:
          'Vui lòng mở Nhà Thờ trực tiếp trên trình duyệt web (bật Cookie) để xếp hàng vào Tòa Giải Tội.'
      };
    }

    // Booth is occupied -> enqueue strictly in FIFO order!
    if (queue.length >= 25) {
      return {
        ok: false,
        error: 'Hàng chờ Tòa Giải Tội hiện đang quá đông, xin bạn quay lại sau ít phút nhé.'
      };
    }

    capturePlayerPublicShadowIfNeeded(player);
    player.pewSeat = null;
    player.kneelSlot = null;
    player.inConfessionalQueue = true;

    const qEntry = {
      playerId: player.playerId,
      socketId: socketId || player.socketId,
      nickname: player.nickname,
      gender: player.gender,
      ipHash: cleanIpHash,
      joinedAt: Date.now()
    };
    queue.push(qEntry);
    const pos = queue.length;

    if (typeof pushRecentEvent === 'function') {
      pushRecentEvent(
        'confession',
        `⏳ [Hàng chờ Xưng Tội #${pos}] ${player.nickname} đang xếp hàng chờ vào Bục Xưng Tội`
      );
    }

    broadcastStateUpdates();

    return {
      ok: true,
      status: 'queued',
      position: pos,
      queueCount: queue.length,
      queueSpot: getQueueSpotCoords(pos - 1)
    };
  }

  // 2. Player submits a private confession message inside the booth
  async function handleConfessionMessage(playerId, rawMessage = '') {
    if (isMassActive()) {
      if (activeSession && activeSession.playerId === playerId) {
        await releaseActiveSession('mass_started');
      }
      return {
        ok: false,
        code: 'MASS_ACTIVE',
        error: MASS_CONFESSION_BLOCKED_MSG
      };
    }
    if (!activeSession || activeSession.playerId !== playerId) {
      return { ok: false, error: 'Hiện chưa đến lượt bạn trong Bục Xưng Tội.' };
    }
    if (activeSession.inFlightTurn) {
      return {
        ok: false,
        error: 'Cha đang lắng nghe lời vừa rồi của con, xin chờ giây lát nhé.'
      };
    }

    const clean = String(rawMessage || '')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F<>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 600);

    if (clean.length < 2) {
      return { ok: false, error: 'Con hãy viết đôi lời tâm sự hoặc điều muốn xưng tội nhé.' };
    }

    const now = Date.now();
    if (
      activeSession.lastConfessionMsgAt &&
      now - activeSession.lastConfessionMsgAt < effectiveTurnCooldownMs
    ) {
      return { ok: false, error: 'Con hãy bình tâm chia sẻ từng lời một nhé.' };
    }
    if (activeSession.confessionTexts.length >= effectiveMaxTurns && !looksLikePrayerRecitation(clean)) {
      return {
        ok: false,
        error:
          'Con đã giãi bày đầy đủ tâm tình. Hãy thành tâm đọc Kinh Sám Hối Cha đã giao để lãnh Phép Xá Giải nhé.'
      };
    }

    const currentSession = activeSession;
    currentSession.inFlightTurn = true;
    try {
      currentSession.lastConfessionMsgAt = now;
      currentSession.lastActivityAt = now;
      currentSession.warnedIdle = false;

      const penitentTurn = {
        id: `m_${now}_p`,
        sender: 'penitent',
        senderLabel: '🙏 Con (Ẩn danh)',
        text: clean,
        at: now
      };
      currentSession.transcript.push(penitentTurn);
      trimTranscriptInPlace(currentSession);

      // Check if player typed the penance prayer itself after confessing!
      if (
        currentSession.hasConfessed &&
        currentSession.penance &&
        !currentSession.penanceCompleted &&
        looksLikePrayerRecitation(clean)
      ) {
        currentSession.inFlightTurn = false;
        return await completePenance(playerId, { alreadyAppendedPrayerText: true });
      }

      currentSession.hasConfessed = true;
      currentSession.confessionTexts.push(clean);

      const priestName = getPriestDisplayName();
      const counsel = generatePastoralCounsel(
        clean,
        currentSession.confessionTexts.length,
        priestName
      );

      if (counsel.penance && !currentSession.penanceCompleted) {
        currentSession.penance = counsel.penance;
      }
      currentSession.priestAdvices.push(counsel.adviceText);

      const priestTurn = {
        id: `m_${now + 1}_f`,
        sender: 'priest',
        senderLabel: `✟ ${priestName}`,
        text: counsel.adviceText,
        voiceRole: 'priest',
        spokenText: formatConfessionalTextForSpeech(counsel.adviceText),
        at: now + 1
      };
      currentSession.transcript.push(priestTurn);
      trimTranscriptInPlace(currentSession);

      // Pre-warm assigned Penance Prayer & Priest Absolution in background once per assignment so next click speaks instantly!
      const priestStyle = (state.settings && state.settings.massPriestVoiceStyle) || 'warm_baritone';
      const prewarmList = [];
      if (
        currentSession.penance &&
        currentSession.penance.prayerText &&
        currentSession.prewarmedPenanceId !== currentSession.penance.id
      ) {
        currentSession.prewarmedPenanceId = currentSession.penance.id;
        prewarmList.push({
          role: currentSession.gender === 'female' ? 'penitent_female' : 'penitent_male',
          text: formatConfessionalTextForSpeech(currentSession.penance.prayerText)
        });
      }
      if (!currentSession.absolutionPrewarmed) {
        currentSession.absolutionPrewarmed = true;
        prewarmList.push({
          role: 'priest',
          text: formatConfessionalTextForSpeech(
            `Thiên Chúa là Cha hay thương xót, đã nhờ sự chết và sống lại của Con Chúa mà giao hòa thế gian với Chúa, và ban Thánh Thần để tha tội. Xin Chúa dùng tác vụ của Hội Thánh mà ban cho con ơn tha thứ và bình an. Cha tha tội cho con, nhân danh Cha và Con và Thánh Thần. Amen. Tội con đã được tha, tâm hồn con nay đã thanh sạch và nhẹ nhàng. Con hãy ra về bình an và sống trong tình yêu của Chúa nhé!`
          )
        });
      }
      if (prewarmList.length > 0) {
        prewarmDialogueTurns(prewarmList, priestStyle);
      }

      await persistSessionToDb(currentSession, 'active');
      if (hasAdminListeners()) {
        io.to('admins').emit('admin:confessionalLive', getAdminLiveState());
      }

      return {
        ok: true,
        penitentTurn,
        priestTurn,
        penance: currentSession.penance,
        penanceCompleted: currentSession.penanceCompleted,
        session: buildClientSessionPayload(currentSession)
      };
    } finally {
      currentSession.inFlightTurn = false;
    }
  }

  // 3. Player recites the assigned Penance Prayer to receive Absolution
  async function completePenance(playerId, { alreadyAppendedPrayerText = false } = {}) {
    if (isMassActive()) {
      if (activeSession && activeSession.playerId === playerId) {
        await releaseActiveSession('mass_started');
      }
      return {
        ok: false,
        code: 'MASS_ACTIVE',
        error: MASS_CONFESSION_BLOCKED_MSG
      };
    }
    if (!activeSession || activeSession.playerId !== playerId) {
      return { ok: false, error: 'Phiên xưng tội không còn hiệu lực.' };
    }
    if (!activeSession.hasConfessed || !activeSession.penance) {
      return {
        ok: false,
        error: 'Con hãy mở lòng chia sẻ điều muốn xưng tội cùng Cha trước khi đọc kinh đền tội nhé.'
      };
    }
    if (activeSession.penanceCompleted) {
      return {
        ok: true,
        alreadyCompleted: true,
        session: buildClientSessionPayload(activeSession)
      };
    }

    const now = Date.now();
    activeSession.lastActivityAt = now;
    activeSession.warnedIdle = false;
    activeSession.penanceCompleted = true;
    activeSession.absolvedAt = now;
    activeSession.status = 'absolved';

    let prayerTurn = null;
    if (!alreadyAppendedPrayerText) {
      const prayerRole = activeSession.gender === 'female' ? 'penitent_female' : 'penitent_male';
      prayerTurn = {
        id: `m_${now}_pray`,
        sender: 'penitent',
        senderLabel: `📿 Con đọc ${activeSession.penance.title}`,
        text: `🙏 "${activeSession.penance.prayerText}"`,
        isPrayer: true,
        voiceRole: prayerRole,
        spokenText: formatConfessionalTextForSpeech(activeSession.penance.prayerText),
        at: now
      };
      activeSession.transcript.push(prayerTurn);
    }

    const priestName = getPriestDisplayName();
    const absolutionText =
      `† Thiên Chúa là Cha hay thương xót, đã nhờ sự chết và sống lại của Con Chúa mà giao hòa thế gian với Chúa, và ban Thánh Thần để tha tội. Xin Chúa dùng tác vụ của Hội Thánh mà ban cho con ơn tha thứ và bình an.\n\n` +
      `✨ Cha tha tội cho con, nhân danh Cha và Con và Thánh Thần. Amen.\n\n` +
      `Tội con đã được tha, tâm hồn con nay đã thanh sạch và nhẹ nhàng. Con hãy ra về bình an và sống trong tình yêu của Chúa nhé!`;

    const absolutionTurn = {
      id: `m_${now + 2}_abs`,
      sender: 'priest',
      senderLabel: `✟ ${priestName} (Phép Xá Giải)`,
      text: absolutionText,
      isAbsolution: true,
      voiceRole: 'priest',
      spokenText: formatConfessionalTextForSpeech(absolutionText),
      at: now + 2
    };
    activeSession.transcript.push(absolutionTurn);
    activeSession.priestAdvices.push('[Phép Xá Giải] Cha tha tội cho con, hãy ra về bình an.');

    await persistSessionToDb(activeSession, 'absolved');
    io.to('admins').emit('admin:confessionalLive', getAdminLiveState());

    return {
      ok: true,
      prayerTurn,
      absolutionTurn,
      queueWaitingOutside: queue.length,
      session: buildClientSessionPayload(activeSession)
    };
  }

  // 4. Player leaves booth or leaves queue voluntarily
  async function leaveBoothOrQueue(playerId, reason = 'manual_leave') {
    if (!playerId) return { ok: true };

    if (activeSession && activeSession.playerId === playerId) {
      await releaseActiveSession(reason);
      return { ok: true, wasActive: true };
    }

    const qIdx = queue.findIndex((q) => q.playerId === playerId);
    if (qIdx !== -1) {
      const [removed] = queue.splice(qIdx, 1);
      const qp = state.players.get(playerId);
      let exitSpot = null;
      if (qp && !qp.isBot) {
        exitSpot = clearPlayerConfessionalMask(qp);
      }
      if (removed && removed.socketId) {
        io.to(removed.socketId).emit('confessional:ticket', {
          status: 'idle',
          position: 0,
          queueCount: queue.length,
          exitSpot
        });
      }
      broadcastStateUpdates();
      return { ok: true, wasQueued: true, exitSpot };
    }

    return { ok: true };
  }

  // 5. Reconnect socket rebinding so micro-Wi-Fi drops don't kick player out of booth/queue
  function onPlayerSocketUpdated(player) {
    if (!player) return;
    if (activeSession && activeSession.playerId === player.playerId) {
      activeSession.socketId = player.socketId;
      activeSession.nickname = player.nickname;
      if (player.socketId) {
        io.to(player.socketId).emit('confessional:sessionStarted', {
          fromQueue: false,
          isResume: true,
          session: buildClientSessionPayload(activeSession)
        });
      }
      io.to('admins').emit('admin:confessionalLive', getAdminLiveState());
      return;
    }

    const qIdx = queue.findIndex((q) => q.playerId === player.playerId);
    if (qIdx !== -1) {
      queue[qIdx].socketId = player.socketId;
      queue[qIdx].nickname = player.nickname;
      if (player.socketId) {
        io.to(player.socketId).emit('confessional:ticket', {
          status: 'queued',
          position: qIdx + 1,
          queueCount: queue.length,
          queueSpot: getQueueSpotCoords(qIdx)
        });
      }
      io.to('admins').emit('admin:confessionalLive', getAdminLiveState());
    }
  }

  // 6. Admin emergency force-release if a session ever needs resetting
  async function forceReleaseByAdmin() {
    if (!activeSession) return { ok: true, released: false };
    await releaseActiveSession('admin_released');
    return { ok: true, released: true };
  }

  // 6b. Holy Mass lifecycle hooks: suspend confession & drain queue when Mass begins; reopen when Mass ends
  async function onMassStarted() {
    const queuedItems = queue.splice(0, queue.length);
    for (const item of queuedItems) {
      if (!item) continue;
      const qp = state.players.get(item.playerId);
      let exitSpot = null;
      if (qp && !qp.isBot) {
        exitSpot = clearPlayerConfessionalMask(qp);
      }
      if (item.socketId) {
        io.to(item.socketId).emit('confessional:ticket', {
          status: 'idle',
          position: 0,
          queueCount: 0,
          exitSpot,
          reason: 'mass_started',
          notice: MASS_CONFESSION_BLOCKED_MSG
        });
      }
    }

    if (activeSession) {
      await releaseActiveSession('mass_started');
    } else {
      broadcastStateUpdates();
    }
  }

  function onMassEnded() {
    broadcastStateUpdates();
  }

  /**
   * Purges in-memory buffers of an active confession session when Admin deletes
   * a specific confession record (`sessionKey`) or clears all confession logs (`all: true`),
   * rotating `sessionKey` so exiting the booth later can never resurrect deleted confessions.
   */
  function purgeSessionMemory({ sessionKey = '', all = false } = {}) {
    if (!activeSession) return false;
    const matches =
      all === true || (Boolean(sessionKey) && activeSession.sessionKey === String(sessionKey));
    if (!matches) return false;

    const now = Date.now();
    activeSession.sessionKey = `cf_${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    activeSession.confessionTexts = [];
    activeSession.priestAdvices = [];
    activeSession.transcript = activeSession.transcript.slice(0, 1);
    activeSession.hasConfessed = false;
    activeSession.dbPersisted = false;

    if (hasAdminListeners()) {
      io.to('admins').emit('admin:confessionalLive', getAdminLiveState());
    }
    return true;
  }

  /**
   * Verifies that `playerId` currently holds the active Confessional Booth session
   * and that `rawText` matches an actual spoken turn in `activeSession.transcript`
   * or one of the canonical `PENANCE_PRAYERS`.
   */
  function isAllowedConfessionalSpeech(playerId, rawText = '') {
    if (!activeSession || !playerId || activeSession.playerId !== playerId) {
      return false;
    }
    const candidateClean = normalizeCatholicVietnameseForTts(
      formatConfessionalTextForSpeech(rawText)
    );
    const candidateDirect = normalizeCatholicVietnameseForTts(rawText);
    if (!candidateClean && !candidateDirect) return false;

    for (const turn of activeSession.transcript) {
      if (!turn || (turn.sender !== 'priest' && !turn.isPrayer)) continue;
      const tSpoken = normalizeCatholicVietnameseForTts(
        turn.spokenText || formatConfessionalTextForSpeech(turn.text || '')
      );
      if (tSpoken && (tSpoken === candidateClean || tSpoken === candidateDirect)) {
        return true;
      }
    }

    for (const p of Object.values(PENANCE_PRAYERS)) {
      const pSpoken = normalizeCatholicVietnameseForTts(
        formatConfessionalTextForSpeech((p && p.prayerText) || '')
      );
      if (pSpoken && (pSpoken === candidateClean || pSpoken === candidateDirect)) {
        return true;
      }
    }

    return false;
  }

  // 7. Hard 5-minute session watchdog + inactivity guard + 1-minute remaining reminder + post-absolution queue handoff
  const watchdogTimer = setInterval(() => {
    if (!activeSession) return;
    const now = Date.now();
    const hasQueueWaiting = queue.length > 0;
    const remainingMs = getSessionRemainingMs(activeSession, now);

    // Hard 5-minute cap: auto-exit immediately if session expired and still unfinished/inside
    if (remainingMs <= 0) {
      releaseActiveSession('max_time_expired').catch(() => {});
      return;
    }

    // After absolution: if others are waiting outside, gently step out after 25s
    if (activeSession.penanceCompleted && activeSession.absolvedAt && hasQueueWaiting) {
      if (now - activeSession.absolvedAt >= 25000) {
        releaseActiveSession('completed_auto_exit').catch(() => {});
        return;
      }
    }

    // Inactivity protection: auto-release silent/AFK booth holders so queue can never be stalled
    const idleElapsedMs = Math.max(0, now - (activeSession.lastActivityAt || activeSession.startedAt || now));
    if (!activeSession.penanceCompleted) {
      if (idleElapsedMs >= effectiveIdleTimeoutMs && (!activeSession.hasConfessed || hasQueueWaiting)) {
        releaseActiveSession('idle_timeout').catch(() => {});
        return;
      }
      if (idleElapsedMs >= effectiveIdleWarnMs && !activeSession.warnedIdle) {
        activeSession.warnedIdle = true;
        const priestName = getPriestDisplayName();
        const idleText =
          '🙏 Con ơi, Cha vẫn đang lắng nghe con đây. Nếu con đã sẵn sàng, hãy chia sẻ cùng Cha hoặc đọc Kinh Sám Hối để nhường lượt cho anh chị em đang chờ bên ngoài nhé.';
        const idleTurn = {
          id: `m_${now}_idlewarn`,
          sender: 'priest',
          senderLabel: `✟ ${priestName}`,
          text: idleText,
          voiceRole: 'priest',
          spokenText: formatConfessionalTextForSpeech(idleText),
          at: now
        };
        activeSession.transcript.push(idleTurn);
        trimTranscriptInPlace(activeSession);
        if (activeSession.socketId) {
          io.to(activeSession.socketId).emit('confessional:priestReminder', {
            turn: idleTurn
          });
        }
      }
    }

    // Gentle 1-minute warning before the 5-minute hard limit expires
    const warnThresholdMs = Math.min(60000, Math.floor(sessionMaxMs * 0.2));
    if (remainingMs <= warnThresholdMs && !activeSession.warnedTimeLimit && !activeSession.penanceCompleted) {
      activeSession.warnedTimeLimit = true;
      const warnSec = Math.max(1, Math.round(remainingMs / 1000));
      const timeLabel = warnSec >= 60 ? `${Math.round(warnSec / 60)} phút` : `${warnSec} giây`;
      const priestName = getPriestDisplayName();
      const reminderText =
        `⏳ Con ơi, thời gian xưng tội mỗi lượt là 5 phút (còn khoảng ${timeLabel} nữa là hết giờ) để tránh làm anh chị em bên ngoài phải chờ lâu. ` +
        (activeSession.penance
          ? 'Con hãy thành tâm đọc Kinh Sám Hối Cha đã giao để lãnh ơn xá giải trước khi hết giờ nhé 🙏'
          : 'Con hãy tranh thủ thưa điều cần xưng tội và đọc kinh sám hối trước khi hết giờ nhé 🙏');

      const warnTurn = {
        id: `m_${now}_timewarn`,
        sender: 'priest',
        senderLabel: `✟ ${priestName}`,
        text: reminderText,
        voiceRole: 'priest',
        spokenText: formatConfessionalTextForSpeech(reminderText),
        at: now
      };
      activeSession.transcript.push(warnTurn);
      if (activeSession.socketId) {
        io.to(activeSession.socketId).emit('confessional:priestReminder', {
          turn: warnTurn
        });
      }
    }

    if (now - lastAdminTickAt >= 5000) {
      lastAdminTickAt = now;
      if (hasAdminListeners()) {
        io.to('admins').emit('admin:confessionalLive', getAdminLiveState());
      }
    }
  }, effectiveWatchdogTickMs);

  if (typeof watchdogTimer.unref === 'function') {
    watchdogTimer.unref();
  }

  function stop() {
    isStopped = true;
    clearHardLimitTimer();
    clearInterval(watchdogTimer);
  }

  return {
    BOOTH_WORLD_INFO,
    PENANCE_PRAYERS,
    DEFAULT_MAX_CONFESSION_MS,
    MASS_CONFESSION_BLOCKED_MSG,
    getQueueSpotCoords,
    getPublicState,
    getAdminLiveState,
    enterOrQueue,
    handleConfessionMessage,
    completePenance,
    leaveBoothOrQueue,
    onPlayerRemoved: (playerId) => leaveBoothOrQueue(playerId, 'player_disconnected'),
    onPlayerSocketUpdated,
    forceReleaseByAdmin,
    onMassStarted,
    onMassEnded,
    purgeSessionMemory,
    isAllowedConfessionalSpeech,
    stop
  };
}

module.exports = {
  BOOTH_WORLD_INFO,
  PENANCE_PRAYERS,
  DEFAULT_MAX_CONFESSION_MS,
  MASS_CONFESSION_BLOCKED_MSG,
  getQueueSpotCoords,
  generatePastoralCounsel,
  createConfessionalManager
};
