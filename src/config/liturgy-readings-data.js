/**
 * Pool of 14 Vietnamese Catholic First Readings (Bài Đọc I) from the Old and New
 * Testaments, independently randomized across every Holy Mass celebration.
 *
 * @module src/config/liturgy-readings-data
 */
'use strict';

/**
 * 14 full-length First Readings (Bài Đọc I) proclaimed by the Lector at the Ambo.
 */
const FIRST_READINGS_POOL = [
  // 1. Thư Thánh Phaolô gửi tín hữu Philipphê — Niềm vui và bình an trong Chúa
  {
    id: 'pl_4_4_9',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Philipphê (Pl 4, 4-9)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Philipphê. Anh em thân mến, anh em hãy vui luôn trong niềm vui của Chúa. Tôi nhắc lại một lần nữa: anh em hãy vui lên! Sao cho mọi người đều thấy anh em sống hiền hòa, rộng rãi. Chúa đã gần đến. Anh em đừng lo lắng gì cả, nhưng trong mọi hoàn cảnh, anh em cứ đem lời cầu khẩn, van xin và tạ ơn, mà giãi bày trước mặt Thiên Chúa những điều anh em thỉnh nguyện. Và bình an của Thiên Chúa, bình an vượt lên trên mọi hiểu biết, sẽ giữ cho lòng trí anh em được kết hợp với Đức Kitô Giê su. Ngoài ra, thưa anh em, những gì là chân thật, cao quý, những gì là chính trực, tinh tuyền, những gì là đáng mến và đem lại danh thơm tiếng tốt, thì xin anh em hãy để tâm suy nghĩ và đem ra thực hành; như thế, Thiên Chúa là nguồn bình an sẽ ở cùng anh em. Đó là Lời Chúa.'
  },
  // 2. Thư Thứ Nhất của Thánh Phêrô — Phó thác mọi nỗi âu lo cho Chúa
  {
    id: '1pr_5_6_11',
    title: 'Thư Thứ Nhất của Thánh Phêrô Tông Đồ (1 Pr 5, 6-11)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Phêrô Tông Đồ. Anh em thân mến, anh em hãy tự hạ mình xuống dưới bàn tay uy quyền của Thiên Chúa, để Người cất nhắc anh em khi đến thời Người đã định. Mọi nỗi âu lo của anh em, hãy trút cả cho Người, vì chính Người chăm sóc anh em. Anh em hãy sống tiết độ và tỉnh thức, đứng vững trong đức tin, và nhớ rằng anh em của mình trên khắp thế gian cũng đang trải qua những gian nan thử thách như vậy. Sau khi anh em chịu đau khổ một thời gian ngắn, chính Thiên Chúa là nguồn mọi ân sủng, Đấng đã kêu gọi anh em vào hưởng vinh quang đời đời của Người trong Đức Kitô, sẽ phục hồi, củng cố, tăng sức mạnh và đặt anh em trên nền tảng vững chắc. Quyền năng thuộc về Người đến muôn thuở muôn đời. Amen. Đó là Lời Chúa.'
  },
  // 3. Sách Ngôn Sứ Êdêkien — Chúa tự tay chăm sóc và băng bó đoàn chiên
  {
    id: 'ed_34_11_16',
    title: 'Sách Ngôn Sứ Êdêkien (Ed 34, 11-16)',
    text:
      'Bài trích Sách Ngôn Sứ Êdêkien. Đức Chúa là Thiên Chúa phán như sau: Đây, chính Ta sẽ chăm sóc chiên của Ta và thân hành kiểm điểm chúng. Như mục tử kiểm điểm đàn chiên của mình vào ngày ở giữa đoàn chiên bị tản mác thế nào, thì Ta cũng sẽ kiểm điểm chiên của Ta như vậy. Ta sẽ kéo chúng ra khỏi mọi nơi chúng đã bị tản mác vào ngày mây mù tối tăm. Chính Ta sẽ chăn dắt chiên của Ta trên đồng cỏ tốt tươi, và chính Ta sẽ cho chúng nằm nghỉ nơi rặng núi thanh bình. Con nào đi lạc, Ta sẽ đưa về; con nào bị thương, Ta sẽ băng bó; con nào đau yếu, Ta sẽ làm cho mạnh khỏe; con nào khỏe mạnh, Ta sẽ canh giữ; Ta sẽ chăn dắt chúng theo lẽ chính trực công minh. Đó là Lời Chúa.'
  },
  // 4. Sách Ngôn Sứ Isaia — Ai cậy trông vào Chúa sẽ tung cánh như phượng hoàng
  {
    id: 'is_40_28_31',
    title: 'Sách Ngôn Sứ Isaia (Is 40, 28-31)',
    text:
      'Bài trích Sách Ngôn Sứ Isaia. Ngươi không biết sao, ngươi không nghe nói sao? Đức Chúa là Thiên Chúa vĩnh cửu, là Đấng sáng tạo tận cùng cõi đất. Người không biết mệt mỏi, chẳng hề kiệt sức; trí khôn ngoan của Người thật khôn dò thấu. Chính Người ban sức mạnh cho kẻ mệt mỏi, và làm cho kẻ yếu sức nên cường tráng dồi dào. Thanh niên cũng có lúc mệt nhoài kiệt lực, trai tráng cũng có khi vấp ngã quỵ chân. Nhưng những ai cậy trông vào Đức Chúa thì được thêm sức mạnh không ngừng. Họ sẽ tung cánh bay cao như phượng hoàng; họ chạy hoài mà không biết mệt, và đi mãi mà chẳng thấy sờn lòng. Đó là Lời Chúa.'
  },
  // 5. Thư Thánh Phaolô gửi tín hữu Côlôxê — Mặc lấy tâm tình từ bi, nhân hậu và tha thứ
  {
    id: 'cl_3_12_17',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Côlôxê (Cl 3, 12-17)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Côlôxê. Anh em thân mến, anh em là những người được Thiên Chúa tuyển chọn, hiến thánh và yêu thương. Vì thế, anh em hãy mặc lấy những tâm tình từ bi, nhân hậu, khiêm nhu, hiền hòa và nhẫn nại. Hãy chịu đựng và tha thứ cho nhau, nếu trong anh em người này có điều gì phải trách móc người kia. Chúa đã tha thứ cho anh em, thì anh em cũng vậy, anh em phải tha thứ cho nhau. Trên hết mọi đức tính, anh em hãy có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Nguyện xin ơn bình an của Đức Kitô điều khiển tâm hồn anh em, và anh em hãy luôn sống trong tâm tình biết ơn. Phàm làm việc gì, bằng lời nói hay hành động, anh em hãy làm tất cả nhân danh Chúa Giê su, nhờ Người mà tạ ơn Thiên Chúa Cha. Đó là Lời Chúa.'
  },
  // 6. Thư Thánh Phaolô gửi tín hữu Êphêxô — Ăn ở như con cái ánh sáng
  {
    id: 'ep_5_8_20',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Êphêxô (Ep 5, 8-10. 19-20)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Êphêxô. Anh em thân mến, xưa anh em là bóng tối, nhưng nay anh em đã trở nên ánh sáng trong Chúa. Vậy anh em hãy ăn ở như con cái ánh sáng; mà hoa trái của ánh sáng là tất cả những gì tốt lành, công chính và chân thật. Anh em hãy tìm hiểu xem điều gì là đẹp lòng Chúa. Cùng nhau đối đáp bằng những bài thánh vịnh, thánh thi và thánh ca do Thần Khí linh hứng; anh em hãy đem cả tâm hồn mà ca hát chúc tụng Chúa. Trong mọi hoàn cảnh và vì mọi sự, anh em hãy nhân danh Đức Giê su Kitô, Chúa chúng ta, mà hằng dâng lời cảm tạ Thiên Chúa là Cha đến muôn thuở muôn đời. Đó là Lời Chúa.'
  },
  // 7. Thư Thứ Nhất gửi tín hữu Côrintô — Bài ca Đức Mến
  {
    id: '1cr_13_4_8',
    title: 'Thư Thứ Nhất Thánh Phaolô gửi tín hữu Côrintô (1 Cr 13, 4-8a)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Phaolô Tông Đồ gửi tín hữu Côrintô. Anh em thân mến, đức mến thì nhẫn nhục, hiền hậu, không ghen tương, không vênh vang, không tự đắc, không làm điều bất chính, không tìm tư lợi, không nóng giận, không nuôi hận thù, không mừng khi thấy sự gian ác, nhưng vui khi thấy điều chân thật. Đức mến tha thứ tất cả, tin tưởng tất cả, hy vọng tất cả, chịu đựng tất cả. Đức mến không bao giờ mất được. Hiện nay đức tin, đức cậy, đức mến, cả ba đều tồn tại, nhưng cao trọng hơn cả là đức mến. Đó là Lời Chúa.'
  },
  // 8. Thư gửi tín hữu Rôma — Không gì tách chúng ta khỏi tình yêu Thiên Chúa
  {
    id: 'rm_8_31_39',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Rôma (Rm 8, 31b-35. 37-39)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Rôma. Anh em thân mến, nếu Thiên Chúa phù trợ chúng ta, thì ai có thể chống lại chúng ta? Đấng đã không tha chính Con Một mình, nhưng còn trao nộp Con vì tất cả chúng ta, lẽ nào Người lại chẳng rộng ban mọi sự cho chúng ta cùng với Người Con ấy? Ai sẽ tách chúng ta ra khỏi tình yêu của Đức Kitô? Phải chăng là gian truân, khốn khổ, đói rách, hiểm nguy? Trong mọi thử thách ấy, chúng ta toàn thắng nhờ Đấng đã yêu mến chúng ta. Tôi xác tín rằng: dù sự chết hay sự sống, dù hiện tại hay tương lai, không có gì tách được chúng ta ra khỏi tình yêu của Thiên Chúa thể hiện nơi Đức Kitô Giê su, Chúa chúng ta. Đó là Lời Chúa.'
  },
  // 9. Sách Huấn Ca — Đạo hiếu thảo đối với cha mẹ
  {
    id: 'hc_3_2_6',
    title: 'Sách Huấn Ca về Đạo Hiếu Thảo (Hc 3, 2-6. 12-14)',
    text:
      'Bài trích Sách Huấn Ca. Đức Chúa làm cho người cha được vẻ vang vì con cái, và củng cố quyền của người mẹ trên đoàn con. Ai thảo kính cha thì bù đắp lỗi lầm, ai cung phụng mẹ thì tích trữ kho báu. Ai thảo kính cha sẽ được vui mừng vì con cái mình, khi cầu nguyện sẽ được Thiên Chúa nhậm lời. Ai tôn trọng cha sẽ được trường thọ, ai vâng lệnh Đức Chúa sẽ làm cho mẹ an vui. Con ơi, hãy săn sóc cha con khi người đến tuổi già, chớ làm người buồn tủi lúc người còn sống. Dù người có lú lẫn, con cũng hãy cảm thông, bởi vì lòng hiếu thảo đối với cha sẽ không bị lãng quên, nhưng sẽ xây dựng nhà con vững bền. Đó là Lời Chúa.'
  },
  // 10. Sách Ngôn Sứ Isaia — Lời Chúa làm trổ sinh hoa trái cứu độ
  {
    id: 'is_55_10_11',
    title: 'Sách Ngôn Sứ Isaia (Is 55, 10-11)',
    text:
      'Bài trích Sách Ngôn Sứ Isaia. Đức Chúa phán như sau: Cũng như mưa với tuyết sa xuống từ trời, không trở về trời nếu chưa thấm xuống đất, chưa làm cho đất phì nhiêu và đâm chồi nảy lộc, cho kẻ gieo có hạt giống, cho người đói có bánh ăn, thì Lời Ta phát ra từ miệng Ta cũng vậy: Lời đó sẽ không trở về với Ta nếu chưa đem lại kết quả, chưa thực hiện ý muốn của Ta, và chưa chu toàn sứ mạng Ta ủy thác. Đó là Lời Chúa.'
  },
  // 11. Thư Thứ Nhất của Thánh Gioan — Thiên Chúa là Tình Yêu
  {
    id: '1ga_4_7_12',
    title: 'Thư Thứ Nhất của Thánh Gioan Tông Đồ (1 Ga 4, 7-12)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Gioan Tông Đồ. Anh em thân mến, chúng ta hãy yêu thương nhau, vì tình yêu bắt nguồn từ Thiên Chúa. Phàm ai yêu thương, thì đã sinh ra từ Thiên Chúa và người ấy biết Thiên Chúa. Ai không yêu thương, thì không biết Thiên Chúa, vì Thiên Chúa là Tình Yêu. Tình yêu của Thiên Chúa đối với chúng ta được biểu lộ như thế này: Thiên Chúa đã sai Con Một đến thế gian để nhờ Con Một của Người mà chúng ta được sống. Anh em thân mến, nếu Thiên Chúa đã yêu thương chúng ta như thế, chúng ta cũng phải yêu thương nhau; nếu chúng ta yêu thương nhau, thì Thiên Chúa ở lại trong chúng ta, và tình yêu của Người nơi chúng ta mới nên hoàn hảo. Đó là Lời Chúa.'
  },
  // 12. Sách Ngôn Sứ Giêrêmia — Chương trình bình an và hy vọng của Thiên Chúa
  {
    id: 'gr_29_11_14',
    title: 'Sách Ngôn Sứ Giêrêmia (Gr 29, 11-14a)',
    text:
      'Bài trích Sách Ngôn Sứ Giêrêmia. Đức Chúa phán như sau: Chính Ta biết rõ những chương trình Ta hoạch định cho các ngươi, đó là chương trình bình an chứ không phải tai ương, để ban cho các ngươi một tương lai và một niềm hy vọng. Bấy giờ các ngươi kêu cầu Ta, các ngươi đến cầu nguyện với Ta, Ta sẽ nhậm lời các ngươi. Các ngươi sẽ tìm kiếm Ta và các ngươi sẽ thấy, bởi vì các ngươi hết lòng tìm kiếm Ta; Ta sẽ cho các ngươi gặp được Ta và dẫn đưa các ngươi về trong bình an. Đó là Lời Chúa.'
  },
  // 13. Thư của Thánh Giacôbê — Đón nhận và thực hành Lời Chúa
  {
    id: 'gc_1_17_22',
    title: 'Thư của Thánh Giacôbê Tông Đồ (Gc 1, 17-18. 21b-22)',
    text:
      'Bài trích Thư của Thánh Giacôbê Tông Đồ. Anh em thân mến, mọi ơn lành và mọi phúc lộc hoàn hảo đều do từ trên, đều tuôn xuống từ Cha là Đấng dựng nên muôn tinh tú; nơi Người không hề có sự thay đổi, cũng không có bóng dáng lúc thịnh lúc suy. Theo ý muốn của Người, Người đã dùng Lời chân lý mà sinh ra chúng ta, để chúng ta nên như của đầu mùa trong các tạo vật của Người. Với tâm hồn hiền hòa, anh em hãy đón nhận Lời đã được gieo vào lòng anh em, Lời có sức cứu độ linh hồn anh em. Anh em hãy đem Lời ấy ra thực hành, chứ đừng nghe suông mà thôi. Đó là Lời Chúa.'
  },
  // 14. Thư Thứ Nhất gửi tín hữu Thêxalônica — Vui mừng luôn mãi và cầu nguyện không ngừng
  {
    id: '1tx_5_16_24',
    title: 'Thư Thứ Nhất Thánh Phaolô gửi tín hữu Thêxalônica (1 Tx 5, 16-24)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Phaolô Tông Đồ gửi tín hữu Thêxalônica. Anh em thân mến, anh em hãy vui mừng luôn mãi và cầu nguyện không ngừng. Hãy tạ ơn trong mọi hoàn cảnh, anh em hãy làm như vậy, đó là điều Thiên Chúa muốn trong Đức Kitô Giê su. Anh em đừng dập tắt Thần Khí, hãy cân nhắc mọi sự: điều gì tốt thì giữ, còn điều xấu dưới bất cứ hình thức nào thì lánh cho xa. Nguyện chính Thiên Chúa là nguồn mạch bình an thánh hóa toàn diện con người anh em, để thần trí, tâm hồn và thân xác anh em được gìn giữ vẹn toàn. Đấng kêu gọi anh em là Đấng trung thành, Người sẽ thực hiện điều đó. Đó là Lời Chúa.'
  }
];

module.exports = {
  FIRST_READINGS_POOL
};
