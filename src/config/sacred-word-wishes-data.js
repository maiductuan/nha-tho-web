/**
 * Static Catholic Scripture Draw ("Hái Lộc Lời Chúa"), Grotto Wish Tree presets,
 * and Holy Water / Baptistery Renewal spoken corpus registered in the server-side
 * public Neural TTS allowlist (`tts-routes.js`).
 *
 * @module src/config/sacred-word-wishes-data
 */
'use strict';

/**
 * Spoken texts for the 24 Sacred Word Scripture Cards ("Lộc Thánh Lời Chúa").
 */
const SACRED_WORD_SPOKEN_TEXTS = [
  // 1. Bình an & Cậy trông (peace)
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Gioan, chương 14, câu 27. Thầy để lại bình an cho anh em, Thầy ban cho anh em bình an của Thầy. Lòng anh em đừng xao xuyến cũng đừng sợ hãi. Suy niệm: Giữa những lo toan bộn bề, Chúa mời gọi bạn đặt trọn niềm tín thác nơi Người và giữ tâm hồn tĩnh lặng.',
  'Lộc Thánh Lời Chúa. Thánh Vịnh 23, câu 1 đến câu 4. Chúa là mục tử chăn dắt tôi, tôi chẳng thiếu thốn gì. Dù bước đi trong thung lũng tối tăm, tôi cũng chẳng sợ gì, vì có Chúa ở cùng. Suy niệm: Hãy vững tâm bước tới, vì bàn tay quan phòng của Chúa luôn dẫn dắt và chở che bạn trên mọi nẻo đường.',
  'Lộc Thánh Lời Chúa. Sách Tiên tri Isaia, chương 41, câu 10. Đừng sợ, vì Ta ở với ngươi; đừng hoảng hốt, vì Ta là Thiên Chúa của ngươi. Ta sẽ ban sức mạnh và nâng đỡ ngươi. Suy niệm: Khi bạn cảm thấy yếu đuối hay cô đơn, hãy nhớ rằng chính Thiên Chúa đang nắm lấy tay bạn.',
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Mátthêu, chương 11, câu 28. Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng tôi, tôi sẽ cho nghỉ ngơi bồi dưỡng. Suy niệm: Hãy trao dâng những mỏi mệt trong công việc và cuộc sống cho Trái Tim hiền hậu của Chúa Giêsu.',

  // 2. Gia đình & Tình yêu (family)
  'Lộc Thánh Lời Chúa. Thư thứ nhất gửi tín hữu Côrintô, chương 13, câu 4 đến câu 7. Đức mến thì nhẫn nhục, hiền hậu, không ghen tương, không nóng giận, không nuôi hận thù; đức mến tha thứ tất cả, tin tưởng tất cả, hy vọng tất cả và chịu đựng tất cả. Suy niệm: Tình yêu chân thật trong gia đình được xây dựng từ những cử chỉ bao dung, lắng nghe và nhẫn nại mỗi ngày.',
  'Lộc Thánh Lời Chúa. Thư gửi tín hữu Côlôxê, chương 3, câu 14 đến câu 15. Trên hết mọi sự, anh em hãy có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Xin cho bình an của Đức Kitô ngự trị trong lòng anh em. Suy niệm: Một lời nói dịu dàng và sự cảm thông hôm nay sẽ thắp sáng hơi ấm bình an cho mái ấm của bạn.',
  'Lộc Thánh Lời Chúa. Sách Giôsuê, chương 24, câu 15. Phần tôi và gia đình tôi, chúng tôi nguyện một lòng phụng sự Đức Chúa. Suy niệm: Gia đình cùng nhau cầu nguyện là gia đình luôn đứng vững trước mọi sóng gió cuộc đời.',
  'Lộc Thánh Lời Chúa. Thánh Vịnh 128, câu 1 đến câu 3. Phúc thay bạn nào kính sợ Chúa, ăn ở theo đường lối của Người! Công khó tay bạn làm, bạn được an hưởng, bạn thật là có phúc, mọi sự đều tốt lành. Suy niệm: Xin Chúa chúc lành cho từng bữa cơm chung và từng giọt mồ hôi lao động của gia đình bạn.',

  // 3. Chữa lành & Nâng đỡ (healing)
  'Lộc Thánh Lời Chúa. Thánh Vịnh 147, câu 3. Chính Người chữa lành những cõi lòng tan vỡ, và băng bó mọi vết thương của họ. Suy niệm: Không có nỗi đau nào bị lãng quên trước mặt Chúa; ân sủng của Người đang âm thầm xoa dịu tâm hồn bạn.',
  'Lộc Thánh Lời Chúa. Thư thứ hai gửi tín hữu Côrintô, chương 12, câu 9. Ơn của Thầy đã đủ cho anh, vì sức mạnh của Thầy được biểu lộ trọn vẹn trong sự yếu đuối. Suy niệm: Những giới hạn và thử thách hiện tại chính là nơi quyền năng và hồng ân Thiên Chúa tỏa sáng rõ nét nhất.',
  'Lộc Thánh Lời Chúa. Sách Tiên tri Giêrêmia, chương 29, câu 11. Chính Ta biết các kế hoạch Ta định làm cho các ngươi: kế hoạch thịnh vượng và bình an, để ban cho các ngươi một tương lai đầy hy vọng. Suy niệm: Đừng nản lòng vì một cánh cửa khép lại; Chúa đang mở ra cho bạn một hành trình mới tốt đẹp hơn.',
  'Lộc Thánh Lời Chúa. Thư thứ nhất của Thánh Phêrô, chương 5, câu 7. Mọi nỗi âu lo của anh em, hãy trút cả cho Người, vì Người luôn chăm sóc anh em. Suy niệm: Đêm nay hãy ngủ thật bình an và giao phó những điều vượt quá sức mình cho Lòng Chúa Thương Xót.',

  // 4. Khôn ngoan & Công việc (wisdom)
  'Lộc Thánh Lời Chúa. Sách Châm Ngôn, chương 16, câu 3. Hãy ký thác việc bạn làm cho Đức Chúa, dự tính của bạn ắt sẽ thành công. Suy niệm: Khởi đầu ngày mới và mọi công việc bằng lời cầu nguyện sẽ mang lại sự sáng suốt và bình tâm.',
  'Lộc Thánh Lời Chúa. Thánh Vịnh 119, câu 105. Lời Chúa là ngọn đèn soi cho con bước, là ánh sáng chỉ đường cho con đi. Suy niệm: Trước những quyết định quan trọng, hãy tìm kiếm sự ngay thẳng, chân thật và khôn ngoan từ Lời Chúa.',
  'Lộc Thánh Lời Chúa. Thư của Thánh Giacôbê, chương 1, câu 5. Nếu ai trong anh em thiếu đức khôn ngoan, thì hãy cầu xin Thiên Chúa, Đấng ban phát rộng rãi cho mọi người. Suy niệm: Xin Chúa Thánh Thần soi sáng trí khôn để bạn làm việc hiệu quả, liêm chính và sáng tạo.',
  'Lộc Thánh Lời Chúa. Thư gửi tín hữu Philípphê, chương 4, câu 13. Tôi có thể làm được mọi sự trong Đấng ban sức mạnh cho tôi. Suy niệm: Kiên trì từng bước nhỏ với lòng cậy trông vào Chúa, bạn sẽ vượt qua mọi khó khăn trong học tập và sự nghiệp.',

  // 5. Bác ái & Phục vụ (mission)
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Mátthêu, chương 5, câu 16. Ánh sáng của anh em phải chiếu giãi trước mặt thiên hạ, để họ thấy những công việc tốt đẹp anh em làm mà tôn vinh Cha của anh em. Suy niệm: Mỗi việc lành âm thầm bạn làm hôm nay đều là một ngọn nến thắp sáng thế giới.',
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Luca, chương 6, câu 38. Anh em hãy cho, thì sẽ được Thiên Chúa cho lại. Người sẽ đong cho anh em đấu đủ lượng, đã dằn, đã lắc và đầy tràn. Suy niệm: Cho đi một nụ cười, một lời khích lệ hay sự sẻ chia sẽ nhân lên niềm vui gấp bội trong tâm hồn bạn.',
  'Lộc Thánh Lời Chúa. Thư gửi tín hữu Galát, chương 6, câu 9. Khi làm việc lành, chúng ta đừng nản chí, vì đến mùa chúng ta sẽ được gặt, nếu không sờn lòng. Suy niệm: Hạt giống tử tế bạn gieo xuống hôm nay chắc chắn sẽ trổ sinh hoa trái tốt lành đúng thời điểm của Chúa.',
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Gioan, chương 13, câu 34. Thầy ban cho anh em một điều răn mới là anh em hãy yêu thương nhau; như Thầy đã yêu thương anh em. Suy niệm: Hãy nhìn những người xung quanh bằng ánh mắt nhân hậu của Chúa Giêsu.',

  // 6. Hồng ân Giáng Sinh & Năm Mới (season)
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Luca, chương 2, câu 14. Vinh danh Thiên Chúa trên trời, bình an dưới thế cho người thiện tâm. Suy niệm: Từ máng cỏ Bêlem đơn sơ, Chúa Hài Đồng mang đến cho bạn và gia đình mùa hồng ân bình an và hy vọng mới.',
  'Lộc Thánh Lời Chúa. Sách Dân Số, chương 6, câu 24 đến câu 26. Nguyện Đức Chúa chúc lành và gìn giữ bạn! Nguyện Đức Chúa tươi nét mặt nhìn đến bạn, ban ân sủng và bình an cho bạn! Suy niệm: Phép lành của Thiên Chúa luôn đồng hành cùng bạn trong suốt hành trình năm mới.',
  'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Gioan, chương 1, câu 14. Ngôi Lời đã trở nên người phàm và cư ngụ giữa chúng ta. Chúng tôi đã được nhìn thấy vinh quang của Người, tràn đầy ân sủng và sự thật. Suy niệm: Thiên Chúa không ở xa vời; Người đang hiện diện ngay giữa đời sống hằng ngày của bạn.',
  'Lộc Thánh Lời Chúa. Thánh Vịnh 65, câu 12. Chúa kết triều thiên cho năm tháng bằng muôn ơn lành của Ngài, những lối Ngài đi qua đều tràn trề phú túc. Suy niệm: Hãy tạ ơn Chúa về những hồng ân đã qua và hân hoan đón nhận muôn ơn lành mới đang chờ đón.'
];

/**
 * Spoken texts for the Holy Water Font Blessing and Baptistery Font & Paschal Candle Renewal.
 */
const HOLY_WATER_AND_BAPTISTERY_SPOKEN_TEXTS = [
  'Nhân danh Cha, và Con, và Thánh Thần. Amen. Lạy Chúa, xin dùng Nước Thánh này thanh tẩy tâm hồn con, ban cho con ơn bình an và lòng sốt sắng khi bước vào Nhà Chúa.',
  'Anh chị em có từ bỏ tội lỗi để sống trong sự tự do của con cái Thiên Chúa, và từ bỏ mọi quyến rũ của sự dữ để không bị tội lỗi chế ngự không? Thưa, con từ bỏ!',
  'Anh chị em có tin kính Thiên Chúa là Cha toàn năng, tin kính Đức Giêsu Kitô Con Một Chúa đã chịu khổ hình và sống lại, và tin kính Đức Chúa Thánh Thần cùng Hội Thánh Công Giáo không? Thưa, con tin!',
  'Hãy nhận lấy Ánh Sáng Chúa Kitô từ Nến Phục Sinh. Nguyện xin Nước Hằng Sống và Ánh Sáng Phục Sinh luôn chiếu soi tâm hồn và gia đình anh chị em. Tạ ơn Chúa! Amen.'
];

/**
 * Default warm starter prayer wishes hung on the Grotto Wish Trees at server boot.
 */
const DEFAULT_GROTTO_WISH_STARS = [
  {
    id: 'wish_seed_1',
    nickname: 'Maria Thu Hà',
    ornament: 'star_gold',
    message: 'Cầu xin Chúa Hài Đồng và Đức Mẹ ban ơn bình an, sức khỏe cho cha mẹ và gia đình con trong năm mới.',
    amenCount: 18,
    treeIndex: 0,
    createdAt: '2026-11-01T08:00:00.000Z'
  },
  {
    id: 'wish_seed_2',
    nickname: 'Giuse Minh Quân',
    ornament: 'dove_peace',
    message: 'Xin Chúa Thánh Thần soi sáng cho công việc của con được thuận lợi và luôn giữ được lòng ngay thẳng.',
    amenCount: 12,
    treeIndex: 1,
    createdAt: '2026-11-01T09:15:00.000Z'
  },
  {
    id: 'wish_seed_3',
    nickname: 'Anna Thanh Thảo',
    ornament: 'heart_love',
    message: 'Nguyện cầu cho những người đang đau yếu, cô đơn tìm thấy niềm an ủi và hy vọng nơi Lòng Chúa Thương Xót.',
    amenCount: 24,
    treeIndex: 2,
    createdAt: '2026-11-01T10:30:00.000Z'
  },
  {
    id: 'wish_seed_4',
    nickname: 'Phêrô Hoàng Nam',
    ornament: 'bell_grace',
    message: 'Tạ ơn Chúa vì muôn hồng ân Chúa đã ban cho gia đình nhỏ của chúng con suốt năm qua. Amen!',
    amenCount: 15,
    treeIndex: 3,
    createdAt: '2026-11-01T11:45:00.000Z'
  },
  {
    id: 'wish_seed_5',
    nickname: 'Têrêsa Khánh Linh',
    ornament: 'rose_marian',
    message: 'Xin Mẹ Maria che chở các em thiếu nhi và giới trẻ luôn sống vui tươi, chăm ngoan và mến Chúa yêu người.',
    amenCount: 21,
    treeIndex: 0,
    createdAt: '2026-11-01T13:00:00.000Z'
  },
  {
    id: 'wish_seed_6',
    nickname: 'Phanxicô Bảo An',
    ornament: 'star_gold',
    message: 'Xin ánh sáng Ngôi Sao Bêlem dẫn lối cho mọi người con xa quê luôn được bình an trên vạn nẻo đường.',
    amenCount: 14,
    treeIndex: 1,
    createdAt: '2026-11-01T14:20:00.000Z'
  }
];

const SACRED_WORD_AND_BAPTISTERY_TTS_CORPUS = [
  ...SACRED_WORD_SPOKEN_TEXTS,
  ...HOLY_WATER_AND_BAPTISTERY_SPOKEN_TEXTS
];

module.exports = {
  SACRED_WORD_SPOKEN_TEXTS,
  HOLY_WATER_AND_BAPTISTERY_SPOKEN_TEXTS,
  DEFAULT_GROTTO_WISH_STARS,
  SACRED_WORD_AND_BAPTISTERY_TTS_CORPUS
};
