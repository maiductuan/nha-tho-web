/**
 * Catholic Prayer Book ("Sổ Tay Kinh Nguyện Công Giáo") Categories & Canonical
 * Vietnamese Prayers for the 3D Cathedral Web Client.
 *
 * Every `spokenText` matches the server-side static TTS allowlist in
 * `src/config/rosary-prayers-data.js` and `src/config/tts-config.js`.
 *
 * @module public/js/config/prayer-book-config
 */

/**
 * Category filter tabs for the Catholic Prayer Book.
 */
export const PRAYER_CATEGORIES = [
  { id: 'all', label: '📖 Tất cả Kinh', icon: '📖' },
  { id: 'co_ban', label: '✟ Kinh Nền Tảng', icon: '✟' },
  { id: 'sang_toi', label: '🕯️ Kinh Sáng • Tối', icon: '🕯️' },
  { id: 'duc_me_giuse', label: '🌹 Đức Mẹ & Giuse', icon: '🌹' },
  { id: 'long_thuong_xot', label: '💛 Thương Xót & Bình An', icon: '💛' }
];

/**
 * Complete catalog of 16 traditional Vietnamese Catholic prayers.
 */
export const PRAYER_BOOK_ITEMS = [
  {
    id: 'kinh_thanh_than',
    category: 'co_ban',
    icon: '🕊️',
    title: 'Kinh Đức Chúa Thánh Thần',
    occasion: 'Đọc đầu giờ cầu nguyện, xin ơn soi sáng tâm hồn',
    voiceRole: 'priest',
    chatIntention: '🕊️ Lạy Đức Chúa Thánh Thần, xin ngự đến soi sáng và ban bình an cho tâm hồn chúng con. Amen.',
    text:
      'Chúng con lạy ơn Đức Chúa Thánh Thần, thiêng liêng sáng láng vô cùng.\n' +
      'Chúng con xin Đức Chúa Thánh Thần xuống đầy lòng chúng con là kẻ tin cậy Đức Chúa Trời, và đốt lửa kính mến Đức Chúa Trời trong lòng chúng con; chúng con xin Đức Chúa Trời cho Đức Chúa Thánh Thần xuống.\n' +
      'Sửa lại mọi sự trong ngoài chúng con.\n' +
      'Chúng con cầu cùng Đức Chúa Trời, xưa đã cho Đức Chúa Thánh Thần xuống soi lòng dạy dỗ các Thánh Tông Đồ, thì rầy chúng con cũng xin Đức Chúa Trời cho Đức Chúa Thánh Thần lại xuống an ủi dạy dỗ chúng con làm những việc lành, vì công nghiệp vô cùng Đức Chúa Giêsu Kitô là Chúa chúng con. Amen.',
    spokenText:
      'Chúng con lạy ơn Đức Chúa Thánh Thần, thiêng liêng sáng láng vô cùng. Chúng con xin Đức Chúa Thánh Thần xuống đầy lòng chúng con là kẻ tin cậy Đức Chúa Trời, và đốt lửa kính mến Đức Chúa Trời trong lòng chúng con; chúng con xin Đức Chúa Trời cho Đức Chúa Thánh Thần xuống. Sửa lại mọi sự trong ngoài chúng con. Chúng con cầu cùng Đức Chúa Trời, xưa đã cho Đức Chúa Thánh Thần xuống soi lòng dạy dỗ các Thánh Tông Đồ, thì rầy chúng con cũng xin Đức Chúa Trời cho Đức Chúa Thánh Thần lại xuống an ủi dạy dỗ chúng con làm những việc lành, vì công nghiệp vô cùng Đức Chúa Giêsu Kitô là Chúa chúng con. Amen.'
  },
  {
    id: 'kinh_lay_cha',
    category: 'co_ban',
    icon: '🙏',
    title: 'Kinh Lạy Cha',
    occasion: 'Lời cầu nguyện chính Chúa Giêsu truyền dạy',
    voiceRole: 'congregation',
    chatIntention: '🙏 Lạy Cha chúng con ở trên trời, xin ban lương thực hằng ngày và tha thứ cho chúng con. Amen.',
    text:
      'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời.\n' +
      'Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con như chúng con cũng tha kẻ có nợ chúng con.\n' +
      'Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ. Amen.',
    spokenText:
      'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ. Amen.'
  },
  {
    id: 'kinh_kinh_mung',
    category: 'co_ban',
    icon: '🌹',
    title: 'Kinh Kính Mừng',
    occasion: 'Lời chào của Sứ Thần Gabrien và Hội Thánh dâng Đức Mẹ Maria',
    voiceRole: 'announcer',
    chatIntention: '🌹 Kính mừng Maria đầy ơn phúc, xin cầu cho chúng con khi nay và trong giờ lâm tử. Amen.',
    text:
      'Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ.\n' +
      'Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen.',
    spokenText:
      'Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ. Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen.'
  },
  {
    id: 'kinh_tin_kinh',
    category: 'co_ban',
    icon: '✟',
    title: 'Kinh Tin Kính Các Thánh Tông Đồ',
    occasion: 'Tuyên xưng Đức Tin Công Giáo Tông Truyền',
    voiceRole: 'priest',
    chatIntention: '✟ Lạy Chúa, con vững tin vào Thiên Chúa Ba Ngôi và Hội Thánh Công Giáo. Amen.',
    text:
      'Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất.\n' +
      'Tôi tin kính Đức Chúa Giêsu Kitô là Con Một Đức Chúa Cha cùng là Chúa chúng tôi; bởi phép Đức Chúa Thánh Thần mà Người xuống thai, sinh bởi Bà Maria đồng trinh; chịu nạn đời quan Phongxiô Philatô, chịu đóng đinh trên cây Thánh Giá, chết và táng xác; xuống ngục tổ tông, ngày thứ ba bởi trong kẻ chết mà sống lại; lên trời ngự bên hữu Đức Chúa Cha phép tắc vô cùng; ngày sau bởi trời lại xuống phán xét kẻ sống và kẻ chết.\n' +
      'Tôi tin kính Đức Chúa Thánh Thần. Tôi tin có Hội Thánh hằng có ở khắp thế này, các thánh thông công. Tôi tin phép tha tội. Tôi tin xác loài người ngày sau sống lại. Tôi tin hằng sống vậy. Amen.',
    spokenText:
      'Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất. Tôi tin kính Đức Chúa Giêsu Kitô là Con Một Đức Chúa Cha cùng là Chúa chúng tôi; bởi phép Đức Chúa Thánh Thần mà Người xuống thai, sinh bởi Bà Maria đồng trinh; chịu nạn đời quan Phongxiô Philatô, chịu đóng đinh trên cây Thánh Giá, chết và táng xác; xuống ngục tổ tông, ngày thứ ba bởi trong kẻ chết mà sống lại; lên trời ngự bên hữu Đức Chúa Cha phép tắc vô cùng; ngày sau bởi trời lại xuống phán xét kẻ sống và kẻ chết. Tôi tin kính Đức Chúa Thánh Thần. Tôi tin có Hội Thánh hằng có ở khắp thế này, các thánh thông công. Tôi tin phép tha tội. Tôi tin xác loài người ngày sau sống lại. Tôi tin hằng sống vậy. Amen.'
  },
  {
    id: 'kinh_sang_danh_fatima',
    category: 'co_ban',
    icon: '✨',
    title: 'Kinh Sáng Danh & Kinh Fatima',
    occasion: 'Tôn vinh Thiên Chúa Ba Ngôi & lời nguyện Đức Mẹ dạy tại Fatima',
    voiceRole: 'priest',
    chatIntention: '✨ Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Amen.',
    text:
      'Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen.\n\n' +
      '📿 Kinh Fatima:\n' +
      'Lạy Chúa Giêsu, xin tha tội cho chúng con, xin cứu chúng con khỏi sa hỏa ngục, xin đem các linh hồn lên Thiên Đàng, nhất là những linh hồn cần đến lòng Chúa thương xót hơn.',
    spokenText:
      'Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen. Lạy Chúa Giêsu, xin tha tội cho chúng con, xin cứu chúng con khỏi sa hỏa ngục, xin đem các linh hồn lên Thiên Đàng, nhất là những linh hồn cần đến lòng Chúa thương xót hơn.'
  },
  {
    id: 'kinh_tin_cay_men',
    category: 'co_ban',
    icon: '🔥',
    title: 'Kinh Tin • Kinh Cậy • Kinh Kính Mến',
    occasion: 'Ba nhân đức đối thần: Đức Tin, Đức Cậy và Đức Mến',
    voiceRole: 'priest',
    chatIntention: '🔥 Lạy Chúa, con tin thật, con trông cậy vững vàng và kính mến Chúa trên hết mọi sự. Amen.',
    text:
      '✟ Kinh Đức Tin:\nLạy Chúa con, con tin thật có một Đức Chúa Trời là Đấng thưởng phạt vô cùng. Con lại tin thật Đức Chúa Trời có Ba Ngôi, mà Ngôi Thứ Hai đã xuống thế làm người, chịu nạn chịu chết mà chuộc tội cho thiên hạ. Bấy nhiêu điều ấy cùng các điều Hội Thánh dạy thì con tin vững vàng, vì Chúa là Đấng thông minh và chân thật vô cùng đã phán truyền cho Hội Thánh. Amen.\n\n' +
      '⚓ Kinh Đức Cậy:\nLạy Chúa con, con trông cậy vững vàng, vì công nghiệp Đức Chúa Giêsu thì Chúa sẽ ban ơn cho con giữ đạo nên ở đời này, cho ngày sau được lên thiên đàng xem thấy mặt Đức Chúa Trời hưởng phúc đời đời, vì Chúa là Đấng phép tắc và lòng lành vô cùng đã phán hứa sự ấy chẳng có lẽ nào sai được. Amen.\n\n' +
      '❤️ Kinh Kính Mến:\nLạy Chúa con, con kính mến Chúa hết lòng hết sức trên hết mọi sự, vì Chúa là Đấng trọn tốt trọn lành vô cùng, lại vì Chúa thì con thương yêu người ta như mình con vậy. Amen.',
    spokenText:
      'Lạy Chúa con, con tin thật có một Đức Chúa Trời là Đấng thưởng phạt vô cùng. Con lại tin thật Đức Chúa Trời có Ba Ngôi, mà Ngôi Thứ Hai đã xuống thế làm người, chịu nạn chịu chết mà chuộc tội cho thiên hạ. Bấy nhiêu điều ấy cùng các điều Hội Thánh dạy thì con tin vững vàng, vì Chúa là Đấng thông minh và chân thật vô cùng đã phán truyền cho Hội Thánh. Amen. Lạy Chúa con, con trông cậy vững vàng, vì công nghiệp Đức Chúa Giêsu thì Chúa sẽ ban ơn cho con giữ đạo nên ở đời này, cho ngày sau được lên thiên đàng xem thấy mặt Đức Chúa Trời hưởng phúc đời đời, vì Chúa là Đấng phép tắc và lòng lành vô cùng đã phán hứa sự ấy chẳng có lẽ nào sai được. Amen. Lạy Chúa con, con kính mến Chúa hết lòng hết sức trên hết mọi sự, vì Chúa là Đấng trọn tốt trọn lành vô cùng, lại vì Chúa thì con thương yêu người ta như mình con vậy. Amen.'
  },
  {
    id: 'kinh_truyen_tin',
    category: 'sang_toi',
    icon: '🔔',
    title: 'Kinh Truyền Tin (Angelus)',
    occasion: 'Đọc khi nghe chuông Nhà Thờ ngân sáng (6h), trưa (12h) và chiều (18h)',
    voiceRole: 'priest',
    chatIntention: '🔔 Này tôi là tôi tá Đức Chúa Trời, tôi xin vâng như lời Thánh Thiên Thần truyền. Amen.',
    text:
      '🔔 Xướng: Đức Chúa Trời sai Thánh Thiên Thần truyền tin cho Rất Thánh Đức Bà Maria.\n' +
      'Đáp: Và Rất Thánh Đức Bà chịu thai bởi phép Đức Chúa Thánh Thần. (1 Kinh Kính Mừng)\n\n' +
      '🔔 Xướng: Này tôi là tôi tá Đức Chúa Trời.\n' +
      'Đáp: Tôi xin vâng như lời Thánh Thiên Thần truyền. (1 Kinh Kính Mừng)\n\n' +
      '🔔 Xướng: Và Ngôi Hai đã xuống thế làm người.\n' +
      'Đáp: Và ở cùng chúng con. (1 Kinh Kính Mừng)\n\n' +
      'Lời nguyện: Lạy Chúa, chúng con xin Chúa ban ơn xuống trong linh hồn chúng con là kẻ đã nhờ lời Thánh Thiên Thần truyền, mà biết thật Đức Chúa Giêsu Kitô là Con Chúa đã xuống thế làm người, thì xin vì công ơn Con Chúa chịu nạn chịu chết trên cây Thánh Giá, cho chúng con ngày sau khi sống lại được đến nơi vinh hiển, cũng vì công nghiệp Chúa Kitô là Chúa chúng con. Amen.',
    spokenText:
      'Đức Chúa Trời sai Thánh Thiên Thần truyền tin cho Rất Thánh Đức Bà Maria. Và Rất Thánh Đức Bà chịu thai bởi phép Đức Chúa Thánh Thần. Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ. Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen. Này tôi là tôi tá Đức Chúa Trời. Tôi xin vâng như lời Thánh Thiên Thần truyền. Và Ngôi Hai đã xuống thế làm người, và ở cùng chúng con. Lạy Rất Thánh Đức Mẹ Chúa Trời, xin cầu cho chúng con, đáng chịu lấy những sự Chúa Kitô đã hứa. Lạy Chúa, chúng con xin Chúa ban ơn xuống trong linh hồn chúng con là kẻ đã nhờ lời Thánh Thiên Thần truyền, mà biết thật Đức Chúa Giêsu Kitô là Con Chúa đã xuống thế làm người, thì xin vì công ơn Con Chúa chịu nạn chịu chết trên cây Thánh Giá, cho chúng con ngày sau khi sống lại được đến nơi vinh hiển, cũng vì công nghiệp Chúa Kitô là Chúa chúng con. Amen.'
  },
  {
    id: 'kinh_dang_ngay',
    category: 'sang_toi',
    icon: '☀️',
    title: 'Kinh Dâng Ngày Buổi Sáng',
    occasion: 'Dâng ngày sống mới, công việc và gia đình cho Chúa mỗi sáng',
    voiceRole: 'priest',
    chatIntention: '☀️ Lạy Chúa Giêsu, con xin dâng Chúa trót cả ngày hôm nay cùng mọi việc lành của con. Amen.',
    text:
      'Lạy Chúa Giêsu, qua Trái Tim Vô Nhiễm Đức Mẹ Maria, con xin dâng Chúa trót cả ngày hôm nay: mọi lời cầu nguyện, việc làm, niềm vui và nỗi khổ của con, để hiệp cùng hy tế Thánh Thể trên khắp thế giới mà tạ ơn Chúa, cầu cho các linh hồn và xin ơn bình an cho gia đình chúng con. Amen.',
    spokenText:
      'Lạy Chúa Giêsu, qua Trái Tim Vô Nhiễm Đức Mẹ Maria, con xin dâng Chúa trót cả ngày hôm nay: mọi lời cầu nguyện, việc làm, niềm vui và nỗi khổ của con, để hiệp cùng hy tế Thánh Thể trên khắp thế giới mà tạ ơn Chúa, cầu cho các linh hồn và xin ơn bình an cho gia đình chúng con. Amen.'
  },
  {
    id: 'kinh_cam_on',
    category: 'sang_toi',
    icon: '🕯️',
    title: 'Kinh Cám Ơn Ban Tối',
    occasion: 'Tạ ơn Thiên Chúa đã gìn giữ hồn xác suốt một ngày qua',
    voiceRole: 'priest',
    chatIntention: '🕯️ Con cám ơn Đức Chúa Trời đã gìn giữ và ban muôn ơn lành cho gia đình con hôm nay. Amen.',
    text:
      'Con cám ơn Đức Chúa Trời là Chúa lòng lành vô cùng, chẳng bỏ con, không để con không đời đời, mà lại sinh ra con, cho con được làm người, cùng hằng gìn giữ con, hằng che chở con, lại cho Ngôi Hai xuống thế làm người, chuộc tội chịu chết trên cây Thánh Giá vì con, lại cho con được đạo thánh Đức Chúa Trời, cùng chịu nhiều ơn nhiều phép Hội Thánh nữa, và đã cho phần xác con ngày hôm nay được mọi sự lành; lại cứu lấy con, kẻo phải chết tươi ăn năn tội chẳng kịp.\n' +
      'Vậy các Thánh ở trên nước Thiên Đàng cám ơn Đức Chúa Trời thế nào, thì con cũng hợp cùng các Thánh mà dâng cho Chúa con cùng cám ơn như vậy. Amen.',
    spokenText:
      'Con cám ơn Đức Chúa Trời là Chúa lòng lành vô cùng, chẳng bỏ con, không để con không đời đời, mà lại sinh ra con, cho con được làm người, cùng hằng gìn giữ con, hằng che chở con, lại cho Ngôi Hai xuống thế làm người, chuộc tội chịu chết trên cây Thánh Giá vì con, lại cho con được đạo thánh Đức Chúa Trời, cùng chịu nhiều ơn nhiều phép Hội Thánh nữa, và đã cho phần xác con ngày hôm nay được mọi sự lành; lại cứu lấy con, kẻo phải chết tươi ăn năn tội chẳng kịp. Vậy các Thánh ở trên nước Thiên Đàng cám ơn Đức Chúa Trời thế nào, thì con cũng hợp cùng các Thánh mà dâng cho Chúa con cùng cám ơn như vậy. Amen.'
  },
  {
    id: 'kinh_an_nan_toi',
    category: 'sang_toi',
    icon: '💜',
    title: 'Kinh Ăn Năn Tội',
    occasion: 'Xét mình tối, thống hối lỗi lầm và chuẩn bị tâm hồn xưng tội',
    voiceRole: 'priest',
    chatIntention: '💜 Lạy Chúa là Đấng trọn tốt trọn lành, xin tha thứ mọi lỗi lầm thiếu sót của con. Amen.',
    text:
      'Lạy Chúa con, Chúa là Đấng trọn tốt trọn lành vô cùng. Chúa đã dựng nên con, và cho Con Chúa ra đời chịu nạn chịu chết vì con, mà con đã cả lòng phản nghịch lỗi nghĩa cùng Chúa, thì con lo buồn đau đớn, cùng chê ghét mọi tội con trên hết mọi sự; con dốc lòng chừa cải, và nhờ ơn Chúa thì con sẽ lánh xa dịp tội cùng làm việc đền tội cho xứng. Amen.',
    spokenText:
      'Lạy Chúa con, Chúa là Đấng trọn tốt trọn lành vô cùng. Chúa đã dựng nên con, và cho Con Chúa ra đời chịu nạn chịu chết vì con, mà con đã cả lòng phản nghịch lỗi nghĩa cùng Chúa, thì con lo buồn đau đớn, cùng chê ghét mọi tội con trên hết mọi sự; con dốc lòng chừa cải, và nhờ ơn Chúa thì con sẽ lánh xa dịp tội cùng làm việc đền tội cho xứng. Amen.'
  },
  {
    id: 'kinh_pho_dang',
    category: 'sang_toi',
    icon: '🌙',
    title: 'Kinh Phó Dâng (Trước Khi Ngủ)',
    occasion: 'Phó thác linh hồn và thân xác trong tay Chúa ban đêm',
    voiceRole: 'priest',
    chatIntention: '🌙 Lạy Chúa, con xin phó dâng linh hồn và xác con ở tay Chúa trong đêm nay. Amen.',
    text:
      'Lạy Chúa, con xin phó dâng linh hồn và xác con ở tay Chúa. Chúa đã phù hộ con ban ngày, thì xin Chúa cũng gìn giữ con ban đêm, kẻo sa phạm tội gì mất lòng Chúa hay là chết tươi ăn năn tội chẳng kịp. Chớ gì sống chết con được giữ một lòng kính mến Chúa luôn. Amen.',
    spokenText:
      'Lạy Chúa, con xin phó dâng linh hồn và xác con ở tay Chúa. Chúa đã phù hộ con ban ngày, thì xin Chúa cũng gìn giữ con ban đêm, kẻo sa phạm tội gì mất lòng Chúa hay là chết tươi ăn năn tội chẳng kịp. Chớ gì sống chết con được giữ một lòng kính mến Chúa luôn. Amen.'
  },
  {
    id: 'kinh_lay_nu_vuong',
    category: 'duc_me_giuse',
    icon: '👑',
    title: 'Kinh Lạy Nữ Vương (Salve Regina)',
    occasion: 'Kinh kết chuỗi Mân Côi, khẩn cầu Mẹ Nhân Lành che chở',
    voiceRole: 'announcer',
    chatIntention: '👑 Lạy Nữ Vương Mẹ nhân lành, xin ghé mắt thương xem và chở che gia đình chúng con. Amen.',
    text:
      'Lạy Nữ Vương, Mẹ nhân lành, làm cho chúng con được sống, được vui, được cậy, thân lạy Mẹ! Chúng con, con cháu E-va ở chốn khách đày kêu đến cùng Bà; chúng con ở nơi khóc lóc than thở kêu khẩn Bà thương.\n' +
      'Hỡi Ôi! Bà là Chúa bầu chúng con, xin ghé mắt thương xem chúng con. Đến sau khỏi đày, xin cho chúng con được thấy Đức Chúa Giêsu con lòng Bà gồm phúc lạ. Ôi khoan thay! Nhân thay! Dịu thay! Thánh Maria trọn đời đồng trinh. Amen.',
    spokenText:
      'Lạy Nữ Vương, Mẹ nhân lành, làm cho chúng con được sống, được vui, được cậy, thân lạy Mẹ! Chúng con, con cháu E-va ở chốn khách đày kêu đến cùng Bà; chúng con ở nơi khóc lóc than thở kêu khẩn Bà thương. Hỡi Ôi! Bà là Chúa bầu chúng con, xin ghé mắt thương xem chúng con. Đến sau khỏi đày, xin cho chúng con được thấy Đức Chúa Giêsu con lòng Bà gồm phúc lạ. Ôi khoan thay! Nhân thay! Dịu thay! Thánh Maria trọn đời đồng trinh. Amen.'
  },
  {
    id: 'kinh_hay_nho',
    category: 'duc_me_giuse',
    icon: '🌹',
    title: 'Kinh Hãy Nhớ (Memorare)',
    occasion: 'Lời cầu khẩn tha thiết dưới chân Đức Mẹ trong cơn thử thách',
    voiceRole: 'announcer',
    chatIntention: '🌹 Lạy Mẹ là Mẹ Chúa Cứu Thế, xin dủ lòng thương và nhậm lời chúng con kêu xin. Amen.',
    text:
      'Lạy Thánh Mẫu Maria nhân từ, xin hãy nhớ xưa nay chưa từng nghe có người nào chạy đến cùng Đức Mẹ, xin bầu chữa cứu giúp mà Đức Mẹ từ bỏ chẳng nhận lời.\n' +
      'Nhân vì sự ấy, con hết lòng trông cậy than van chạy đến sấp mình xuống dưới chân Đức Mẹ là Nữ Đồng Trinh trên hết các kẻ đồng trinh, xin Đức Mẹ đoái đến con là kẻ tội lỗi. Lạy Mẹ là Mẹ Chúa Cứu Thế, xin chớ bỏ lời con kêu xin, một dủ lòng thương và nhậm lời con cùng. Amen.',
    spokenText:
      'Lạy Thánh Mẫu Maria nhân từ, xin hãy nhớ xưa nay chưa từng nghe có người nào chạy đến cùng Đức Mẹ, xin bầu chữa cứu giúp mà Đức Mẹ từ bỏ chẳng nhận lời. Nhân vì sự ấy, con hết lòng trông cậy than van chạy đến sấp mình xuống dưới chân Đức Mẹ là Nữ Đồng Trinh trên hết các kẻ đồng trinh, xin Đức Mẹ đoái đến con là kẻ tội lỗi. Lạy Mẹ là Mẹ Chúa Cứu Thế, xin chớ bỏ lời con kêu xin, một dủ lòng thương và nhậm lời con cùng. Amen.'
  },
  {
    id: 'kinh_trong_cay',
    category: 'duc_me_giuse',
    icon: '🛡️',
    title: 'Kinh Trông Cậy & Các Câu Lạy',
    occasion: 'Kinh phó thác cuối giờ kinh gia đình và Thánh Lễ',
    voiceRole: 'congregation',
    chatIntention: '🛡️ Chúng con trông cậy Rất Thánh Đức Mẹ Chúa Trời, hằng chữa chúng con cho khỏi mọi sự dữ. Amen.',
    text:
      'Chúng con trông cậy Rất Thánh Đức Mẹ Chúa Trời, xin chớ chê, chớ bỏ lời chúng con nguyện trong cơn gian nan thiếu thốn, Đức Nữ Đồng Trinh hiển vinh sáng láng. Hằng chữa chúng con cho khỏi mọi sự dữ. Amen.\n\n' +
      '✟ Lạy Rất Thánh Trái Tim Đức Chúa Giêsu — Thương xót chúng con.\n' +
      '🌹 Lạy Trái Tim cực thanh cực tịnh Rất Thánh Đức Bà Maria — Cầu cho chúng con.\n' +
      '⚜️ Lạy Ông Thánh Giuse là bạn thanh sạch Đức Bà Maria trọn đời đồng trinh — Cầu cho chúng con.',
    spokenText:
      'Chúng con trông cậy Rất Thánh Đức Mẹ Chúa Trời, xin chớ chê, chớ bỏ lời chúng con nguyện trong cơn gian nan thiếu thốn, Đức Nữ Đồng Trinh hiển vinh sáng láng. Hằng chữa chúng con cho khỏi mọi sự dữ. Amen. Lạy Rất Thánh Trái Tim Đức Chúa Giêsu, thương xót chúng con. Lạy Trái Tim cực thanh cực tịnh Rất Thánh Đức Bà Maria, cầu cho chúng con. Lạy Ông Thánh Giuse là bạn thanh sạch Đức Bà Maria trọn đời đồng trinh, cầu cho chúng con.'
  },
  {
    id: 'kinh_thanh_giuse',
    category: 'duc_me_giuse',
    icon: '⚜️',
    title: 'Kinh Khấn Ông Thánh Giuse',
    occasion: 'Cầu cho gia đình bình an, người lao động và ơn chết lành',
    voiceRole: 'priest',
    chatIntention: '⚜️ Lạy Ông Thánh Giuse, xin gìn giữ gia đình và công việc làm ăn của chúng con trong bình an. Amen.',
    text:
      'Lạy Ông Thánh Giuse là Đấng che chở kẻ khó khăn, là gương mẫu cho các gia đình và là Đấng bảo trợ Hội Thánh.\n' +
      'Xưa Cha đã tận tâm nuôi dưỡng Chúa Giêsu và gìn giữ Đức Mẹ Maria vượt qua muôn nỗi gian truân. Nay chúng con chạy đến cùng Cha, xin Cha thương cầu bầu cho gia đình chúng con luôn thuận hòa, công việc làm ăn lương thiện được bình an, và giữ vững đức tin trong mọi thử thách. Amen.',
    spokenText:
      'Lạy Ông Thánh Giuse là Đấng che chở kẻ khó khăn, là gương mẫu cho các gia đình và là Đấng bảo trợ Hội Thánh. Xưa Cha đã tận tâm nuôi dưỡng Chúa Giêsu và gìn giữ Đức Mẹ Maria vượt qua muôn nỗi gian truân. Nay chúng con chạy đến cùng Cha, xin Cha thương cầu bầu cho gia đình chúng con luôn thuận hòa, công việc làm ăn lương thiện được bình an, và giữ vững đức tin trong mọi thử thách. Amen.'
  },
  {
    id: 'kinh_long_thuong_xot',
    category: 'long_thuong_xot',
    icon: '💛',
    title: 'Kinh Lòng Chúa Thương Xót',
    occasion: 'Kinh đọc lúc 3 giờ chiều và dâng phó mọi người cho Lòng Thương Xót Chúa',
    voiceRole: 'priest',
    chatIntention: '💛 Lạy Chúa Giêsu, con tín thác vào Chúa! Xin thương xót chúng con và toàn thế giới. Amen.',
    text:
      'Lạy Cha Hằng Hữu, con xin dâng lên Cha Mình và Máu, Linh Hồn và Thần Tính của Con rất yêu dấu Cha là Đức Giêsu Kitô, Chúa chúng con, để đền vì tội lỗi chúng con và toàn thế giới.\n\n' +
      '📿 Trên 10 hạt nhỏ:\nVì cuộc khổ nạn đau thương của Chúa Giêsu Kitô, xin Cha thương xót chúng con và toàn thế giới.\n\n' +
      '✟ Kết thúc (3 lần):\nLạy Đấng Chí Thánh, là Thiên Chúa Toàn Năng Hằng Hữu, xin thương xót chúng con và toàn thế giới. Lạy Chúa Giêsu, con tín thác vào Chúa. Amen.',
    spokenText:
      'Lạy Cha Hằng Hữu, con xin dâng lên Cha Mình và Máu, Linh Hồn và Thần Tính của Con rất yêu dấu Cha là Đức Giêsu Kitô, Chúa chúng con, để đền vì tội lỗi chúng con và toàn thế giới. Vì cuộc khổ nạn đau thương của Chúa Giêsu Kitô, xin Cha thương xót chúng con và toàn thế giới. Lạy Đấng Chí Thánh, là Thiên Chúa Toàn Năng Hằng Hữu, xin thương xót chúng con và toàn thế giới. Lạy Chúa Giêsu, con tín thác vào Chúa. Amen.'
  },
  {
    id: 'kinh_hoa_binh',
    category: 'long_thuong_xot',
    icon: '🌿',
    title: 'Kinh Hòa Bình (Thánh Phanxicô)',
    occasion: 'Xin ơn làm khí cụ bình an, yêu thương và tha thứ',
    voiceRole: 'priest',
    chatIntention: '🌿 Lạy Chúa từ nhân, xin dùng con như khí cụ bình an và yêu thương của Chúa. Amen.',
    text:
      'Lạy Chúa từ nhân, xin cho con biết mến yêu và phụng sự Chúa trong mọi người.\n' +
      'Lạy Chúa, xin hãy dùng con như khí cụ bình an của Chúa: để con đem yêu thương vào nơi oán thù, đem thứ tha vào nơi lăng nhục, đem an hòa vào nơi tranh chấp, đem chân lý vào chốn lỗi lầm, đem tin kính vào nơi nghi nan, chiếu trông cậy vào nơi thất vọng, để con dọi ánh sáng vào nơi tối tăm, đem niềm vui đến chốn u sầu.\n' +
      'Lạy Chúa, xin hãy dạy con: tìm an ủi người hơn được người ủi an, tìm hiểu biết người hơn được người hiểu biết, tìm yêu mến người hơn được người mến yêu.\n' +
      'Vì chính khi hiến thân là khi được nhận lãnh, chính lúc quên mình là lúc gặp lại bản thân, vì chính khi thứ tha là khi được tha thứ, chính lúc chết đi là khi vui sống muôn đời. Amen.',
    spokenText:
      'Lạy Chúa từ nhân, xin cho con biết mến yêu và phụng sự Chúa trong mọi người. Lạy Chúa, xin hãy dùng con như khí cụ bình an của Chúa: để con đem yêu thương vào nơi oán thù, đem thứ tha vào nơi lăng nhục, đem an hòa vào nơi tranh chấp, đem chân lý vào chốn lỗi lầm, đem tin kính vào nơi nghi nan, chiếu trông cậy vào nơi thất vọng, để con dọi ánh sáng vào nơi tối tăm, đem niềm vui đến chốn u sầu. Lạy Chúa, xin hãy dạy con: tìm an ủi người hơn được người ủi an, tìm hiểu biết người hơn được người hiểu biết, tìm yêu mến người hơn được người mến yêu. Vì chính khi hiến thân là khi được nhận lãnh, chính lúc quên mình là lúc gặp lại bản thân, vì chính khi thứ tha là khi được tha thứ, chính lúc chết đi là khi vui sống muôn đời. Amen.'
  },
  {
    id: 'kinh_ruoc_le_thieng_lieng',
    category: 'long_thuong_xot',
    icon: '🍞',
    title: 'Kinh Rước Lễ Thiêng Liêng',
    occasion: 'Kết hiệp mật thiết với Chúa Giêsu Thánh Thể khi dự lễ trực tuyến',
    voiceRole: 'priest',
    chatIntention: '🍞 Lạy Chúa Giêsu Thánh Thể, xin ngự vào linh hồn con cách thiêng liêng và đừng để con lìa bỏ Chúa. Amen.',
    text:
      'Lạy Chúa, con chẳng đáng Chúa ngự vào nhà con, nhưng xin Chúa phán một lời, thì linh hồn con sẽ lành mạnh.\n' +
      'Lạy Đức Chúa Giêsu, con tin thật Chúa ngự trong Phép Mình Thánh. Con kính mến Chúa trên hết mọi sự, cùng ước ao chịu lấy Chúa trong linh hồn con. Song le bây giờ con chẳng có thế mà chịu Chúa cho thật được, thì xin Chúa hãy ngự vào linh hồn con cách thiêng liêng, chẳng khác gì như Chúa đã ngự vào thật, thì con xin ẵm lấy cùng hợp làm một cùng Chúa cho trọn. Xin Chúa chớ để con lìa bỏ Chúa bao giờ. Amen.',
    spokenText:
      'Lạy Chúa, con chẳng đáng Chúa ngự vào nhà con, nhưng xin Chúa phán một lời, thì linh hồn con sẽ lành mạnh. Lạy Đức Chúa Giê su, con tin thật Chúa ngự trong Phép Mình Thánh. Con kính mến Chúa trên hết mọi sự, cùng ước ao chịu lấy Chúa trong linh hồn con. Xin Chúa hãy ngự vào linh hồn con cách thiêng liêng, xin chớ để con lìa bỏ Chúa bao giờ. Amen.'
  },
  {
    id: 'kinh_vuc_sau',
    category: 'long_thuong_xot',
    icon: '🕯️',
    title: 'Kinh Vực Sâu (Cầu Cho Các Linh Hồn)',
    occasion: 'Cầu nguyện cho ông bà tổ tiên và các đẳng linh hồn nơi Luyện Ngục',
    voiceRole: 'priest',
    chatIntention: '🕯️ Lạy Chúa, xin ban cho các linh hồn tiên nhân được nghỉ ngơi đời đời và được sáng soi vô cùng. Amen.',
    text:
      'Lạy Chúa, con ở dưới vực sâu kêu lên Chúa, xin Chúa hãy thương nhậm lời con kêu van, hãy lắng nghe tiếng con cầu xin. Nếu Chúa chấp tội nào ai rỗi được? Bởi Chúa hằng có lòng lành, cùng vì lời Chúa phán hứa, con đã trông cậy Chúa.\n' +
      'Linh hồn con cậy vì lời hứa ấy thì đã trông cậy Chúa. Những kẻ làm dân Đức Chúa Trời đêm ngày hãy trông cậy Người cho liên, vì Người rất nhân lành hay thương vô cùng, sẽ tha hết mọi tội lỗi kẻ làm dân Người thay thảy.\n' +
      'Lạy Chúa, xin ban cho các linh hồn được nghỉ ngơi đời đời, và được sáng soi vô cùng. Lạy Chúa, xin cứu lấy các linh hồn cho khỏi tù ngục mà được nghỉ yên. Amen.',
    spokenText:
      'Lạy Chúa, con ở dưới vực sâu kêu lên Chúa, xin Chúa hãy thương nhậm lời con kêu van, hãy lắng nghe tiếng con cầu xin. Nếu Chúa chấp tội nào ai rỗi được? Bởi Chúa hằng có lòng lành, cùng vì lời Chúa phán hứa, con đã trông cậy Chúa. Linh hồn con cậy vì lời hứa ấy thì đã trông cậy Chúa. Những kẻ làm dân Đức Chúa Trời đêm ngày hãy trông cậy Người cho liên, vì Người rất nhân lành hay thương vô cùng, sẽ tha hết mọi tội lỗi kẻ làm dân Người thay thảy. Lạy Chúa, xin ban cho các linh hồn được nghỉ ngơi đời đời, và được sáng soi vô cùng. Lạy Chúa, xin cứu lấy các linh hồn cho khỏi tù ngục mà được nghỉ yên. Amen.'
  }
];
