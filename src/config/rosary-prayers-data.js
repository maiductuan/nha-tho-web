/**
 * Static Catholic Rosary Mysteries, Bead Prayers, and Prayer Book corpus
 * registered in the server-side public Neural TTS allowlist (`tts-routes.js`).
 *
 * Ensures that every prayer in the "Lần Hạt Mân Côi & Sổ Tay Đọc Kinh" modal
 * can be synthesized into natural Vietnamese speech via `GET /api/tts` with
 * immutable HTTP caching.
 *
 * @module src/config/rosary-prayers-data
 */
'use strict';

/**
 * Core Rosary bead prayers spoken during each decade of the Holy Rosary.
 */
const ROSARY_CORE_SPOKEN_TEXTS = [
  'Nhân danh Cha, và Con, và Thánh Thần. Amen. Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất. Tôi tin kính Đức Chúa Giêsu Kitô là Con Một Đức Chúa Cha cùng là Chúa chúng tôi; bởi phép Đức Chúa Thánh Thần mà Người xuống thai, sinh bởi Bà Maria đồng trinh; chịu nạn đời quan Phongxiô Philatô, chịu đóng đinh trên cây Thánh Giá, chết và táng xác; xuống ngục tổ tông, ngày thứ ba bởi trong kẻ chết mà sống lại; lên trời ngự bên hữu Đức Chúa Cha phép tắc vô cùng; ngày sau bởi trời lại xuống phán xét kẻ sống và kẻ chết. Tôi tin kính Đức Chúa Thánh Thần. Tôi tin có Hội Thánh hằng có ở khắp thế này, các thánh thông công. Tôi tin phép tha tội. Tôi tin xác loài người ngày sau sống lại. Tôi tin hằng sống vậy. Amen.',
  'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ. Amen.',
  'Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ. Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen.',
  'Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen. Lạy Chúa Giêsu, xin tha tội cho chúng con, xin cứu chúng con khỏi sa hỏa ngục, xin đem các linh hồn lên Thiên Đàng, nhất là những linh hồn cần đến lòng Chúa thương xót hơn. Lạy Nữ Vương, Mẹ nhân lành, làm cho chúng con được sống, được vui, được cậy, thân lạy Mẹ! Chúng con, con cháu E-va ở chốn khách đày kêu đến cùng Bà; chúng con ở nơi khóc lóc than thở kêu khẩn Bà thương. Hỡi Ôi! Bà là Chúa bầu chúng con, xin ghé mắt thương xem chúng con. Đến sau khỏi đày, xin cho chúng con được thấy Đức Chúa Giêsu con lòng Bà gồm phúc lạ. Ôi khoan thay! Nhân thay! Dịu thay! Thánh Maria trọn đời đồng trinh. Amen.'
];

/**
 * Spoken Mystery announcements and meditations for the 20 Mysteries of the Rosary
 * (Năm Sự Vui, Năm Sự Sáng, Năm Sự Thương, Năm Sự Mừng).
 */
const ROSARY_MYSTERY_SPOKEN_TEXTS = [
  // Năm Sự Vui (Joyful Mysteries)
  'Năm Sự Vui. Ngắm thứ nhất: Thiên Thần truyền tin cho Đức Bà chịu thai. Ta hãy xin cho được ở khiêm nhường. Lời Chúa: Mừng vui lên, hỡi Đấng đầy ân sủng, Đức Chúa ở cùng bà.',
  'Năm Sự Vui. Ngắm thứ hai: Đức Bà đi viếng Bà Thánh Isave. Ta hãy xin cho được lòng yêu người. Lời Chúa: Em được chúc phúc hơn mọi người phụ nữ, và người con em đang cưu mang cũng được chúc phúc.',
  'Năm Sự Vui. Ngắm thứ ba: Đức Bà sinh Đức Chúa Giêsu trong hang đá Bêlem. Ta hãy xin cho được lòng khó khăn. Lời Chúa: Bà sinh con trai đầu lòng, lấy tã bọc con, rồi đặt nằm trong máng cỏ.',
  'Năm Sự Vui. Ngắm thứ tư: Đức Bà dâng Đức Chúa Giêsu trong Đền Thánh. Ta hãy xin cho được vâng lời chịu lụy. Lời Chúa: Cha mẹ đem con lên Giêrusalem để tiến dâng cho Chúa.',
  'Năm Sự Vui. Ngắm thứ năm: Đức Bà tìm được Đức Chúa Giêsu trong Đền Thánh. Ta hãy xin cho được giữ nghĩa cùng Đức Chúa Trời luôn. Lời Chúa: Sau ba ngày, hai ông bà mới tìm thấy con trong Đền Thờ.',

  // Năm Sự Sáng (Luminous Mysteries)
  'Năm Sự Sáng. Ngắm thứ nhất: Đức Chúa Giêsu chịu Phép Rửa tại sông Giođan. Ta hãy xin cho được sống xứng đáng là con cái Chúa. Lời Chúa: Đây là Con yêu dấu của Ta, Ta hài lòng về Người.',
  'Năm Sự Sáng. Ngắm thứ hai: Đức Chúa Giêsu dự tiệc cưới Cana và làm phép lạ đầu tiên. Ta hãy xin cho được vững tin vào quyền năng Chúa và lời cầu bầu của Đức Mẹ. Lời Chúa: Người bảo gì, các anh cứ việc làm theo.',
  'Năm Sự Sáng. Ngắm thứ ba: Đức Chúa Giêsu rao giảng Nước Trời và kêu gọi sám hối. Ta hãy xin cho được hoán cải tâm hồn và đón nhận Tin Mừng. Lời Chúa: Thời kỳ đã mãn, và Triều Đại Thiên Chúa đã đến gần. Anh em hãy sám hối và tin vào Tin Mừng.',
  'Năm Sự Sáng. Ngắm thứ tư: Đức Chúa Giêsu biến hình sáng láng trên núi Tabor. Ta hãy xin cho được lắng nghe Lời Chúa và biến đổi đời sống. Lời Chúa: Dung mạo Người chói lọi như mặt trời, và y phục Người trở nên trắng tinh như ánh sáng.',
  'Năm Sự Sáng. Ngắm thứ năm: Đức Chúa Giêsu lập Bí tích Thánh Thể. Ta hãy xin cho được lòng sùng kính, yêu mến và siêng năng rước Mình Thánh Chúa. Lời Chúa: Này là Mình Thầy, hiến tế vì anh em. Anh em hãy làm việc này mà tưởng nhớ đến Thầy.',

  // Năm Sự Thương (Sorrowful Mysteries)
  'Năm Sự Thương. Ngắm thứ nhất: Đức Chúa Giêsu lo buồn đổ mồ hôi máu trong vườn Cây Dầu. Ta hãy xin cho được ăn năn tội nên. Lời Chúa: Lạy Cha, nếu Cha muốn, xin cất chén này xa con. Tuy vậy, xin đừng làm theo ý con, mà làm theo ý Cha.',
  'Năm Sự Thương. Ngắm thứ hai: Đức Chúa Giêsu chịu đánh đòn. Ta hãy xin cho được hãm mình chịu khó bằng lòng. Lời Chúa: Bấy giờ tổng trấn Philatô truyền đem Đức Giêsu đi và đánh đòn Người.',
  'Năm Sự Thương. Ngắm thứ ba: Đức Chúa Giêsu chịu đội mão gai. Ta hãy xin cho được chịu mọi sự sỉ nhục bằng lòng. Lời Chúa: Họ kết một vòng gai làm vương miện đặt lên đầu Người.',
  'Năm Sự Thương. Ngắm thứ tư: Đức Chúa Giêsu vác cây Thánh Giá. Ta hãy xin cho được vác Thánh Giá theo chân Chúa. Lời Chúa: Đức Giêsu vác lấy thập giá của mình mà đi ra nơi gọi là Đồi Sọ.',
  'Năm Sự Thương. Ngắm thứ năm: Đức Chúa Giêsu chịu đóng đinh và chịu chết trên cây Thánh Giá. Ta hãy xin cho được đóng đinh tính xác thịt vào Thánh Giá Chúa. Lời Chúa: Lạy Cha, con xin phó thác hồn con trong tay Cha.',

  // Năm Sự Mừng (Glorious Mysteries)
  'Năm Sự Mừng. Ngắm thứ nhất: Đức Chúa Giêsu sống lại hiển vinh. Ta hãy xin cho được sống lại thật về phần linh hồn. Lời Chúa: Người không có ở đây, vì Người đã trỗi dậy như Người đã phán.',
  'Năm Sự Mừng. Ngắm thứ hai: Đức Chúa Giêsu lên trời. Ta hãy xin cho được lòng ước ao lên Thiên Đàng. Lời Chúa: Chúa Giêsu được đưa lên trời và ngự bên hữu Thiên Chúa.',
  'Năm Sự Mừng. Ngắm thứ ba: Đức Chúa Thánh Thần hiện xuống. Ta hãy xin cho được lòng đầy dẫy mọi ơn Đức Chúa Thánh Thần. Lời Chúa: Ai nấy đều được tràn đầy ơn Thánh Thần.',
  'Năm Sự Mừng. Ngắm thứ tư: Đức Chúa Trời cho Đức Bà lên trời cả hồn lẫn xác. Ta hãy xin cho được ơn chết lành trong tay Đức Mẹ. Lời Chúa: Một người phụ nữ mình khoác mặt trời, chân đạp mặt trăng, và đầu đội triều thiên mười hai ngôi sao.',
  'Năm Sự Mừng. Ngắm thứ năm: Đức Chúa Trời thưởng Đức Mẹ trên Thiên Đàng làm Nữ Vương trời đất. Ta hãy xin Đức Mẹ phù hộ cho ta được thưởng cùng Đức Mẹ trên nước Thiên Đàng. Lời Chúa: Ngài là vinh quang Giêrusalem, là niềm vui lớn của Ítraen.'
];

/**
 * Canonical spoken texts for the 16 prayers in the Catholic Prayer Book ("Sổ Tay Đọc Kinh").
 */
const PRAYER_BOOK_SPOKEN_TEXTS = [
  // 1. Kinh Đức Chúa Thánh Thần
  'Chúng con lạy ơn Đức Chúa Thánh Thần, thiêng liêng sáng láng vô cùng. Chúng con xin Đức Chúa Thánh Thần xuống đầy lòng chúng con là kẻ tin cậy Đức Chúa Trời, và đốt lửa kính mến Đức Chúa Trời trong lòng chúng con; chúng con xin Đức Chúa Trời cho Đức Chúa Thánh Thần xuống. Sửa lại mọi sự trong ngoài chúng con. Chúng con cầu cùng Đức Chúa Trời, xưa đã cho Đức Chúa Thánh Thần xuống soi lòng dạy dỗ các Thánh Tông Đồ, thì rầy chúng con cũng xin Đức Chúa Trời cho Đức Chúa Thánh Thần lại xuống an ủi dạy dỗ chúng con làm những việc lành, vì công nghiệp vô cùng Đức Chúa Giêsu Kitô là Chúa chúng con. Amen.',
  // 2. Kinh Tin Kính
  'Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất. Tôi tin kính Đức Chúa Giêsu Kitô là Con Một Đức Chúa Cha cùng là Chúa chúng tôi; bởi phép Đức Chúa Thánh Thần mà Người xuống thai, sinh bởi Bà Maria đồng trinh; chịu nạn đời quan Phongxiô Philatô, chịu đóng đinh trên cây Thánh Giá, chết và táng xác; xuống ngục tổ tông, ngày thứ ba bởi trong kẻ chết mà sống lại; lên trời ngự bên hữu Đức Chúa Cha phép tắc vô cùng; ngày sau bởi trời lại xuống phán xét kẻ sống và kẻ chết. Tôi tin kính Đức Chúa Thánh Thần. Tôi tin có Hội Thánh hằng có ở khắp thế này, các thánh thông công. Tôi tin phép tha tội. Tôi tin xác loài người ngày sau sống lại. Tôi tin hằng sống vậy. Amen.',
  // 3. Kinh Sáng Danh & Kinh Fatima
  'Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen. Lạy Chúa Giêsu, xin tha tội cho chúng con, xin cứu chúng con khỏi sa hỏa ngục, xin đem các linh hồn lên Thiên Đàng, nhất là những linh hồn cần đến lòng Chúa thương xót hơn.',
  // 4. Kinh Tin - Cậy - Mến
  'Lạy Chúa con, con tin thật có một Đức Chúa Trời là Đấng thưởng phạt vô cùng. Con lại tin thật Đức Chúa Trời có Ba Ngôi, mà Ngôi Thứ Hai đã xuống thế làm người, chịu nạn chịu chết mà chuộc tội cho thiên hạ. Bấy nhiêu điều ấy cùng các điều Hội Thánh dạy thì con tin vững vàng, vì Chúa là Đấng thông minh và chân thật vô cùng đã phán truyền cho Hội Thánh. Amen. Lạy Chúa con, con trông cậy vững vàng, vì công nghiệp Đức Chúa Giêsu thì Chúa sẽ ban ơn cho con giữ đạo nên ở đời này, cho ngày sau được lên thiên đàng xem thấy mặt Đức Chúa Trời hưởng phúc đời đời, vì Chúa là Đấng phép tắc và lòng lành vô cùng đã phán hứa sự ấy chẳng có lẽ nào sai được. Amen. Lạy Chúa con, con kính mến Chúa hết lòng hết sức trên hết mọi sự, vì Chúa là Đấng trọn tốt trọn lành vô cùng, lại vì Chúa thì con thương yêu người ta như mình con vậy. Amen.',
  // 5. Kinh Truyền Tin
  'Đức Chúa Trời sai Thánh Thiên Thần truyền tin cho Rất Thánh Đức Bà Maria. Và Rất Thánh Đức Bà chịu thai bởi phép Đức Chúa Thánh Thần. Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà, Bà có phúc lạ hơn mọi người nữ, và Giêsu con lòng Bà gồm phúc lạ. Thánh Maria Đức Mẹ Chúa Trời, cầu cho chúng con là kẻ có tội khi nay và trong giờ lâm tử. Amen. Này tôi là tôi tá Đức Chúa Trời. Tôi xin vâng như lời Thánh Thiên Thần truyền. Và Ngôi Hai đã xuống thế làm người, và ở cùng chúng con. Lạy Rất Thánh Đức Mẹ Chúa Trời, xin cầu cho chúng con, đáng chịu lấy những sự Chúa Kitô đã hứa. Lạy Chúa, chúng con xin Chúa ban ơn xuống trong linh hồn chúng con là kẻ đã nhờ lời Thánh Thiên Thần truyền, mà biết thật Đức Chúa Giêsu Kitô là Con Chúa đã xuống thế làm người, thì xin vì công ơn Con Chúa chịu nạn chịu chết trên cây Thánh Giá, cho chúng con ngày sau khi sống lại được đến nơi vinh hiển, cũng vì công nghiệp Chúa Kitô là Chúa chúng con. Amen.',
  // 6. Kinh Dâng Ngày Buổi Sáng
  'Lạy Chúa Giêsu, qua Trái Tim Vô Nhiễm Đức Mẹ Maria, con xin dâng Chúa trót cả ngày hôm nay: mọi lời cầu nguyện, việc làm, niềm vui và nỗi khổ của con, để hiệp cùng hy tế Thánh Thể trên khắp thế giới mà tạ ơn Chúa, cầu cho các linh hồn và xin ơn bình an cho gia đình chúng con. Amen.',
  // 7. Kinh Cám Ơn Ban Tối
  'Con cám ơn Đức Chúa Trời là Chúa lòng lành vô cùng, chẳng bỏ con, không để con không đời đời, mà lại sinh ra con, cho con được làm người, cùng hằng gìn giữ con, hằng che chở con, lại cho Ngôi Hai xuống thế làm người, chuộc tội chịu chết trên cây Thánh Giá vì con, lại cho con được đạo thánh Đức Chúa Trời, cùng chịu nhiều ơn nhiều phép Hội Thánh nữa, và đã cho phần xác con ngày hôm nay được mọi sự lành; lại cứu lấy con, kẻo phải chết tươi ăn năn tội chẳng kịp. Vậy các Thánh ở trên nước Thiên Đàng cám ơn Đức Chúa Trời thế nào, thì con cũng hợp cùng các Thánh mà dâng cho Chúa con cùng cám ơn như vậy. Amen.',
  // 8. Kinh Ăn Năn Tội
  'Lạy Chúa con, Chúa là Đấng trọn tốt trọn lành vô cùng. Chúa đã dựng nên con, và cho Con Chúa ra đời chịu nạn chịu chết vì con, mà con đã cả lòng phản nghịch lỗi nghĩa cùng Chúa, thì con lo buồn đau đớn, cùng chê ghét mọi tội con trên hết mọi sự; con dốc lòng chừa cải, và nhờ ơn Chúa thì con sẽ lánh xa dịp tội cùng làm việc đền tội cho xứng. Amen.',
  // 9. Kinh Phó Dâng
  'Lạy Chúa, con xin phó dâng linh hồn và xác con ở tay Chúa. Chúa đã phù hộ con ban ngày, thì xin Chúa cũng gìn giữ con ban đêm, kẻo sa phạm tội gì mất lòng Chúa hay là chết tươi ăn năn tội chẳng kịp. Chớ gì sống chết con được giữ một lòng kính mến Chúa luôn. Amen.',
  // 10. Kinh Lạy Nữ Vương
  'Lạy Nữ Vương, Mẹ nhân lành, làm cho chúng con được sống, được vui, được cậy, thân lạy Mẹ! Chúng con, con cháu E-va ở chốn khách đày kêu đến cùng Bà; chúng con ở nơi khóc lóc than thở kêu khẩn Bà thương. Hỡi Ôi! Bà là Chúa bầu chúng con, xin ghé mắt thương xem chúng con. Đến sau khỏi đày, xin cho chúng con được thấy Đức Chúa Giêsu con lòng Bà gồm phúc lạ. Ôi khoan thay! Nhân thay! Dịu thay! Thánh Maria trọn đời đồng trinh. Amen.',
  // 11. Kinh Hãy Nhớ
  'Lạy Thánh Mẫu Maria nhân từ, xin hãy nhớ xưa nay chưa từng nghe có người nào chạy đến cùng Đức Mẹ, xin bầu chữa cứu giúp mà Đức Mẹ từ bỏ chẳng nhận lời. Nhân vì sự ấy, con hết lòng trông cậy than van chạy đến sấp mình xuống dưới chân Đức Mẹ là Nữ Đồng Trinh trên hết các kẻ đồng trinh, xin Đức Mẹ đoái đến con là kẻ tội lỗi. Lạy Mẹ là Mẹ Chúa Cứu Thế, xin chớ bỏ lời con kêu xin, một dủ lòng thương và nhậm lời con cùng. Amen.',
  // 12. Kinh Trông Cậy & Câu Lạy
  'Chúng con trông cậy Rất Thánh Đức Mẹ Chúa Trời, xin chớ chê, chớ bỏ lời chúng con nguyện trong cơn gian nan thiếu thốn, Đức Nữ Đồng Trinh hiển vinh sáng láng. Hằng chữa chúng con cho khỏi mọi sự dữ. Amen. Lạy Rất Thánh Trái Tim Đức Chúa Giêsu, thương xót chúng con. Lạy Trái Tim cực thanh cực tịnh Rất Thánh Đức Bà Maria, cầu cho chúng con. Lạy Ông Thánh Giuse là bạn thanh sạch Đức Bà Maria trọn đời đồng trinh, cầu cho chúng con.',
  // 13. Kinh Khấn Ông Thánh Giuse
  'Lạy Ông Thánh Giuse là Đấng che chở kẻ khó khăn, là gương mẫu cho các gia đình và là Đấng bảo trợ Hội Thánh. Xưa Cha đã tận tâm nuôi dưỡng Chúa Giêsu và gìn giữ Đức Mẹ Maria vượt qua muôn nỗi gian truân. Nay chúng con chạy đến cùng Cha, xin Cha thương cầu bầu cho gia đình chúng con luôn thuận hòa, công việc làm ăn lương thiện được bình an, và giữ vững đức tin trong mọi thử thách. Amen.',
  // 14. Kinh Lòng Chúa Thương Xót
  'Lạy Cha Hằng Hữu, con xin dâng lên Cha Mình và Máu, Linh Hồn và Thần Tính của Con rất yêu dấu Cha là Đức Giêsu Kitô, Chúa chúng con, để đền vì tội lỗi chúng con và toàn thế giới. Vì cuộc khổ nạn đau thương của Chúa Giêsu Kitô, xin Cha thương xót chúng con và toàn thế giới. Lạy Đấng Chí Thánh, là Thiên Chúa Toàn Năng Hằng Hữu, xin thương xót chúng con và toàn thế giới. Lạy Chúa Giêsu, con tín thác vào Chúa. Amen.',
  // 15. Kinh Hòa Bình (Thánh Phanxicô)
  'Lạy Chúa từ nhân, xin cho con biết mến yêu và phụng sự Chúa trong mọi người. Lạy Chúa, xin hãy dùng con như khí cụ bình an của Chúa: để con đem yêu thương vào nơi oán thù, đem thứ tha vào nơi lăng nhục, đem an hòa vào nơi tranh chấp, đem chân lý vào chốn lỗi lầm, đem tin kính vào nơi nghi nan, chiếu trông cậy vào nơi thất vọng, để con dọi ánh sáng vào nơi tối tăm, đem niềm vui đến chốn u sầu. Lạy Chúa, xin hãy dạy con: tìm an ủi người hơn được người ủi an, tìm hiểu biết người hơn được người hiểu biết, tìm yêu mến người hơn được người mến yêu. Vì chính khi hiến thân là khi được nhận lãnh, chính lúc quên mình là lúc gặp lại bản thân, vì chính khi thứ tha là khi được tha thứ, chính lúc chết đi là khi vui sống muôn đời. Amen.',
  // 16. Kinh Rước Lễ Thiêng Liêng
  'Lạy Chúa, con chẳng đáng Chúa ngự vào nhà con, nhưng xin Chúa phán một lời, thì linh hồn con sẽ lành mạnh. Lạy Đức Chúa Giê su, con tin thật Chúa ngự trong Phép Mình Thánh. Con kính mến Chúa trên hết mọi sự, cùng ước ao chịu lấy Chúa trong linh hồn con. Xin Chúa hãy ngự vào linh hồn con cách thiêng liêng, xin chớ để con lìa bỏ Chúa bao giờ. Amen.',
  // 17. Kinh Vực Sâu (Cầu Cho Các Linh Hồn)
  'Lạy Chúa, con ở dưới vực sâu kêu lên Chúa, xin Chúa hãy thương nhậm lời con kêu van, hãy lắng nghe tiếng con cầu xin. Nếu Chúa chấp tội nào ai rỗi được? Bởi Chúa hằng có lòng lành, cùng vì lời Chúa phán hứa, con đã trông cậy Chúa. Linh hồn con cậy vì lời hứa ấy thì đã trông cậy Chúa. Những kẻ làm dân Đức Chúa Trời đêm ngày hãy trông cậy Người cho liên, vì Người rất nhân lành hay thương vô cùng, sẽ tha hết mọi tội lỗi kẻ làm dân Người thay thảy. Lạy Chúa, xin ban cho các linh hồn được nghỉ ngơi đời đời, và được sáng soi vô cùng. Lạy Chúa, xin cứu lấy các linh hồn cho khỏi tù ngục mà được nghỉ yên. Amen.'
];

/**
 * Combined static TTS allowlist array for the Rosary and Catholic Prayer Book.
 */
const ROSARY_AND_PRAYERS_TTS_CORPUS = [
  ...ROSARY_CORE_SPOKEN_TEXTS,
  ...ROSARY_MYSTERY_SPOKEN_TEXTS,
  ...PRAYER_BOOK_SPOKEN_TEXTS
];

module.exports = {
  ROSARY_CORE_SPOKEN_TEXTS,
  ROSARY_MYSTERY_SPOKEN_TEXTS,
  PRAYER_BOOK_SPOKEN_TEXTS,
  ROSARY_AND_PRAYERS_TTS_CORPUS
};
