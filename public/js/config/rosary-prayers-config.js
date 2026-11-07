/**
 * Catholic Rosary Mysteries ("Năm Sự Vui • Sáng • Thương • Mừng"), Interactive
 * Bead Stepper Builder, and Prayer Book ("Sổ Tay Kinh Nguyện Công Giáo") catalog.
 *
 * All `spokenText` strings match the server-side static TTS corpus in
 * `src/config/rosary-prayers-data.js` so `/api/tts` serves cached neural speech.
 *
 * @module public/js/config/rosary-prayers-config
 */

const DAY_SUNDAY = 0;
const DAY_MONDAY = 1;
const DAY_TUESDAY = 2;
const DAY_WEDNESDAY = 3;
const DAY_THURSDAY = 4;
const DAY_FRIDAY = 5;
const DAY_SATURDAY = 6;
const HAIL_MARY_BEAD_COUNT = 10;

/**
 * Core prayers used across every Rosary decade.
 */
export const ROSARY_CORE_PRAYERS = {
  signAndCreed: {
    title: '✟ Dấu Thánh Giá & Kinh Tin Kính',
    shortLabel: 'Thánh Giá • Tin Kính',
    text:
      'Nhân danh Cha, và Con, và Thánh Thần. Amen.\n\n' +
      'Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất. Tôi tin kính Đức Chúa Giêsu Kitô là Con Một Đức Chúa Cha cùng là Chúa chúng tôi; bởi phép Đức Chúa Thánh Thần mà Người xuống thai, sinh bởi Bà Maria đồng trinh; chịu nạn đời quan Phongxiô Philatô, chịu đóng đinh trên cây Thánh Giá, chết và táng xác; xuống ngục tổ tông, ngày thứ ba bởi trong kẻ chết mà sống lại; lên trời ngự bên hữu Đức Chúa Cha phép tắc vô cùng; ngày sau bởi trời lại xuống phán xét kẻ sống và kẻ chết. Tôi tin kính Đức Chúa Thánh Thần. Tôi tin có Hội Thánh hằng có ở khắp thế này, các thánh thông công. Tôi tin phép tha tội. Tôi tin xác loài người ngày sau sống lại. Tôi tin hằng sống vậy. Amen.',
    spokenText:
      'Nhân danh Cha, và Con, và Thánh Thần. Amen. Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất. Tôi tin kính Đức Chúa Giêsu Kitô là Con Một Đức Chúa Cha cùng là Chúa chúng tôi; bởi phép Đức Chúa Thánh Thần mà Người xuống thai, sinh bởi Bà Maria đồng trinh; chịu nạn đời quan Phongxiô Philatô, chịu đóng đinh trên cây Thánh Giá, chết và táng xác; xuống ngục tổ tông, ngày thứ ba bởi trong kẻ chết mà sống lại; lên trời ngự bên hữu Đức Chúa Cha phép tắc vô cùng; ngày sau bởi trời lại xuống phán xét kẻ sống và kẻ chết. Tôi tin kính Đức Chúa Thánh Thần. Tôi tin có Hội Thánh hằng có ở khắp thế này, các thánh thông công. Tôi tin phép tha tội. Tôi tin xác loài người ngày sau sống lại. Tôi tin hằng sống vậy. Amen.'
  },
  ourFather: {
    title: '📿 Hạt Lớn — Kinh Lạy Cha',
    shortLabel: 'Hạt Lớn • Kinh Lạy Cha',
    text:
      'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời.\n' +
      'Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ. Amen.',
    spokenText:
      'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ. Amen.'
  },
  hailMary: {
    title: '🌹 Kinh Kính Mừng',
    shortLabel: 'Hạt Kính Mừng',
    text:
      'Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ.\n' +
      'Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen.',
    spokenText:
      'Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ. Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen.'
  },
  gloryAndFatima: {
    title: '✨ Kết Chục — Kinh Sáng Danh, Kinh Fatima & Lạy Nữ Vương',
    shortLabel: 'Sáng Danh • Kinh Fatima',
    text:
      'Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen.\n\n' +
      '📿 Kinh Fatima: Lạy Chúa Giêsu, xin tha tội cho chúng con, xin cứu chúng con khỏi sa hỏa ngục, xin đem các linh hồn lên Thiên Đàng, nhất là những linh hồn cần đến lòng Chúa thương xót hơn.\n\n' +
      '👑 Kinh Lạy Nữ Vương: Lạy Nữ Vương, Mẹ nhân lành, làm cho chúng con được sống, được vui, được cậy, thân lạy Mẹ! Chúng con, con cháu E-va ở chốn khách đày kêu đến cùng Bà; chúng con ở nơi khóc lóc than thở kêu khẩn Bà thương. Hỡi Ôi! Bà là Chúa bầu chúng con, xin ghé mắt thương xem chúng con. Đến sau khỏi đày, xin cho chúng con được thấy Đức Chúa Giêsu con lòng Bà gồm phúc lạ. Ôi khoan thay! Nhân thay! Dịu thay! Thánh Maria trọn đời đồng trinh. Amen.',
    spokenText:
      'Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen. Lạy Chúa Giêsu, xin tha tội cho chúng con, xin cứu chúng con khỏi sa hỏa ngục, xin đem các linh hồn lên Thiên Đàng, nhất là những linh hồn cần đến lòng Chúa thương xót hơn. Lạy Nữ Vương, Mẹ nhân lành, làm cho chúng con được sống, được vui, được cậy, thân lạy Mẹ! Chúng con, con cháu E-va ở chốn khách đày kêu đến cùng Bà; chúng con ở nơi khóc lóc than thở kêu khẩn Bà thương. Hỡi Ôi! Bà là Chúa bầu chúng con, xin ghé mắt thương xem chúng con. Đến sau khỏi đày, xin cho chúng con được thấy Đức Chúa Giêsu con lòng Bà gồm phúc lạ. Ôi khoan thay! Nhân thay! Dịu thay! Thánh Maria trọn đời đồng trinh. Amen.'
  }
};

/**
 * Ordered keys for the 4 Rosary Mystery sets.
 */
export const MYSTERY_GROUP_ORDER = ['vui', 'sang', 'thuong', 'mung'];

/**
 * The 4 Sets of Mysteries of the Holy Rosary (20 Mysteries total).
 */
export const ROSARY_MYSTERIES = {
  vui: {
    key: 'vui',
    title: 'Năm Sự Vui',
    daysLabel: 'Thứ Hai & Thứ Bảy',
    icon: '🌹',
    accent: 'gold',
    decades: [
      {
        order: 1,
        name: 'Ngắm thứ nhất',
        title: 'Thiên Thần truyền tin cho Đức Bà chịu thai',
        fruit: 'Ta hãy xin cho được ở khiêm nhường.',
        scripture: '“Mừng vui lên, hỡi Đấng đầy ân sủng, Đức Chúa ở cùng bà.” (Lc 1,28)',
        spokenText: 'Năm Sự Vui. Ngắm thứ nhất: Thiên Thần truyền tin cho Đức Bà chịu thai. Ta hãy xin cho được ở khiêm nhường. Lời Chúa: Mừng vui lên, hỡi Đấng đầy ân sủng, Đức Chúa ở cùng bà.'
      },
      {
        order: 2,
        name: 'Ngắm thứ hai',
        title: 'Đức Bà đi viếng Bà Thánh Isave',
        fruit: 'Ta hãy xin cho được lòng yêu người.',
        scripture: '“Em được chúc phúc hơn mọi người phụ nữ, và người con em đang cưu mang cũng được chúc phúc.” (Lc 1,42)',
        spokenText: 'Năm Sự Vui. Ngắm thứ hai: Đức Bà đi viếng Bà Thánh Isave. Ta hãy xin cho được lòng yêu người. Lời Chúa: Em được chúc phúc hơn mọi người phụ nữ, và người con em đang cưu mang cũng được chúc phúc.'
      },
      {
        order: 3,
        name: 'Ngắm thứ ba',
        title: 'Đức Bà sinh Đức Chúa Giêsu trong hang đá Bêlem',
        fruit: 'Ta hãy xin cho được lòng khó khăn.',
        scripture: '“Bà sinh con trai đầu lòng, lấy tã bọc con, rồi đặt nằm trong máng cỏ.” (Lc 2,7)',
        spokenText: 'Năm Sự Vui. Ngắm thứ ba: Đức Bà sinh Đức Chúa Giêsu trong hang đá Bêlem. Ta hãy xin cho được lòng khó khăn. Lời Chúa: Bà sinh con trai đầu lòng, lấy tã bọc con, rồi đặt nằm trong máng cỏ.'
      },
      {
        order: 4,
        name: 'Ngắm thứ tư',
        title: 'Đức Bà dâng Đức Chúa Giêsu trong Đền Thánh',
        fruit: 'Ta hãy xin cho được vâng lời chịu lụy.',
        scripture: '“Cha mẹ đem con lên Giêrusalem để tiến dâng cho Chúa.” (Lc 2,22)',
        spokenText: 'Năm Sự Vui. Ngắm thứ tư: Đức Bà dâng Đức Chúa Giêsu trong Đền Thánh. Ta hãy xin cho được vâng lời chịu lụy. Lời Chúa: Cha mẹ đem con lên Giêrusalem để tiến dâng cho Chúa.'
      },
      {
        order: 5,
        name: 'Ngắm thứ năm',
        title: 'Đức Bà tìm được Đức Chúa Giêsu trong Đền Thánh',
        fruit: 'Ta hãy xin cho được giữ nghĩa cùng Đức Chúa Trời luôn.',
        scripture: '“Sau ba ngày, hai ông bà mới tìm thấy con trong Đền Thờ.” (Lc 2,46)',
        spokenText: 'Năm Sự Vui. Ngắm thứ năm: Đức Bà tìm được Đức Chúa Giêsu trong Đền Thánh. Ta hãy xin cho được giữ nghĩa cùng Đức Chúa Trời luôn. Lời Chúa: Sau ba ngày, hai ông bà mới tìm thấy con trong Đền Thờ.'
      }
    ]
  },
  sang: {
    key: 'sang',
    title: 'Năm Sự Sáng',
    daysLabel: 'Thứ Năm',
    icon: '✨',
    accent: 'sky',
    decades: [
      {
        order: 1,
        name: 'Ngắm thứ nhất',
        title: 'Đức Chúa Giêsu chịu Phép Rửa tại sông Giođan',
        fruit: 'Ta hãy xin cho được sống xứng đáng là con cái Chúa.',
        scripture: '“Đây là Con yêu dấu của Ta, Ta hài lòng về Người.” (Mt 3,17)',
        spokenText: 'Năm Sự Sáng. Ngắm thứ nhất: Đức Chúa Giêsu chịu Phép Rửa tại sông Giođan. Ta hãy xin cho được sống xứng đáng là con cái Chúa. Lời Chúa: Đây là Con yêu dấu của Ta, Ta hài lòng về Người.'
      },
      {
        order: 2,
        name: 'Ngắm thứ hai',
        title: 'Đức Chúa Giêsu dự tiệc cưới Cana và làm phép lạ đầu tiên',
        fruit: 'Ta hãy xin cho được vững tin vào quyền năng Chúa và lời cầu bầu của Đức Mẹ.',
        scripture: '“Người bảo gì, các anh cứ việc làm theo.” (Ga 2,5)',
        spokenText: 'Năm Sự Sáng. Ngắm thứ hai: Đức Chúa Giêsu dự tiệc cưới Cana và làm phép lạ đầu tiên. Ta hãy xin cho được vững tin vào quyền năng Chúa và lời cầu bầu của Đức Mẹ. Lời Chúa: Người bảo gì, các anh cứ việc làm theo.'
      },
      {
        order: 3,
        name: 'Ngắm thứ ba',
        title: 'Đức Chúa Giêsu rao giảng Nước Trời và kêu gọi sám hối',
        fruit: 'Ta hãy xin cho được hoán cải tâm hồn và đón nhận Tin Mừng.',
        scripture: '“Thời kỳ đã mãn, và Triều Đại Thiên Chúa đã đến gần. Anh em hãy sám hối và tin vào Tin Mừng.” (Mc 1,15)',
        spokenText: 'Năm Sự Sáng. Ngắm thứ ba: Đức Chúa Giêsu rao giảng Nước Trời và kêu gọi sám hối. Ta hãy xin cho được hoán cải tâm hồn và đón nhận Tin Mừng. Lời Chúa: Thời kỳ đã mãn, và Triều Đại Thiên Chúa đã đến gần. Anh em hãy sám hối và tin vào Tin Mừng.'
      },
      {
        order: 4,
        name: 'Ngắm thứ tư',
        title: 'Đức Chúa Giêsu biến hình sáng láng trên núi Tabor',
        fruit: 'Ta hãy xin cho được lắng nghe Lời Chúa và biến đổi đời sống.',
        scripture: '“Dung mạo Người chói lọi như mặt trời, và y phục Người trở nên trắng tinh như ánh sáng.” (Mt 17,2)',
        spokenText: 'Năm Sự Sáng. Ngắm thứ tư: Đức Chúa Giêsu biến hình sáng láng trên núi Tabor. Ta hãy xin cho được lắng nghe Lời Chúa và biến đổi đời sống. Lời Chúa: Dung mạo Người chói lọi như mặt trời, và y phục Người trở nên trắng tinh như ánh sáng.'
      },
      {
        order: 5,
        name: 'Ngắm thứ năm',
        title: 'Đức Chúa Giêsu lập Bí tích Thánh Thể',
        fruit: 'Ta hãy xin cho được lòng sùng kính, yêu mến và siêng năng rước Mình Thánh Chúa.',
        scripture: '“Này là Mình Thầy, hiến tế vì anh em. Anh em hãy làm việc này mà tưởng nhớ đến Thầy.” (Lc 22,19)',
        spokenText: 'Năm Sự Sáng. Ngắm thứ năm: Đức Chúa Giêsu lập Bí tích Thánh Thể. Ta hãy xin cho được lòng sùng kính, yêu mến và siêng năng rước Mình Thánh Chúa. Lời Chúa: Này là Mình Thầy, hiến tế vì anh em. Anh em hãy làm việc này mà tưởng nhớ đến Thầy.'
      }
    ]
  },
  thuong: {
    key: 'thuong',
    title: 'Năm Sự Thương',
    daysLabel: 'Thứ Ba & Thứ Sáu',
    icon: '✟',
    accent: 'violet',
    decades: [
      {
        order: 1,
        name: 'Ngắm thứ nhất',
        title: 'Đức Chúa Giêsu lo buồn đổ mồ hôi máu trong vườn Cây Dầu',
        fruit: 'Ta hãy xin cho được ăn năn tội nên.',
        scripture: '“Lạy Cha, nếu Cha muốn, xin cất chén này xa con. Tuy vậy, xin đừng làm theo ý con, mà làm theo ý Cha.” (Lc 22,42)',
        spokenText: 'Năm Sự Thương. Ngắm thứ nhất: Đức Chúa Giêsu lo buồn đổ mồ hôi máu trong vườn Cây Dầu. Ta hãy xin cho được ăn năn tội nên. Lời Chúa: Lạy Cha, nếu Cha muốn, xin cất chén này xa con. Tuy vậy, xin đừng làm theo ý con, mà làm theo ý Cha.'
      },
      {
        order: 2,
        name: 'Ngắm thứ hai',
        title: 'Đức Chúa Giêsu chịu đánh đòn',
        fruit: 'Ta hãy xin cho được hãm mình chịu khó bằng lòng.',
        scripture: '“Bấy giờ tổng trấn Philatô truyền đem Đức Giêsu đi và đánh đòn Người.” (Ga 19,1)',
        spokenText: 'Năm Sự Thương. Ngắm thứ hai: Đức Chúa Giêsu chịu đánh đòn. Ta hãy xin cho được hãm mình chịu khó bằng lòng. Lời Chúa: Bấy giờ tổng trấn Philatô truyền đem Đức Giêsu đi và đánh đòn Người.'
      },
      {
        order: 3,
        name: 'Ngắm thứ ba',
        title: 'Đức Chúa Giêsu chịu đội mão gai',
        fruit: 'Ta hãy xin cho được chịu mọi sự sỉ nhục bằng lòng.',
        scripture: '“Họ kết một vòng gai làm vương miện đặt lên đầu Người.” (Mt 27,29)',
        spokenText: 'Năm Sự Thương. Ngắm thứ ba: Đức Chúa Giêsu chịu đội mão gai. Ta hãy xin cho được chịu mọi sự sỉ nhục bằng lòng. Lời Chúa: Họ kết một vòng gai làm vương miện đặt lên đầu Người.'
      },
      {
        order: 4,
        name: 'Ngắm thứ tư',
        title: 'Đức Chúa Giêsu vác cây Thánh Giá',
        fruit: 'Ta hãy xin cho được vác Thánh Giá theo chân Chúa.',
        scripture: '“Đức Giêsu vác lấy thập giá của mình mà đi ra nơi gọi là Đồi Sọ.” (Ga 19,17)',
        spokenText: 'Năm Sự Thương. Ngắm thứ tư: Đức Chúa Giêsu vác cây Thánh Giá. Ta hãy xin cho được vác Thánh Giá theo chân Chúa. Lời Chúa: Đức Giêsu vác lấy thập giá của mình mà đi ra nơi gọi là Đồi Sọ.'
      },
      {
        order: 5,
        name: 'Ngắm thứ năm',
        title: 'Đức Chúa Giêsu chịu đóng đinh và chịu chết trên cây Thánh Giá',
        fruit: 'Ta hãy xin cho được đóng đinh tính xác thịt vào Thánh Giá Chúa.',
        scripture: '“Lạy Cha, con xin phó thác hồn con trong tay Cha.” (Lc 23,46)',
        spokenText: 'Năm Sự Thương. Ngắm thứ năm: Đức Chúa Giêsu chịu đóng đinh và chịu chết trên cây Thánh Giá. Ta hãy xin cho được đóng đinh tính xác thịt vào Thánh Giá Chúa. Lời Chúa: Lạy Cha, con xin phó thác hồn con trong tay Cha.'
      }
    ]
  },
  mung: {
    key: 'mung',
    title: 'Năm Sự Mừng',
    daysLabel: 'Thứ Tư & Chúa Nhật',
    icon: '👑',
    accent: 'emerald',
    decades: [
      {
        order: 1,
        name: 'Ngắm thứ nhất',
        title: 'Đức Chúa Giêsu sống lại hiển vinh',
        fruit: 'Ta hãy xin cho được sống lại thật về phần linh hồn.',
        scripture: '“Người không có ở đây, vì Người đã trỗi dậy như Người đã phán.” (Mt 28,6)',
        spokenText: 'Năm Sự Mừng. Ngắm thứ nhất: Đức Chúa Giêsu sống lại hiển vinh. Ta hãy xin cho được sống lại thật về phần linh hồn. Lời Chúa: Người không có ở đây, vì Người đã trỗi dậy như Người đã phán.'
      },
      {
        order: 2,
        name: 'Ngắm thứ hai',
        title: 'Đức Chúa Giêsu lên trời',
        fruit: 'Ta hãy xin cho được lòng ước ao lên Thiên Đàng.',
        scripture: '“Chúa Giêsu được đưa lên trời và ngự bên hữu Thiên Chúa.” (Mc 16,19)',
        spokenText: 'Năm Sự Mừng. Ngắm thứ hai: Đức Chúa Giêsu lên trời. Ta hãy xin cho được lòng ước ao lên Thiên Đàng. Lời Chúa: Chúa Giêsu được đưa lên trời và ngự bên hữu Thiên Chúa.'
      },
      {
        order: 3,
        name: 'Ngắm thứ ba',
        title: 'Đức Chúa Thánh Thần hiện xuống',
        fruit: 'Ta hãy xin cho được lòng đầy dẫy mọi ơn Đức Chúa Thánh Thần.',
        scripture: '“Ai nấy đều được tràn đầy ơn Thánh Thần.” (Cv 2,4)',
        spokenText: 'Năm Sự Mừng. Ngắm thứ ba: Đức Chúa Thánh Thần hiện xuống. Ta hãy xin cho được lòng đầy dẫy mọi ơn Đức Chúa Thánh Thần. Lời Chúa: Ai nấy đều được tràn đầy ơn Thánh Thần.'
      },
      {
        order: 4,
        name: 'Ngắm thứ tư',
        title: 'Đức Chúa Trời cho Đức Bà lên trời cả hồn lẫn xác',
        fruit: 'Ta hãy xin cho được ơn chết lành trong tay Đức Mẹ.',
        scripture: '“Một người phụ nữ mình khoác mặt trời, chân đạp mặt trăng, và đầu đội triều thiên mười hai ngôi sao.” (Kh 12,1)',
        spokenText: 'Năm Sự Mừng. Ngắm thứ tư: Đức Chúa Trời cho Đức Bà lên trời cả hồn lẫn xác. Ta hãy xin cho được ơn chết lành trong tay Đức Mẹ. Lời Chúa: Một người phụ nữ mình khoác mặt trời, chân đạp mặt trăng, và đầu đội triều thiên mười hai ngôi sao.'
      },
      {
        order: 5,
        name: 'Ngắm thứ năm',
        title: 'Đức Chúa Trời thưởng Đức Mẹ trên Thiên Đàng làm Nữ Vương trời đất',
        fruit: 'Ta hãy xin Đức Mẹ phù hộ cho ta được thưởng cùng Đức Mẹ trên nước Thiên Đàng.',
        scripture: '“Ngài là vinh quang Giêrusalem, là niềm vui lớn của Ítraen.” (Gđt 15,9)',
        spokenText: 'Năm Sự Mừng. Ngắm thứ năm: Đức Chúa Trời thưởng Đức Mẹ trên Thiên Đàng làm Nữ Vương trời đất. Ta hãy xin Đức Mẹ phù hộ cho ta được thưởng cùng Đức Mẹ trên nước Thiên Đàng. Lời Chúa: Ngài là vinh quang Giêrusalem, là niềm vui lớn của Ítraen.'
      }
    ]
  }
};

/**
 * Resolves the recommended Rosary Mystery group key (`'vui' | 'sang' | 'thuong' | 'mung'`)
 * for a given date (defaults to today).
 *
 * @param {Date} [date=new Date()] - Date to evaluate
 * @returns {string} Mystery group key
 */
export function getTodayMysteryGroupKey(date = new Date()) {
  const day = date.getDay();
  if (day === DAY_MONDAY || day === DAY_SATURDAY) return 'vui';
  if (day === DAY_THURSDAY) return 'sang';
  if (day === DAY_TUESDAY || day === DAY_FRIDAY) return 'thuong';
  if (day === DAY_WEDNESDAY || day === DAY_SUNDAY) return 'mung';
  return 'vui';
}

/**
 * Builds the 13 interactive bead steps for a single Rosary decade (0..12).
 *
 * @param {string} mysteryKey - `'vui' | 'sang' | 'thuong' | 'mung'`
 * @param {number} decadeIdx - Decade index `0..4`
 * @returns {Array<object>} 13 bead step descriptors
 */
export function buildDecadeBeadSteps(mysteryKey, decadeIdx = 0) {
  const group = ROSARY_MYSTERIES[mysteryKey] || ROSARY_MYSTERIES.vui;
  const clampedIdx = Math.max(0, Math.min(group.decades.length - 1, Number(decadeIdx) || 0));
  const dec = group.decades[clampedIdx];
  const steps = [];

  // Step 0: Cross & Mystery Meditation Announcement
  steps.push({
    stepIndex: 0,
    type: 'cross',
    badge: '✟ Xướng Ngắm',
    shortBeadLabel: '✟',
    heading: `${group.title} • ${dec.name}: ${dec.title}`,
    subline: `${dec.fruit} — ${dec.scripture}`,
    prayerTitle: 'Suy Niệm Mầu Nhiệm & Xin Ơn',
    prayerText: `${dec.name}: ${dec.title}.\n✨ Xin Ơn: ${dec.fruit}\n📖 Lời Chúa: ${dec.scripture}`,
    spokenText: dec.spokenText,
    voiceRole: 'priest'
  });

  // Step 1: Large Bead — Our Father
  steps.push({
    stepIndex: 1,
    type: 'large_bead',
    badge: '📿 Hạt Lớn (Kinh Lạy Cha)',
    shortBeadLabel: 'Cha',
    heading: `${dec.name}: ${dec.title}`,
    subline: dec.fruit,
    prayerTitle: ROSARY_CORE_PRAYERS.ourFather.title,
    prayerText: ROSARY_CORE_PRAYERS.ourFather.text,
    spokenText: ROSARY_CORE_PRAYERS.ourFather.spokenText,
    voiceRole: 'priest'
  });

  // Steps 2..11: 10 Hail Mary Beads
  for (let i = 1; i <= HAIL_MARY_BEAD_COUNT; i++) {
    steps.push({
      stepIndex: i + 1,
      type: 'hail_mary',
      hailIndex: i,
      badge: `🌹 Hạt Kính Mừng ${i} / ${HAIL_MARY_BEAD_COUNT}`,
      shortBeadLabel: String(i),
      heading: `${dec.name}: ${dec.title}`,
      subline: `${dec.fruit} (Hạt ${i}/${HAIL_MARY_BEAD_COUNT})`,
      prayerTitle: `${ROSARY_CORE_PRAYERS.hailMary.title} (Hạt ${i}/${HAIL_MARY_BEAD_COUNT})`,
      prayerText: ROSARY_CORE_PRAYERS.hailMary.text,
      spokenText: ROSARY_CORE_PRAYERS.hailMary.spokenText,
      voiceRole: i % 2 === 1 ? 'announcer' : 'congregation'
    });
  }

  // Step 12: Glory Be, Fatima Prayer & Hail Holy Queen
  steps.push({
    stepIndex: 12,
    type: 'glory',
    badge: '✨ Kết Chục (Sáng Danh & Kinh Fatima)',
    shortBeadLabel: '★',
    heading: `Hoàn tất ${dec.name} — ${group.title}`,
    subline: dec.fruit,
    prayerTitle: ROSARY_CORE_PRAYERS.gloryAndFatima.title,
    prayerText: ROSARY_CORE_PRAYERS.gloryAndFatima.text,
    spokenText: ROSARY_CORE_PRAYERS.gloryAndFatima.spokenText,
    voiceRole: 'priest'
  });

  return steps;
}
