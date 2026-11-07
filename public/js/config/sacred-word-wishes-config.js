/**
 * @fileoverview Configuration data for:
 *  1. "Hái Lộc Thánh Lời Chúa" (24 Catholic Bible Verse Cards across 6 themes)
 *  2. "Cây Thông Nguyện Ước Hang Đá Bêlem" (5 3D Wish Ornament styles & quick wish templates)
 *  3. "Bình Nước Thánh & Giếng Rửa Tội" (Holy Water Sign of the Cross & Baptismal Promises Renewal)
 *
 * Every `spokenText` field is pre-registered in `src/config/sacred-word-wishes-data.js`
 * so `GET /api/tts` synthesizes natural Vietnamese liturgical speech with immutable caching.
 */

export const SACRED_WORD_THEMES = [
  { id: 'all', label: 'Ngẫu nhiên (Mọi chủ đề)', shortLabel: 'Tất cả', icon: '✨' },
  { id: 'peace', label: 'Bình an & Cậy trông', shortLabel: 'Bình an', icon: '🕊️' },
  { id: 'family', label: 'Gia đình & Tình yêu', shortLabel: 'Gia đình', icon: '🏡' },
  { id: 'healing', label: 'Chữa lành & Nâng đỡ', shortLabel: 'Chữa lành', icon: '💖' },
  { id: 'wisdom', label: 'Khôn ngoan & Công việc', shortLabel: 'Khôn ngoan', icon: '🧭' },
  { id: 'mission', label: 'Bác ái & Phục vụ', shortLabel: 'Bác ái', icon: '🌾' },
  { id: 'season', label: 'Hồng ân Giáng Sinh & Năm Mới', shortLabel: 'Hồng ân', icon: '🌟' }
];

export const SACRED_WORD_CARDS = [
  // 1. Bình an & Cậy trông (peace)
  {
    id: 'peace_1',
    theme: 'peace',
    themeLabel: 'Bình an & Cậy trông',
    icon: '🕊️',
    title: 'Bình An Của Thầy',
    reference: 'Gioan 14, 27',
    verse: 'Thầy để lại bình an cho anh em, Thầy ban cho anh em bình an của Thầy. Lòng anh em đừng xao xuyến cũng đừng sợ hãi.',
    reflection: 'Giữa những lo toan bộn bề, Chúa mời gọi bạn đặt trọn niềm tín thác nơi Người và giữ tâm hồn tĩnh lặng.',
    blessing: 'Nguyện xin bình an sâu thẳm của Chúa Kitô luôn ngự trị trong tâm hồn và mái ấm của bạn.',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Gioan, chương 14, câu 27. Thầy để lại bình an cho anh em, Thầy ban cho anh em bình an của Thầy. Lòng anh em đừng xao xuyến cũng đừng sợ hãi. Suy niệm: Giữa những lo toan bộn bề, Chúa mời gọi bạn đặt trọn niềm tín thác nơi Người và giữ tâm hồn tĩnh lặng.'
  },
  {
    id: 'peace_2',
    theme: 'peace',
    themeLabel: 'Bình an & Cậy trông',
    icon: '🕊️',
    title: 'Chúa Là Mục Tử Nhân Lành',
    reference: 'Thánh Vịnh 23, 1–4',
    verse: 'Chúa là mục tử chăn dắt tôi, tôi chẳng thiếu thốn gì. Dù bước đi trong thung lũng tối tăm, tôi cũng chẳng sợ gì, vì có Chúa ở cùng.',
    reflection: 'Hãy vững tâm bước tới, vì bàn tay quan phòng của Chúa luôn dẫn dắt và chở che bạn trên mọi nẻo đường.',
    blessing: 'Xin Chúa dẫn bạn tới đồng cỏ xanh tươi và suối nước bình an trong mọi ngày suốt đời.',
    spokenText: 'Lộc Thánh Lời Chúa. Thánh Vịnh 23, câu 1 đến câu 4. Chúa là mục tử chăn dắt tôi, tôi chẳng thiếu thốn gì. Dù bước đi trong thung lũng tối tăm, tôi cũng chẳng sợ gì, vì có Chúa ở cùng. Suy niệm: Hãy vững tâm bước tới, vì bàn tay quan phòng của Chúa luôn dẫn dắt và chở che bạn trên mọi nẻo đường.'
  },
  {
    id: 'peace_3',
    theme: 'peace',
    themeLabel: 'Bình an & Cậy trông',
    icon: '🕊️',
    title: 'Đừng Sợ, Vì Ta Ở Với Ngươi',
    reference: 'Isaia 41, 10',
    verse: 'Đừng sợ, vì Ta ở với ngươi; đừng hoảng hốt, vì Ta là Thiên Chúa của ngươi. Ta sẽ ban sức mạnh và nâng đỡ ngươi.',
    reflection: 'Khi bạn cảm thấy yếu đuối hay cô đơn, hãy nhớ rằng chính Thiên Chúa đang nắm lấy tay bạn.',
    blessing: 'Xin cánh tay công chính của Thiên Chúa luôn là điểm tựa vững chắc cho bạn trước mọi thử thách.',
    spokenText: 'Lộc Thánh Lời Chúa. Sách Tiên tri Isaia, chương 41, câu 10. Đừng sợ, vì Ta ở với ngươi; đừng hoảng hốt, vì Ta là Thiên Chúa của ngươi. Ta sẽ ban sức mạnh và nâng đỡ ngươi. Suy niệm: Khi bạn cảm thấy yếu đuối hay cô đơn, hãy nhớ rằng chính Thiên Chúa đang nắm lấy tay bạn.'
  },
  {
    id: 'peace_4',
    theme: 'peace',
    themeLabel: 'Bình an & Cậy trông',
    icon: '🕊️',
    title: 'Hãy Đến Cùng Trái Tim Chúa',
    reference: 'Mátthêu 11, 28',
    verse: 'Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng tôi, tôi sẽ cho nghỉ ngơi bồi dưỡng.',
    reflection: 'Hãy trao dâng những mỏi mệt trong công việc và cuộc sống cho Trái Tim hiền hậu của Chúa Giêsu.',
    blessing: 'Nguyện xin Chúa ban cho bạn giấc ngủ an lành và nguồn sức sống mới tràn đầy hy vọng.',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Mátthêu, chương 11, câu 28. Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng tôi, tôi sẽ cho nghỉ ngơi bồi dưỡng. Suy niệm: Hãy trao dâng những mỏi mệt trong công việc và cuộc sống cho Trái Tim hiền hậu của Chúa Giêsu.'
  },

  // 2. Gia đình & Tình yêu (family)
  {
    id: 'family_1',
    theme: 'family',
    themeLabel: 'Gia đình & Tình yêu',
    icon: '🏡',
    title: 'Bài Ca Đức Mến',
    reference: '1 Côrintô 13, 4–7',
    verse: 'Đức mến thì nhẫn nhục, hiền hậu, không ghen tương, không nóng giận, không nuôi hận thù; đức mến tha thứ tất cả, tin tưởng tất cả, hy vọng tất cả và chịu đựng tất cả.',
    reflection: 'Tình yêu chân thật trong gia đình được xây dựng từ những cử chỉ bao dung, lắng nghe và nhẫn nại mỗi ngày.',
    blessing: 'Xin Thánh Gia Thất chúc lành cho gia đình bạn luôn ngập tràn tiếng cười và sự hiệp nhất.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư thứ nhất gửi tín hữu Côrintô, chương 13, câu 4 đến câu 7. Đức mến thì nhẫn nhục, hiền hậu, không ghen tương, không nóng giận, không nuôi hận thù; đức mến tha thứ tất cả, tin tưởng tất cả, hy vọng tất cả và chịu đựng tất cả. Suy niệm: Tình yêu chân thật trong gia đình được xây dựng từ những cử chỉ bao dung, lắng nghe và nhẫn nại mỗi ngày.'
  },
  {
    id: 'family_2',
    theme: 'family',
    themeLabel: 'Gia đình & Tình yêu',
    icon: '🏡',
    title: 'Mối Dây Liên Kết Tuyệt Hảo',
    reference: 'Côlôxê 3, 14–15',
    verse: 'Trên hết mọi sự, anh em hãy có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Xin cho bình an của Đức Kitô ngự trị trong lòng anh em.',
    reflection: 'Một lời nói dịu dàng và sự cảm thông hôm nay sẽ thắp sáng hơi ấm bình an cho mái ấm của bạn.',
    blessing: 'Xin tình yêu Đức Kitô gắn kết mọi thành viên trong gia đình bạn bền chặt muôn đời.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư gửi tín hữu Côlôxê, chương 3, câu 14 đến câu 15. Trên hết mọi sự, anh em hãy có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Xin cho bình an của Đức Kitô ngự trị trong lòng anh em. Suy niệm: Một lời nói dịu dàng và sự cảm thông hôm nay sẽ thắp sáng hơi ấm bình an cho mái ấm của bạn.'
  },
  {
    id: 'family_3',
    theme: 'family',
    themeLabel: 'Gia đình & Tình yêu',
    icon: '🏡',
    title: 'Gia Đình Phụng Sự Chúa',
    reference: 'Giôsuê 24, 15',
    verse: 'Phần tôi và gia đình tôi, chúng tôi nguyện một lòng phụng sự Đức Chúa.',
    reflection: 'Gia đình cùng nhau cầu nguyện là gia đình luôn đứng vững trước mọi sóng gió cuộc đời.',
    blessing: 'Nguyện xin Đức Mẹ Maria và Thánh Cả Giuse luôn gìn giữ tổ ấm của bạn trong ân nghĩa Chúa.',
    spokenText: 'Lộc Thánh Lời Chúa. Sách Giôsuê, chương 24, câu 15. Phần tôi và gia đình tôi, chúng tôi nguyện một lòng phụng sự Đức Chúa. Suy niệm: Gia đình cùng nhau cầu nguyện là gia đình luôn đứng vững trước mọi sóng gió cuộc đời.'
  },
  {
    id: 'family_4',
    theme: 'family',
    themeLabel: 'Gia đình & Tình yêu',
    icon: '🏡',
    title: 'Phúc Lộc Gia Đình Kính Chúa',
    reference: 'Thánh Vịnh 128, 1–3',
    verse: 'Phúc thay bạn nào kính sợ Chúa, ăn ở theo đường lối của Người! Công khó tay bạn làm, bạn được an hưởng, bạn thật là có phúc, mọi sự đều tốt lành.',
    reflection: 'Xin Chúa chúc lành cho từng bữa cơm chung và từng giọt mồ hôi lao động của gia đình bạn.',
    blessing: 'Xin hồng ân sức khỏe, thuận hòa và bình an tuôn đổ trên cha mẹ, ông bà và con cháu.',
    spokenText: 'Lộc Thánh Lời Chúa. Thánh Vịnh 128, câu 1 đến câu 3. Phúc thay bạn nào kính sợ Chúa, ăn ở theo đường lối của Người! Công khó tay bạn làm, bạn được an hưởng, bạn thật là có phúc, mọi sự đều tốt lành. Suy niệm: Xin Chúa chúc lành cho từng bữa cơm chung và từng giọt mồ hôi lao động của gia đình bạn.'
  },

  // 3. Chữa lành & Nâng đỡ (healing)
  {
    id: 'healing_1',
    theme: 'healing',
    themeLabel: 'Chữa lành & Nâng đỡ',
    icon: '💖',
    title: 'Đấng Chữa Lành Cõi Lòng',
    reference: 'Thánh Vịnh 147, 3',
    verse: 'Chính Người chữa lành những cõi lòng tan vỡ, và băng bó mọi vết thương của họ.',
    reflection: 'Không có nỗi đau nào bị lãng quên trước mặt Chúa; ân sủng của Người đang âm thầm xoa dịu tâm hồn bạn.',
    blessing: 'Nguyện xin Chúa Giêsu Thánh Thể đặt tay chữa lành mọi tổn thương thể xác và tâm hồn bạn.',
    spokenText: 'Lộc Thánh Lời Chúa. Thánh Vịnh 147, câu 3. Chính Người chữa lành những cõi lòng tan vỡ, và băng bó mọi vết thương của họ. Suy niệm: Không có nỗi đau nào bị lãng quên trước mặt Chúa; ân sủng của Người đang âm thầm xoa dịu tâm hồn bạn.'
  },
  {
    id: 'healing_2',
    theme: 'healing',
    themeLabel: 'Chữa lành & Nâng đỡ',
    icon: '💖',
    title: 'Ơn Của Thầy Đã Đủ Cho Con',
    reference: '2 Côrintô 12, 9',
    verse: 'Ơn của Thầy đã đủ cho anh, vì sức mạnh của Thầy được biểu lộ trọn vẹn trong sự yếu đuối.',
    reflection: 'Những giới hạn và thử thách hiện tại chính là nơi quyền năng và hồng ân Thiên Chúa tỏa sáng rõ nét nhất.',
    blessing: 'Xin Chúa ban cho bạn nghị lực phi thường và niềm vui nội tâm ngay giữa những gian nan.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư thứ hai gửi tín hữu Côrintô, chương 12, câu 9. Ơn của Thầy đã đủ cho anh, vì sức mạnh của Thầy được biểu lộ trọn vẹn trong sự yếu đuối. Suy niệm: Những giới hạn và thử thách hiện tại chính là nơi quyền năng và hồng ân Thiên Chúa tỏa sáng rõ nét nhất.'
  },
  {
    id: 'healing_3',
    theme: 'healing',
    themeLabel: 'Chữa lành & Nâng đỡ',
    icon: '💖',
    title: 'Tương Lai Đầy Hy Vọng',
    reference: 'Giêrêmia 29, 11',
    verse: 'Chính Ta biết các kế hoạch Ta định làm cho các ngươi: kế hoạch thịnh vượng và bình an, để ban cho các ngươi một tương lai đầy hy vọng.',
    reflection: 'Đừng nản lòng vì một cánh cửa khép lại; Chúa đang mở ra cho bạn một hành trình mới tốt đẹp hơn.',
    blessing: 'Xin ánh sáng hy vọng của Chúa Phục Sinh dẫn đưa bạn bước sang trang mới đầy hồng ân.',
    spokenText: 'Lộc Thánh Lời Chúa. Sách Tiên tri Giêrêmia, chương 29, câu 11. Chính Ta biết các kế hoạch Ta định làm cho các ngươi: kế hoạch thịnh vượng và bình an, để ban cho các ngươi một tương lai đầy hy vọng. Suy niệm: Đừng nản lòng vì một cánh cửa khép lại; Chúa đang mở ra cho bạn một hành trình mới tốt đẹp hơn.'
  },
  {
    id: 'healing_4',
    theme: 'healing',
    themeLabel: 'Chữa lành & Nâng đỡ',
    icon: '💖',
    title: 'Trút Mọi Âu Lo Cho Chúa',
    reference: '1 Phêrô 5, 7',
    verse: 'Mọi nỗi âu lo của anh em, hãy trút cả cho Người, vì Người luôn chăm sóc anh em.',
    reflection: 'Đêm nay hãy ngủ thật bình an và giao phó những điều vượt quá sức mình cho Lòng Chúa Thương Xót.',
    blessing: 'Nguyện xin Lòng Thương Xót Chúa bao phủ, chở che và giải gỡ mọi ưu phiền nơi bạn.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư thứ nhất của Thánh Phêrô, chương 5, câu 7. Mọi nỗi âu lo của anh em, hãy trút cả cho Người, vì Người luôn chăm sóc anh em. Suy niệm: Đêm nay hãy ngủ thật bình an và giao phó những điều vượt quá sức mình cho Lòng Chúa Thương Xót.'
  },

  // 4. Khôn ngoan & Công việc (wisdom)
  {
    id: 'wisdom_1',
    theme: 'wisdom',
    themeLabel: 'Khôn ngoan & Công việc',
    icon: '🧭',
    title: 'Ký Thác Việc Làm Cho Chúa',
    reference: 'Châm Ngôn 16, 3',
    verse: 'Hãy ký thác việc bạn làm cho Đức Chúa, dự tính của bạn ắt sẽ thành công.',
    reflection: 'Khởi đầu ngày mới và mọi công việc bằng lời cầu nguyện sẽ mang lại sự sáng suốt và bình tâm.',
    blessing: 'Xin Chúa chúc lành cho công việc, học tập và những dự định thiện lành của bạn được hanh thông.',
    spokenText: 'Lộc Thánh Lời Chúa. Sách Châm Ngôn, chương 16, câu 3. Hãy ký thác việc bạn làm cho Đức Chúa, dự tính của bạn ắt sẽ thành công. Suy niệm: Khởi đầu ngày mới và mọi công việc bằng lời cầu nguyện sẽ mang lại sự sáng suốt và bình tâm.'
  },
  {
    id: 'wisdom_2',
    theme: 'wisdom',
    themeLabel: 'Khôn ngoan & Công việc',
    icon: '🧭',
    title: 'Ngọn Đèn Soi Bước Chân',
    reference: 'Thánh Vịnh 119, 105',
    verse: 'Lời Chúa là ngọn đèn soi cho con bước, là ánh sáng chỉ đường cho con đi.',
    reflection: 'Trước những quyết định quan trọng, hãy tìm kiếm sự ngay thẳng, chân thật và khôn ngoan từ Lời Chúa.',
    blessing: 'Xin Chúa Thánh Thần ban ơn minh mẫn để bạn luôn chọn lựa điều đúng đắn và sinh ích lợi.',
    spokenText: 'Lộc Thánh Lời Chúa. Thánh Vịnh 119, câu 105. Lời Chúa là ngọn đèn soi cho con bước, là ánh sáng chỉ đường cho con đi. Suy niệm: Trước những quyết định quan trọng, hãy tìm kiếm sự ngay thẳng, chân thật và khôn ngoan từ Lời Chúa.'
  },
  {
    id: 'wisdom_3',
    theme: 'wisdom',
    themeLabel: 'Khôn ngoan & Công việc',
    icon: '🧭',
    title: 'Ơn Khôn Ngoan Từ Trời Cao',
    reference: 'Giacôbê 1, 5',
    verse: 'Nếu ai trong anh em thiếu đức khôn ngoan, thì hãy cầu xin Thiên Chúa, Đấng ban phát rộng rãi cho mọi người.',
    reflection: 'Xin Chúa Thánh Thần soi sáng trí khôn để bạn làm việc hiệu quả, liêm chính và sáng tạo.',
    blessing: 'Nguyện xin bảy ơn Chúa Thánh Thần luôn đồng hành trong từng suy nghĩ và quyết định của bạn.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư của Thánh Giacôbê, chương 1, câu 5. Nếu ai trong anh em thiếu đức khôn ngoan, thì hãy cầu xin Thiên Chúa, Đấng ban phát rộng rãi cho mọi người. Suy niệm: Xin Chúa Thánh Thần soi sáng trí khôn để bạn làm việc hiệu quả, liêm chính và sáng tạo.'
  },
  {
    id: 'wisdom_4',
    theme: 'wisdom',
    themeLabel: 'Khôn ngoan & Công việc',
    icon: '🧭',
    title: 'Sức Mạnh Trong Đấng Cứu Độ',
    reference: 'Philípphê 4, 13',
    verse: 'Tôi có thể làm được mọi sự trong Đấng ban sức mạnh cho tôi.',
    reflection: 'Kiên trì từng bước nhỏ với lòng cậy trông vào Chúa, bạn sẽ vượt qua mọi khó khăn trong học tập và sự nghiệp.',
    blessing: 'Xin Chúa ban cho bạn lòng nhiệt huyết, sự bền bỉ và thành quả xứng đáng với công khó.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư gửi tín hữu Philípphê, chương 4, câu 13. Tôi có thể làm được mọi sự trong Đấng ban sức mạnh cho tôi. Suy niệm: Kiên trì từng bước nhỏ với lòng cậy trông vào Chúa, bạn sẽ vượt qua mọi khó khăn trong học tập và sự nghiệp.'
  },

  // 5. Bác ái & Phục vụ (mission)
  {
    id: 'mission_1',
    theme: 'mission',
    themeLabel: 'Bác ái & Phục vụ',
    icon: '🌾',
    title: 'Muối Đất Và Ánh Sáng Trần Gian',
    reference: 'Mátthêu 5, 16',
    verse: 'Ánh sáng của anh em phải chiếu giãi trước mặt thiên hạ, để họ thấy những công việc tốt đẹp anh em làm mà tôn vinh Cha của anh em.',
    reflection: 'Mỗi việc lành âm thầm bạn làm hôm nay đều là một ngọn nến thắp sáng thế giới.',
    blessing: 'Xin Chúa biến đời sống của bạn thành chứng nhân rạng ngời của niềm vui và lòng nhân ái.',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Mátthêu, chương 5, câu 16. Ánh sáng của anh em phải chiếu giãi trước mặt thiên hạ, để họ thấy những công việc tốt đẹp anh em làm mà tôn vinh Cha của anh em. Suy niệm: Mỗi việc lành âm thầm bạn làm hôm nay đều là một ngọn nến thắp sáng thế giới.'
  },
  {
    id: 'mission_2',
    theme: 'mission',
    themeLabel: 'Bác ái & Phục vụ',
    icon: '🌾',
    title: 'Niềm Vui Quảng Đại Trao Ban',
    reference: 'Luca 6, 38',
    verse: 'Anh em hãy cho, thì sẽ được Thiên Chúa cho lại. Người sẽ đong cho anh em đấu đủ lượng, đã dằn, đã lắc và đầy tràn.',
    reflection: 'Cho đi một nụ cười, một lời khích lệ hay sự sẻ chia sẽ nhân lên niềm vui gấp bội trong tâm hồn bạn.',
    blessing: 'Nguyện xin Thiên Chúa trả công bội hậu cho tấm lòng quảng đại và nhân hậu của bạn.',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Luca, chương 6, câu 38. Anh em hãy cho, thì sẽ được Thiên Chúa cho lại. Người sẽ đong cho anh em đấu đủ lượng, đã dằn, đã lắc và đầy tràn. Suy niệm: Cho đi một nụ cười, một lời khích lệ hay sự sẻ chia sẽ nhân lên niềm vui gấp bội trong tâm hồn bạn.'
  },
  {
    id: 'mission_3',
    theme: 'mission',
    themeLabel: 'Bác ái & Phục vụ',
    icon: '🌾',
    title: 'Kiên Trì Gieo Hạt Giống Lành',
    reference: 'Galát 6, 9',
    verse: 'Khi làm việc lành, chúng ta đừng nản chí, vì đến mùa chúng ta sẽ được gặt, nếu không sờn lòng.',
    reflection: 'Hạt giống tử tế bạn gieo xuống hôm nay chắc chắn sẽ trổ sinh hoa trái tốt lành đúng thời điểm của Chúa.',
    blessing: 'Xin Chúa thêm sức mạnh để đôi tay bạn luôn rộng mở nâng đỡ những người kém may mắn.',
    spokenText: 'Lộc Thánh Lời Chúa. Thư gửi tín hữu Galát, chương 6, câu 9. Khi làm việc lành, chúng ta đừng nản chí, vì đến mùa chúng ta sẽ được gặt, nếu không sờn lòng. Suy niệm: Hạt giống tử tế bạn gieo xuống hôm nay chắc chắn sẽ trổ sinh hoa trái tốt lành đúng thời điểm của Chúa.'
  },
  {
    id: 'mission_4',
    theme: 'mission',
    themeLabel: 'Bác ái & Phục vụ',
    icon: '🌾',
    title: 'Giới Răn Yêu Thương Mới',
    reference: 'Gioan 13, 34',
    verse: 'Thầy ban cho anh em một điều răn mới là anh em hãy yêu thương nhau; như Thầy đã yêu thương anh em.',
    reflection: 'Hãy nhìn những người xung quanh bằng ánh mắt nhân hậu của Chúa Giêsu.',
    blessing: 'Xin tình yêu của Chúa Kitô biến mọi cuộc gặp gỡ hôm nay của bạn thành cơ hội trao ban bình an.',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Gioan, chương 13, câu 34. Thầy ban cho anh em một điều răn mới là anh em hãy yêu thương nhau; như Thầy đã yêu thương anh em. Suy niệm: Hãy nhìn những người xung quanh bằng ánh mắt nhân hậu của Chúa Giêsu.'
  },

  // 6. Hồng ân Giáng Sinh & Năm Mới (season)
  {
    id: 'season_1',
    theme: 'season',
    themeLabel: 'Hồng ân Giáng Sinh & Năm Mới',
    icon: '🌟',
    title: 'Vinh Danh Thiên Chúa Trên Trời',
    reference: 'Luca 2, 14',
    verse: 'Vinh danh Thiên Chúa trên trời, bình an dưới thế cho người thiện tâm.',
    reflection: 'Từ máng cỏ Bêlem đơn sơ, Chúa Hài Đồng mang đến cho bạn và gia đình mùa hồng ân bình an và hy vọng mới.',
    blessing: 'Chúc bạn và gia đình một mùa Giáng Sinh an lành, ấm áp trong tình yêu Chúa Hài Đồng!',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Luca, chương 2, câu 14. Vinh danh Thiên Chúa trên trời, bình an dưới thế cho người thiện tâm. Suy niệm: Từ máng cỏ Bêlem đơn sơ, Chúa Hài Đồng mang đến cho bạn và gia đình mùa hồng ân bình an và hy vọng mới.'
  },
  {
    id: 'season_2',
    theme: 'season',
    themeLabel: 'Hồng ân Giáng Sinh & Năm Mới',
    icon: '🌟',
    title: 'Lời Chúc Lành Đầu Năm Mới',
    reference: 'Dân Số 6, 24–26',
    verse: 'Nguyện Đức Chúa chúc lành và gìn giữ bạn! Nguyện Đức Chúa tươi nét mặt nhìn đến bạn, ban ân sủng và bình an cho bạn!',
    reflection: 'Phép lành của Thiên Chúa luôn đồng hành cùng bạn trong suốt hành trình năm mới.',
    blessing: 'Nguyện xin Ba Ngôi Thiên Chúa ban cho bạn năm mới tràn đầy phúc lộc, sức khỏe và bình an.',
    spokenText: 'Lộc Thánh Lời Chúa. Sách Dân Số, chương 6, câu 24 đến câu 26. Nguyện Đức Chúa chúc lành và gìn giữ bạn! Nguyện Đức Chúa tươi nét mặt nhìn đến bạn, ban ân sủng và bình an cho bạn! Suy niệm: Phép lành của Thiên Chúa luôn đồng hành cùng bạn trong suốt hành trình năm mới.'
  },
  {
    id: 'season_3',
    theme: 'season',
    themeLabel: 'Hồng ân Giáng Sinh & Năm Mới',
    icon: '🌟',
    title: 'Ngôi Lời Đã Làm Người',
    reference: 'Gioan 1, 14',
    verse: 'Ngôi Lời đã trở nên người phàm và cư ngụ giữa chúng ta. Chúng tôi đã được nhìn thấy vinh quang của Người, tràn đầy ân sủng và sự thật.',
    reflection: 'Thiên Chúa không ở xa vời; Người đang hiện diện ngay giữa đời sống hằng ngày của bạn.',
    blessing: 'Xin Đấng Emmanuel — Thiên Chúa ở cùng chúng ta — luôn đồng bước cùng gia đình bạn.',
    spokenText: 'Lộc Thánh Lời Chúa. Tin Mừng theo Thánh Gioan, chương 1, câu 14. Ngôi Lời đã trở nên người phàm và cư ngụ giữa chúng ta. Chúng tôi đã được nhìn thấy vinh quang của Người, tràn đầy ân sủng và sự thật. Suy niệm: Thiên Chúa không ở xa vời; Người đang hiện diện ngay giữa đời sống hằng ngày của bạn.'
  },
  {
    id: 'season_4',
    theme: 'season',
    themeLabel: 'Hồng ân Giáng Sinh & Năm Mới',
    icon: '🌟',
    title: 'Triều Thiên Muôn Ơn Lành',
    reference: 'Thánh Vịnh 65, 12',
    verse: 'Chúa kết triều thiên cho năm tháng bằng muôn ơn lành của Ngài, những lối Ngài đi qua đều tràn trề phú túc.',
    reflection: 'Hãy tạ ơn Chúa về những hồng ân đã qua và hân hoan đón nhận muôn ơn lành mới đang chờ đón.',
    blessing: 'Xin Chúa cho mọi tháng ngày của bạn đều đơm hoa kết trái trong ân sủng và niềm vui.',
    spokenText: 'Lộc Thánh Lời Chúa. Thánh Vịnh 65, câu 12. Chúa kết triều thiên cho năm tháng bằng muôn ơn lành của Ngài, những lối Ngài đi qua đều tràn trề phú túc. Suy niệm: Hãy tạ ơn Chúa về những hồng ân đã qua và hân hoan đón nhận muôn ơn lành mới đang chờ đón.'
  }
];

/**
 * 5 Ornament styles for the Grotto Wish Trees ("Cây Thông Nguyện Ước Hang Đá Bêlem").
 */
export const WISH_ORNAMENT_STYLES = [
  {
    id: 'star_gold',
    label: 'Ngôi Sao Bêlem',
    shortLabel: 'Sao Bêlem',
    icon: '🌟',
    colorHex: 0xffdf72,
    emissiveHex: 0xf59e0b,
    cssColor: '#ffd966'
  },
  {
    id: 'dove_peace',
    label: 'Bồ Câu Bình An',
    shortLabel: 'Bồ Câu',
    icon: '🕊️',
    colorHex: 0x99e6ff,
    emissiveHex: 0x38bdf8,
    cssColor: '#82dcff'
  },
  {
    id: 'heart_love',
    label: 'Trái Tim Bác Ái',
    shortLabel: 'Trái Tim',
    icon: '❤️',
    colorHex: 0xff7597,
    emissiveHex: 0xf43f5e,
    cssColor: '#ff7a99'
  },
  {
    id: 'bell_grace',
    label: 'Chuông Vàng Hồng Ân',
    shortLabel: 'Chuông Vàng',
    icon: '🔔',
    colorHex: 0xffc45c,
    emissiveHex: 0xd97706,
    cssColor: '#ffbe55'
  },
  {
    id: 'rose_marian',
    label: 'Hoa Hồng Đức Mẹ',
    shortLabel: 'Hoa Hồng',
    icon: '🌹',
    colorHex: 0xff9cd8,
    emissiveHex: 0xec4899,
    cssColor: '#ff96d5'
  }
];

/**
 * Quick prayer intention templates for hanging a Wish Star at Hang Đá Bêlem.
 */
export const QUICK_WISH_TEMPLATES = [
  'Xin Chúa Hài Đồng và Đức Mẹ ban ơn bình an, sức khỏe cho cha mẹ và gia đình con.',
  'Xin Chúa Thánh Thần soi sáng cho công việc và học tập của con luôn thuận lợi, bình tâm.',
  'Cầu xin ơn chữa lành và nâng đỡ cho những người đang đau yếu, buồn phiền hay cô đơn.',
  'Tạ ơn Chúa và Mẹ Maria vì muôn hồng ân đã gìn giữ gia đình con suốt thời gian qua.',
  'Xin Ngôi Sao Bêlem dẫn lối cho mọi người con xa quê luôn vững đức tin và bình an.'
];

/**
 * Holy Water Font Blessing & Baptistery Paschal Renewal liturgical rites.
 */
export const HOLY_WATER_BLESSING_RITE = {
  title: 'Chấm Nước Thánh & Làm Dấu Thánh Giá',
  subtitle: 'Bình Nước Thánh Tiền Sảnh — Thanh tẩy tâm hồn & tưởng nhớ Bí tích Rửa Tội',
  prayerText:
    '✝️ Nhân danh Cha và Con và Thánh Thần. Amen. Lạy Chúa, xin dùng Nước Thánh này thanh tẩy tâm hồn con, ban cho con ơn bình an và lòng sốt sắng khi bước vào Nhà Chúa.',
  spokenText:
    'Nhân danh Cha, và Con, và Thánh Thần. Amen. Lạy Chúa, xin dùng Nước Thánh này thanh tẩy tâm hồn con, ban cho con ơn bình an và lòng sốt sắng khi bước vào Nhà Chúa.',
  chatBubble:
    '✝️ Nhân danh Cha và Con và Thánh Thần. Amen! Xin Nước Thánh thanh tẩy tâm hồn con.'
};

export const BAPTISTERY_RENEWAL_RITE = {
  title: 'Lập Lại Lời Hứa Rửa Tội & Đón Ánh Sáng Phục Sinh',
  subtitle: 'Giếng Rửa Tội & Nến Phục Sinh — Sống lại ân sủng làm con cái Ánh Sáng',
  steps: [
    {
      id: 'renounce',
      badge: 'Bước 1 / 3 • Từ Bỏ Sự Dữ',
      prompt:
        'Anh chị em có từ bỏ tội lỗi để sống trong sự tự do của con cái Thiên Chúa, và từ bỏ mọi quyến rũ của sự dữ để không bị tội lỗi chế ngự không?',
      response: 'Thưa, con từ bỏ!',
      spokenText:
        'Anh chị em có từ bỏ tội lỗi để sống trong sự tự do của con cái Thiên Chúa, và từ bỏ mọi quyến rũ của sự dữ để không bị tội lỗi chế ngự không? Thưa, con từ bỏ!'
    },
    {
      id: 'profess',
      badge: 'Bước 2 / 3 • Tuyên Xưng Đức Tin',
      prompt:
        'Anh chị em có tin kính Thiên Chúa là Cha toàn năng, tin kính Đức Giêsu Kitô Con Một Chúa đã chịu khổ hình và sống lại, và tin kính Đức Chúa Thánh Thần cùng Hội Thánh Công Giáo không?',
      response: 'Thưa, con tin!',
      spokenText:
        'Anh chị em có tin kính Thiên Chúa là Cha toàn năng, tin kính Đức Giêsu Kitô Con Một Chúa đã chịu khổ hình và sống lại, và tin kính Đức Chúa Thánh Thần cùng Hội Thánh Công Giáo không? Thưa, con tin!'
    },
    {
      id: 'paschal_light',
      badge: 'Bước 3 / 3 • Đón Nhận Ánh Sáng Phục Sinh',
      prompt:
        'Hãy nhận lấy Ánh Sáng Chúa Kitô từ Nến Phục Sinh. Nguyện xin Nước Hằng Sống và Ánh Sáng Phục Sinh luôn chiếu soi tâm hồn và gia đình anh chị em.',
      response: 'Tạ ơn Chúa! Amen.',
      spokenText:
        'Hãy nhận lấy Ánh Sáng Chúa Kitô từ Nến Phục Sinh. Nguyện xin Nước Hằng Sống và Ánh Sáng Phục Sinh luôn chiếu soi tâm hồn và gia đình anh chị em. Tạ ơn Chúa! Amen.'
    }
  ]
};

/**
 * Resolves an ornament style descriptor by `id`, falling back to `star_gold`.
 *
 * @param {string} ornamentId - Ornament style ID
 * @returns {object} Ornament style descriptor
 */
export function getWishOrnamentStyle(ornamentId) {
  return (
    WISH_ORNAMENT_STYLES.find((s) => s.id === ornamentId) || WISH_ORNAMENT_STYLES[0]
  );
}
