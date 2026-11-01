// ============================================================================
// VIETNAMESE CATHOLIC LITURGICAL LECTIONARY, CONGREGATIONAL HYMN RANDOMIZER
// & 15-STEP HOLY MASS DIALOGUE BUILDER (Cha Chủ Tế • Đọc Sách • Cộng Đoàn)
// ============================================================================

const crypto = require('crypto');

// Pre-measured vocal entry timestamps (seekSec) & exact musical phrase-end durations (singDur)
// so every liturgical song starts right on the vocals and finishes cleanly at the end of a sung stanza/chorus
// before smoothly fading out prior to the Priest or Congregation speaking.
const HYMN_TRACK_PROFILES = {
  // 1. Ca Nhập Lễ (Mở Lễ Tập Thể)
  '11-ca-nhap-le-di-ve-nha-chua.mp3': {
    seekSec: 32.0,
    singDur: { fast: 22.5, standard: 49.5, solemn: 63.5 }
  },
  '15-ca-nhap-le-dep-thay.mp3': {
    seekSec: 16.6,
    singDur: { fast: 28.0, standard: 50.0, solemn: 61.0 }
  },
  '16-ca-nhap-le-chung-nhan-tinh-yeu.mp3': {
    seekSec: 15.5,
    singDur: { fast: 25.5, standard: 51.0, solemn: 59.0 }
  },

  // 2. Thánh Vịnh Đáp Ca Tập Thể
  '04-thanh-vinh-32.mp3': {
    seekSec: 18.0,
    singDur: { fast: 30.0, standard: 52.0, solemn: 58.0 }
  },
  '12-dap-ca-lang-nghe-loi-chua.mp3': {
    seekSec: 21.5,
    singDur: { fast: 31.5, standard: 52.5, solemn: 64.0 }
  },
  '17-dap-ca-chua-la-gia-nghiep.mp3': {
    seekSec: 32.0,
    singDur: { fast: 29.5, standard: 49.0, solemn: 57.0 }
  },

  // 3. Ca Dâng Lễ Tập Thể
  '13-ca-dang-le-xin-dang.mp3': {
    seekSec: 24.2,
    singDur: { fast: 25.0, standard: 50.0, solemn: 57.5 }
  },
  '18-ca-dang-le-hien-le-moi-top-ca.mp3': {
    seekSec: 15.5,
    singDur: { fast: 26.0, standard: 38.5, solemn: 66.5 }
  },
  '19-ca-dang-le-tam-tinh-dang-hien.mp3': {
    seekSec: 42.4,
    singDur: { fast: 31.6, standard: 46.6, solemn: 58.0 }
  },

  // 4. Ca Kết Lễ Tập Thể
  '14-ca-ket-le-tan-tung-hong-an.mp3': {
    seekSec: 25.5,
    singDur: { fast: 32.5, standard: 51.5, solemn: 58.5 }
  },
  '20-ca-ket-le-kinh-hoa-binh.mp3': {
    seekSec: 17.2,
    singDur: { fast: 24.5, standard: 43.5, solemn: 67.5 }
  },
  '21-ca-ket-le-khuc-cam-ta.mp3': {
    seekSec: 33.0,
    singDur: { fast: 24.0, standard: 41.5, solemn: 59.5 }
  },

  // Additional parish hymns if manually selected by Admin
  '02-ave-maria-thanh-ca.mp3': {
    seekSec: 10.5,
    singDur: { fast: 26.0, standard: 44.0, solemn: 58.0 }
  },
  '03-khi-con-quy-truoc-nhan-thanh.mp3': {
    seekSec: 12.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  },
  '05-bien-doi-doi-con.mp3': {
    seekSec: 8.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  },
  '06-tinh-chua-bien-doi-doi-con.mp3': {
    seekSec: 17.0,
    singDur: { fast: 26.0, standard: 46.0, solemn: 58.0 }
  },
  '07-tren-dinh-tabor.mp3': {
    seekSec: 14.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  },
  '08-nhu-nai-khat-suoi.mp3': {
    seekSec: 12.0,
    singDur: { fast: 28.0, standard: 48.0, solemn: 58.0 }
  },
  '09-linh-hon-tinh-lang-cau-nguyen.mp3': {
    seekSec: 12.0,
    singDur: { fast: 28.0, standard: 48.0, solemn: 58.0 }
  },
  '10-lay-chua-con-day.mp3': {
    seekSec: 10.8,
    singDur: { fast: 26.0, standard: 46.0, solemn: 58.0 }
  }
};

const CONGREGATIONAL_HYMN_POOLS = {
  entrance: {
    settingKey: 'massHymnEntrance',
    label: 'Ca Nhập Lễ Tập Thể',
    autoTagRegex: /nhap[-_\s]?le|\[ca\s*nhap\s*le/i,
    files: [
      '11-ca-nhap-le-di-ve-nha-chua.mp3',
      '15-ca-nhap-le-dep-thay.mp3',
      '16-ca-nhap-le-chung-nhan-tinh-yeu.mp3',
      '07-tren-dinh-tabor.mp3'
    ]
  },
  psalm: {
    settingKey: 'massHymnPsalm',
    label: 'Thánh Vịnh Đáp Ca Tập Thể',
    autoTagRegex: /dap[-_\s]?ca|thanh[-_\s]?vinh|\[dap\s*ca/i,
    files: [
      '04-thanh-vinh-32.mp3',
      '12-dap-ca-lang-nghe-loi-chua.mp3',
      '17-dap-ca-chua-la-gia-nghiep.mp3',
      '08-nhu-nai-khat-suoi.mp3',
      '09-linh-hon-tinh-lang-cau-nguyen.mp3'
    ]
  },
  offertory: {
    settingKey: 'massHymnOffertory',
    label: 'Ca Dâng Lễ Tập Thể',
    autoTagRegex: /dang[-_\s]?le|\[ca\s*dang\s*le/i,
    files: [
      '13-ca-dang-le-xin-dang.mp3',
      '18-ca-dang-le-hien-le-moi-top-ca.mp3',
      '19-ca-dang-le-tam-tinh-dang-hien.mp3',
      '03-khi-con-quy-truoc-nhan-thanh.mp3',
      '05-bien-doi-doi-con.mp3',
      '10-lay-chua-con-day.mp3'
    ]
  },
  recessional: {
    settingKey: 'massHymnRecessional',
    label: 'Ca Kết Lễ Tập Thể',
    autoTagRegex: /ket[-_\s]?le|\[ca\s*ket\s*le/i,
    files: [
      '14-ca-ket-le-tan-tung-hong-an.mp3',
      '20-ca-ket-le-kinh-hoa-binh.mp3',
      '21-ca-ket-le-khuc-cam-ta.mp3',
      '02-ave-maria-thanh-ca.mp3',
      '06-tinh-chua-bien-doi-doi-con.mp3'
    ]
  }
};

// Authentic Responsorial Psalm titles & refrains paired to each sung Đáp Ca track
const PSALM_REFRAINS_BY_TRACK = {
  '04-thanh-vinh-32.mp3': {
    psalmTitle: 'Thánh Vịnh 32 — Phúc Thay Dân Được Chúa Chọn',
    refrain: 'Lạy Chúa, xin tỏ lòng từ bi Chúa cho chúng con, như chúng con hằng đặt niềm cậy trông nơi Chúa.'
  },
  '12-dap-ca-lang-nghe-loi-chua.mp3': {
    psalmTitle: 'Thánh Vịnh 94 — Lắng Nghe Lời Chúa',
    refrain: 'Ngày hôm nay, ước gì anh em lắng nghe tiếng Chúa, và đừng cứng lòng như tổ phụ xưa.'
  },
  '17-dap-ca-chua-la-gia-nghiep.mp3': {
    psalmTitle: 'Thánh Vịnh 15 — Chúa Là Gia Nghiệp Đời Con',
    refrain: 'Lạy Chúa, Chúa là phần sản nghiệp con được hưởng, là chén phúc lộc dành cho con.'
  },
  '08-nhu-nai-khat-suoi.mp3': {
    psalmTitle: 'Thánh Vịnh 41 — Như Nai Khát Nguồn Suối',
    refrain: 'Như nai rừng khát mong tìm về nguồn suối trong, linh hồn con khao khát Chúa, lạy Thiên Chúa hằng sống.'
  },
  '09-linh-hon-tinh-lang-cau-nguyen.mp3': {
    psalmTitle: 'Thánh Vịnh 61 — Tâm Hồn Tĩnh Lặng Nơi Chúa',
    refrain: 'Chỉ trong Thiên Chúa mà thôi, hồn con mới được nghỉ ngơi yên hàn; ơn cứu độ của con bởi Người mà đến.'
  }
};

const EXTRA_PSALM_REFRAINS = [
  {
    id: 'ps_22',
    psalmTitle: 'Thánh Vịnh 22 — Chúa Chăn Nuôi Tôi',
    refrain: 'Chúa là Mục Tử chăn dắt tôi, tôi chẳng thiếu thốn chi; trên đồng cỏ xanh tươi Người cho tôi nằm nghỉ.'
  },
  {
    id: 'ps_102',
    psalmTitle: 'Thánh Vịnh 102 — Chúa Giàu Lòng Từ Bi Thương Xót',
    refrain: 'Chúa là Đấng từ bi và nhân hậu, Người chậm giận và giàu tình thương.'
  },
  {
    id: 'ps_26',
    psalmTitle: 'Thánh Vịnh 26 — Chúa Là Nguồn Ánh Sáng Và Ơn Cứu Độ',
    refrain: 'Chúa là nguồn ánh sáng và ơn cứu độ của tôi, tôi còn sợ người nào?'
  }
];

// ============================================================================
// 14 INDEPENDENT FIRST READINGS POOL (BÀI ĐỌC I — RANDOMIZED EVERY MASS)
// ============================================================================
const FIRST_READINGS_POOL = [
  {
    id: 'pl_4_4_9',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Philipphê (Pl 4, 4-9)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Philipphê. Anh em thân mến, anh em hãy vui luôn trong niềm vui của Chúa. Tôi nhắc lại một lần nữa: anh em hãy vui lên! Sao cho mọi người đều thấy anh em sống hiền hòa, rộng rãi. Chúa đã gần đến. Anh em đừng lo lắng gì cả, nhưng trong mọi hoàn cảnh, anh em cứ đem lời cầu khẩn, van xin và tạ ơn, mà giãi bày trước mặt Thiên Chúa những điều anh em thỉnh nguyện. Và bình an của Thiên Chúa, bình an vượt lên trên mọi hiểu biết, sẽ giữ cho lòng trí anh em được kết hợp với Đức Kitô Giê su. Ngoài ra, thưa anh em, những gì là chân thật, cao quý, những gì là chính trực, tinh tuyền, những gì là đáng mến và đem lại danh thơm tiếng tốt, thì xin anh em hãy để tâm suy nghĩ và đem ra thực hành; như thế, Thiên Chúa là nguồn bình an sẽ ở cùng anh em. Đó là Lời Chúa.'
  },
  {
    id: '1pr_5_6_11',
    title: 'Thư Thứ Nhất của Thánh Phêrô Tông Đồ (1 Pr 5, 6-11)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Phêrô Tông Đồ. Anh em thân mến, anh em hãy tự hạ mình xuống dưới bàn tay uy quyền của Thiên Chúa, để Người cất nhắc anh em khi đến thời Người đã định. Mọi nỗi âu lo của anh em, hãy trút cả cho Người, vì chính Người chăm sóc anh em. Anh em hãy sống tiết độ và tỉnh thức, đứng vững trong đức tin, và nhớ rằng anh em của mình trên khắp thế gian cũng đang trải qua những gian nan thử thách như vậy. Sau khi anh em chịu đau khổ một thời gian ngắn, chính Thiên Chúa là nguồn mọi ân sủng, Đấng đã kêu gọi anh em vào hưởng vinh quang đời đời của Người trong Đức Kitô, sẽ phục hồi, củng cố, tăng sức mạnh và đặt anh em trên nền tảng vững chắc. Quyền năng thuộc về Người đến muôn thuở muôn đời. Amen. Đó là Lời Chúa.'
  },
  {
    id: 'ed_34_11_16',
    title: 'Sách Ngôn Sứ Êdêkien (Ed 34, 11-16)',
    text:
      'Bài trích Sách Ngôn Sứ Êdêkien. Đức Chúa là Thiên Chúa phán như sau: Đây, chính Ta sẽ chăm sóc chiên của Ta và thân hành kiểm điểm chúng. Như mục tử kiểm điểm đàn chiên của mình vào ngày ở giữa đoàn chiên bị tản mác thế nào, thì Ta cũng sẽ kiểm điểm chiên của Ta như vậy. Ta sẽ kéo chúng ra khỏi mọi nơi chúng đã bị tản mác vào ngày mây mù tối tăm. Chính Ta sẽ chăn dắt chiên của Ta trên đồng cỏ tốt tươi, và chính Ta sẽ cho chúng nằm nghỉ nơi rặng núi thanh bình. Con nào đi lạc, Ta sẽ đưa về; con nào bị thương, Ta sẽ băng bó; con nào đau yếu, Ta sẽ làm cho mạnh khỏe; con nào khỏe mạnh, Ta sẽ canh giữ; Ta sẽ chăn dắt chúng theo lẽ chính trực công minh. Đó là Lời Chúa.'
  },
  {
    id: 'is_40_28_31',
    title: 'Sách Ngôn Sứ Isaia (Is 40, 28-31)',
    text:
      'Bài trích Sách Ngôn Sứ Isaia. Ngươi không biết sao, ngươi không nghe nói sao? Đức Chúa là Thiên Chúa vĩnh cửu, là Đấng sáng tạo tận cùng cõi đất. Người không biết mệt mỏi, chẳng hề kiệt sức; trí khôn ngoan của Người thật khôn dò thấu. Chính Người ban sức mạnh cho kẻ mệt mỏi, và làm cho kẻ yếu sức nên cường tráng dồi dào. Thanh niên cũng có lúc mệt nhoài kiệt lực, trai tráng cũng có khi vấp ngã quỵ chân. Nhưng những ai cậy trông vào Đức Chúa thì được thêm sức mạnh không ngừng. Họ sẽ tung cánh bay cao như phượng hoàng; họ chạy hoài mà không biết mệt, và đi mãi mà chẳng thấy sờn lòng. Đó là Lời Chúa.'
  },
  {
    id: 'cl_3_12_17',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Côlôxê (Cl 3, 12-17)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Côlôxê. Anh em thân mến, anh em là những người được Thiên Chúa tuyển chọn, hiến thánh và yêu thương. Vì thế, anh em hãy mặc lấy những tâm tình từ bi, nhân hậu, khiêm nhu, hiền hòa và nhẫn nại. Hãy chịu đựng và tha thứ cho nhau, nếu trong anh em người này có điều gì phải trách móc người kia. Chúa đã tha thứ cho anh em, thì anh em cũng vậy, anh em phải tha thứ cho nhau. Trên hết mọi đức tính, anh em hãy có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Nguyện xin ơn bình an của Đức Kitô điều khiển tâm hồn anh em, và anh em hãy luôn sống trong tâm tình biết ơn. Phàm làm việc gì, bằng lời nói hay hành động, anh em hãy làm tất cả nhân danh Chúa Giê su, nhờ Người mà tạ ơn Thiên Chúa Cha. Đó là Lời Chúa.'
  },
  {
    id: 'ep_5_8_20',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Êphêxô (Ep 5, 8-10. 19-20)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Êphêxô. Anh em thân mến, xưa anh em là bóng tối, nhưng nay anh em đã trở nên ánh sáng trong Chúa. Vậy anh em hãy ăn ở như con cái ánh sáng; mà hoa trái của ánh sáng là tất cả những gì tốt lành, công chính và chân thật. Anh em hãy tìm hiểu xem điều gì là đẹp lòng Chúa. Cùng nhau đối đáp bằng những bài thánh vịnh, thánh thi và thánh ca do Thần Khí linh hứng; anh em hãy đem cả tâm hồn mà ca hát chúc tụng Chúa. Trong mọi hoàn cảnh và vì mọi sự, anh em hãy nhân danh Đức Giê su Kitô, Chúa chúng ta, mà hằng dâng lời cảm tạ Thiên Chúa là Cha đến muôn thuở muôn đời. Đó là Lời Chúa.'
  },
  {
    id: '1cr_13_4_8',
    title: 'Thư Thứ Nhất Thánh Phaolô gửi tín hữu Côrintô (1 Cr 13, 4-8a)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Phaolô Tông Đồ gửi tín hữu Côrintô. Anh em thân mến, đức mến thì nhẫn nhục, hiền hậu, không ghen tương, không vênh vang, không tự đắc, không làm điều bất chính, không tìm tư lợi, không nóng giận, không nuôi hận thù, không mừng khi thấy sự gian ác, nhưng vui khi thấy điều chân thật. Đức mến tha thứ tất cả, tin tưởng tất cả, hy vọng tất cả, chịu đựng tất cả. Đức mến không bao giờ mất được. Hiện nay đức tin, đức cậy, đức mến, cả ba đều tồn tại, nhưng cao trọng hơn cả là đức mến. Đó là Lời Chúa.'
  },
  {
    id: 'rm_8_31_39',
    title: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Rôma (Rm 8, 31b-35. 37-39)',
    text:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Rôma. Anh em thân mến, nếu Thiên Chúa phù trợ chúng ta, thì ai có thể chống lại chúng ta? Đấng đã không tha chính Con Một mình, nhưng còn trao nộp Con vì tất cả chúng ta, lẽ nào Người lại chẳng rộng ban mọi sự cho chúng ta cùng với Người Con ấy? Ai sẽ tách chúng ta ra khỏi tình yêu của Đức Kitô? Phải chăng là gian truân, khốn khổ, đói rách, hiểm nguy? Trong mọi thử thách ấy, chúng ta toàn thắng nhờ Đấng đã yêu mến chúng ta. Tôi xác tín rằng: dù sự chết hay sự sống, dù hiện tại hay tương lai, không có gì tách được chúng ta ra khỏi tình yêu của Thiên Chúa thể hiện nơi Đức Kitô Giê su, Chúa chúng ta. Đó là Lời Chúa.'
  },
  {
    id: 'hc_3_2_6',
    title: 'Sách Huấn Ca về Đạo Hiếu Thảo (Hc 3, 2-6. 12-14)',
    text:
      'Bài trích Sách Huấn Ca. Đức Chúa làm cho người cha được vẻ vang vì con cái, và củng cố quyền của người mẹ trên đoàn con. Ai thảo kính cha thì bù đắp lỗi lầm, ai cung phụng mẹ thì tích trữ kho báu. Ai thảo kính cha sẽ được vui mừng vì con cái mình, khi cầu nguyện sẽ được Thiên Chúa nhậm lời. Ai tôn trọng cha sẽ được trường thọ, ai vâng lệnh Đức Chúa sẽ làm cho mẹ an vui. Con ơi, hãy săn sóc cha con khi người đến tuổi già, chớ làm người buồn tủi lúc người còn sống. Dù người có lú lẫn, con cũng hãy cảm thông, bởi vì lòng hiếu thảo đối với cha sẽ không bị lãng quên, nhưng sẽ xây dựng nhà con vững bền. Đó là Lời Chúa.'
  },
  {
    id: 'is_55_10_11',
    title: 'Sách Ngôn Sứ Isaia (Is 55, 10-11)',
    text:
      'Bài trích Sách Ngôn Sứ Isaia. Đức Chúa phán như sau: Cũng như mưa với tuyết sa xuống từ trời, không trở về trời nếu chưa thấm xuống đất, chưa làm cho đất phì nhiêu và đâm chồi nảy lộc, cho kẻ gieo có hạt giống, cho người đói có bánh ăn, thì Lời Ta phát ra từ miệng Ta cũng vậy: Lời đó sẽ không trở về với Ta nếu chưa đem lại kết quả, chưa thực hiện ý muốn của Ta, và chưa chu toàn sứ mạng Ta ủy thác. Đó là Lời Chúa.'
  },
  {
    id: '1ga_4_7_12',
    title: 'Thư Thứ Nhất của Thánh Gioan Tông Đồ (1 Ga 4, 7-12)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Gioan Tông Đồ. Anh em thân mến, chúng ta hãy yêu thương nhau, vì tình yêu bắt nguồn từ Thiên Chúa. Phàm ai yêu thương, thì đã sinh ra từ Thiên Chúa và người ấy biết Thiên Chúa. Ai không yêu thương, thì không biết Thiên Chúa, vì Thiên Chúa là Tình Yêu. Tình yêu của Thiên Chúa đối với chúng ta được biểu lộ như thế này: Thiên Chúa đã sai Con Một đến thế gian để nhờ Con Một của Người mà chúng ta được sống. Anh em thân mến, nếu Thiên Chúa đã yêu thương chúng ta như thế, chúng ta cũng phải yêu thương nhau; nếu chúng ta yêu thương nhau, thì Thiên Chúa ở lại trong chúng ta, và tình yêu của Người nơi chúng ta mới nên hoàn hảo. Đó là Lời Chúa.'
  },
  {
    id: 'gr_29_11_14',
    title: 'Sách Ngôn Sứ Giêrêmia (Gr 29, 11-14a)',
    text:
      'Bài trích Sách Ngôn Sứ Giêrêmia. Đức Chúa phán như sau: Chính Ta biết rõ những chương trình Ta hoạch định cho các ngươi, đó là chương trình bình an chứ không phải tai ương, để ban cho các ngươi một tương lai và một niềm hy vọng. Bấy giờ các ngươi kêu cầu Ta, các ngươi đến cầu nguyện với Ta, Ta sẽ nhậm lời các ngươi. Các ngươi sẽ tìm kiếm Ta và các ngươi sẽ thấy, bởi vì các ngươi hết lòng tìm kiếm Ta; Ta sẽ cho các ngươi gặp được Ta và dẫn đưa các ngươi về trong bình an. Đó là Lời Chúa.'
  },
  {
    id: 'gc_1_17_22',
    title: 'Thư của Thánh Giacôbê Tông Đồ (Gc 1, 17-18. 21b-22)',
    text:
      'Bài trích Thư của Thánh Giacôbê Tông Đồ. Anh em thân mến, mọi ơn lành và mọi phúc lộc hoàn hảo đều do từ trên, đều tuôn xuống từ Cha là Đấng dựng nên muôn tinh tú; nơi Người không hề có sự thay đổi, cũng không có bóng dáng lúc thịnh lúc suy. Theo ý muốn của Người, Người đã dùng Lời chân lý mà sinh ra chúng ta, để chúng ta nên như của đầu mùa trong các tạo vật của Người. Với tâm hồn hiền hòa, anh em hãy đón nhận Lời đã được gieo vào lòng anh em, Lời có sức cứu độ linh hồn anh em. Anh em hãy đem Lời ấy ra thực hành, chứ đừng nghe suông mà thôi. Đó là Lời Chúa.'
  },
  {
    id: '1tx_5_16_24',
    title: 'Thư Thứ Nhất Thánh Phaolô gửi tín hữu Thêxalônica (1 Tx 5, 16-24)',
    text:
      'Bài trích Thư Thứ Nhất của Thánh Phaolô Tông Đồ gửi tín hữu Thêxalônica. Anh em thân mến, anh em hãy vui mừng luôn mãi và cầu nguyện không ngừng. Hãy tạ ơn trong mọi hoàn cảnh, anh em hãy làm như vậy, đó là điều Thiên Chúa muốn trong Đức Kitô Giê su. Anh em đừng dập tắt Thần Khí, hãy cân nhắc mọi sự: điều gì tốt thì giữ, còn điều xấu dưới bất cứ hình thức nào thì lánh cho xa. Nguyện chính Thiên Chúa là nguồn mạch bình an thánh hóa toàn diện con người anh em, để thần trí, tâm hồn và thân xác anh em được gìn giữ vẹn toàn. Đấng kêu gọi anh em là Đấng trung thành, Người sẽ thực hiện điều đó. Đó là Lời Chúa.'
  }
];

// ============================================================================
// 12 FULL-LENGTH LITURGICAL LECTIONARY SETS (Gospels, Homilies, Collects, Prayers)
// ============================================================================
const LITURGY_SETS = [
  {
    id: 'peace_of_christ',
    themeTitle: 'Sự Bình An Của Chúa Kitô Giữa Đời Thường',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa toàn năng hằng hữu, Chúa là nguồn mạch mọi sự bình an chân thật. Xin thương nhìn đến cộng đoàn chúng con đang quy tụ nơi đây, ban cho mọi gia đình ơn mạnh khỏe, thuận hòa và vững lòng cậy trông giữa bao thử thách của cuộc sống. Chúng con cầu xin nhờ Đức Giê su Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con.',
    firstReadingTitle: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Philipphê (Pl 4, 4-9)',
    firstReadingText:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Philipphê. Anh em thân mến, anh em hãy vui luôn trong niềm vui của Chúa. Tôi nhắc lại một lần nữa: anh em hãy vui lên! Sao cho mọi người đều thấy anh em sống hiền hòa, rộng rãi. Chúa đã gần đến. Anh em đừng lo lắng gì cả, nhưng trong mọi hoàn cảnh, anh em cứ đem lời cầu khẩn, van xin và tạ ơn, mà giãi bày trước mặt Thiên Chúa những điều anh em thỉnh nguyện. Và bình an của Thiên Chúa, bình an vượt lên trên mọi hiểu biết, sẽ giữ cho lòng trí anh em được kết hợp với Đức Kitô Giê su. Ngoài ra, thưa anh em, những gì là chân thật, cao quý, những gì là chính trực, tinh tuyền, những gì là đáng mến và đem lại danh thơm tiếng tốt, thì xin anh em hãy để tâm suy nghĩ và đem ra thực hành; như thế, Thiên Chúa là nguồn bình an sẽ ở cùng anh em. Đó là Lời Chúa.',
    alleluiaVerse:
      'Alleluia, Alleluia! Chúa phán: Thầy để lại bình an cho anh em, Thầy ban bình an của Thầy cho anh em. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Gioan.',
    gospelSummary: 'Ga 14, 23-29 — "Thầy để lại bình an cho anh em, lòng anh em đừng xao xuyến cũng đừng sợ hãi."',
    gospelText:
      'Khi ấy, Đức Giê su nói với các môn đệ rằng: Ai yêu mến Thầy, thì sẽ giữ lời Thầy. Cha của Thầy sẽ yêu mến người ấy. Cha của Thầy và Thầy sẽ đến và ở lại với người ấy. Đấng Bảo Trợ là Thánh Thần mà Chúa Cha sẽ sai đến nhân danh Thầy, Đấng ấy sẽ dạy anh em mọi điều và sẽ làm cho anh em nhớ lại mọi điều Thầy đã nói với anh em. Thầy để lại bình an cho anh em, Thầy ban bình an của Thầy cho anh em. Thầy ban cho anh em không theo kiểu thế gian. Lòng anh em đừng xao xuyến cũng đừng sợ hãi. Anh em đã nghe Thầy nói: Thầy ra đi và Thầy sẽ trở lại với anh em. Nếu anh em yêu mến Thầy, thì hẳn anh em đã vui mừng vì Thầy đi về cùng Chúa Cha. Đó là Lời Chúa.',
    homilyText:
      'Anh chị em rất thân mến, Lời Chúa hôm nay chạm đến khát vọng sâu thẳm nhất của mỗi người chúng ta, đó là sự bình an. Trong nhịp sống hối hả hằng ngày, có biết bao đêm chúng ta trăn trở vì công việc mưu sinh, vì sức khỏe của cha mẹ già, hay vì tương lai của con cái. Thế nhưng Chúa Giê su khẳng định rằng: bình an của Chúa không phải là một cuộc đời không có sóng gió, mà là sự vững tâm tuyệt đối vì biết có Chúa cùng đi với mình giữa cơn sóng gió ấy. Như lời Thánh Phaolô Tông Đồ hằng nhắn nhủ các tín hữu, anh chị em đừng giữ nỗi lo một mình, hãy đem tất cả giãi bày trước bàn thờ Chúa bằng lời cầu nguyện và tâm tình tạ ơn. Nguyện xin bình an dịu hiền của Chúa Kitô ôm ấp và chữa lành từng gia đình anh chị em trong giờ lễ này.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho ông bà, cha mẹ và những người thân yêu trong mọi gia đình: xin Chúa ban ơn trường thọ, sức khỏe dồi dào và tâm hồn luôn an vui. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những ai đang gặp khó khăn trong công việc, bệnh tật hoặc cô đơn: xin Chúa nâng đỡ, mở lối và ban ơn bình an vượt qua mọi gian truân. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho cộng đoàn chúng ta đang hiệp thông trong Thánh Lễ này: xin Chúa ban ơn đức tin vững vàng và giữ gìn mọi gia đình luôn bình an trong tình thương Chúa. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'divine_providence',
    themeTitle: 'Phó Thác Lo Âu Nơi Quan Phòng Từ Ái Của Thiên Chúa',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Cha nhân lành, Cha chăm sóc cả chim trời và hoa cỏ đồng nội bằng tình thương khôn tả. Xin dạy chúng con biết đặt trọn niềm tín thác nơi bàn tay quan phòng của Cha, để trong mọi biến cố cuộc đời chúng con luôn tìm thấy niềm hy vọng và ơn cứu độ. Chúng con cầu xin nhờ Đức Giê su Kitô, Con Chúa, Chúa chúng con.',
    firstReadingTitle: 'Thư Thứ Nhất của Thánh Phêrô Tông Đồ (1 Pr 5, 6-11)',
    firstReadingText:
      'Bài trích Thư Thứ Nhất của Thánh Phêrô Tông Đồ. Anh em thân mến, anh em hãy tự hạ mình xuống dưới bàn tay uy quyền của Thiên Chúa, để Người cất nhắc anh em khi đến thời Người đã định. Mọi nỗi âu lo của anh em, hãy trút cả cho Người, vì chính Người chăm sóc anh em. Anh em hãy sống tiết độ và tỉnh thức, đứng vững trong đức tin, và nhớ rằng anh em của mình trên khắp thế gian cũng đang trải qua những gian nan thử thách như vậy. Sau khi anh em chịu đau khổ một thời gian ngắn, chính Thiên Chúa là nguồn mọi ân sủng, Đấng đã kêu gọi anh em vào hưởng vinh quang đời đời của Người trong Đức Kitô, sẽ phục hồi, củng cố, tăng sức mạnh và đặt anh em trên nền tảng vững chắc. Quyền năng thuộc về Người đến muôn thuở muôn đời. Amen. Đó là Lời Chúa.',
    alleluiaVerse:
      'Alleluia, Alleluia! Mọi nỗi âu lo của anh em, hãy trút cả cho Chúa, vì chính Người hằng chăm sóc anh em. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Matthêu.',
    gospelSummary: 'Mt 6, 25-34 — "Trước hết hãy tìm kiếm Nước Thiên Chúa và đức công chính của Người."',
    gospelText:
      'Khi ấy, Đức Giê su nói với các môn đệ rằng: Thầy bảo cho anh em biết, đừng lo cho mạng sống lấy gì mà ăn, cũng đừng lo cho thân thể lấy gì mà mặc. Mạng sống chẳng trọng hơn của ăn, và thân thể chẳng trọng hơn áo mặc sao? Hãy xem chim trời: chúng không gieo, không gặt, không thu tích vào kho; thế mà Cha anh em trên trời vẫn nuôi chúng. Anh em lại chẳng quý giá hơn chúng sao? Và sao anh em lại lo lắng về áo mặc? Hãy ngắm xem hoa huệ ngoài đồng mọc lên thế nào: chúng không làm lụng, không kéo sợi; thế mà ngay cả vua Salômôn vinh hoa tột bậc cũng không mặc đẹp bằng một bông hoa ấy. Vậy Cha anh em trên trời thừa biết anh em cần tất cả những thứ đó. Trước hết hãy tìm kiếm Nước Thiên Chúa và đức công chính của Người, còn tất cả những thứ kia, Người sẽ thêm cho. Đó là Lời Chúa.',
    homilyText:
      'Kính thưa cộng đoàn, hình ảnh chim trời và bông hoa huệ ngoài đồng mà Chúa Giê su gợi lên trong Tin Mừng hôm nay đẹp và bình yên biết bao. Chúa không bảo chúng ta lười biếng hay buông xuôi trách nhiệm làm ăn hằng ngày, nhưng Chúa muốn giải thoát chúng ta khỏi nỗi sợ hãi làm kiệt quệ tâm hồn. Có những việc nằm trong khả năng đôi tay chúng ta, ta hãy cố gắng hết lòng; còn những gì vượt quá sức người, xin hãy biết trao phó cho Thiên Chúa như lời Thánh Phêrô dạy: mọi nỗi âu lo, hãy trút cả cho Người. Khi đặt Thiên Chúa và đời sống ngay lành lên hàng đầu, tâm hồn ta sẽ sáng suốt, gia đạo sẽ êm ấm, và chính Chúa sẽ dẫn lối cho công ăn việc làm của anh chị em được hanh thông, đủ đầy.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho công ăn việc làm và đời sống mưu sinh của các gia đình: xin Chúa chúc lành cho lao công vất vả của mỗi người được trổ sinh hoa trái tốt lành. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho các bạn trẻ đang lập nghiệp và học tập phương xa: xin Chúa giữ gìn đức tin vững vàng và luôn gặp được người lành nâng đỡ. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho linh hồn tổ tiên, ông bà cha mẹ đã qua đời: xin Chúa thương tha thứ mọi lỗi lầm và đón nhận các ngài vào hưởng phúc trường sinh. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'good_shepherd',
    themeTitle: 'Chúa Là Mục Tử Nhân Lành Chăn Dắt Đời Con',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa toàn năng, Chúa đã sai Đức Giê su Con Một Chúa đến làm vị Mục Tử nhân lành tìm kiếm và băng bó đoàn chiên. Xin dẫn đưa tất cả chúng con về bên đồng cỏ xanh tươi của tình thương Chúa, để không một ai trong gia đình chúng con phải lạc bước bơ vơ. Chúng con cầu xin nhờ Đức Giê su Kitô, Chúa chúng con.',
    firstReadingTitle: 'Sách Ngôn Sứ Êdêkien (Ed 34, 11-16)',
    firstReadingText:
      'Bài trích Sách Ngôn Sứ Êdêkien. Đức Chúa là Thiên Chúa phán như sau: Đây, chính Ta sẽ chăm sóc chiên của Ta và thân hành kiểm điểm chúng. Như mục tử kiểm điểm đàn chiên của mình vào ngày ở giữa đoàn chiên bị tản mác thế nào, thì Ta cũng sẽ kiểm điểm chiên của Ta như vậy. Ta sẽ kéo chúng ra khỏi mọi nơi chúng đã bị tản mác vào ngày mây mù tối tăm. Chính Ta sẽ chăn dắt chiên của Ta trên đồng cỏ tốt tươi, và chính Ta sẽ cho chúng nằm nghỉ nơi rặng núi thanh bình. Con nào đi lạc, Ta sẽ đưa về; con nào bị thương, Ta sẽ băng bó; con nào đau yếu, Ta sẽ làm cho mạnh khỏe; con nào khỏe mạnh, Ta sẽ canh giữ; Ta sẽ chăn dắt chúng theo lẽ chính trực công minh. Đó là Lời Chúa.',
    alleluiaVerse:
      'Alleluia, Alleluia! Chúa phán: Ta là Mục Tử nhân lành, Ta biết chiên của Ta và chiên của Ta biết Ta. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Gioan.',
    gospelSummary: 'Ga 10, 11-16 — "Tôi là Mục Tử nhân lành. Mục Tử nhân lành hy sinh mạng sống mình cho đoàn chiên."',
    gospelText:
      'Khi ấy, Đức Giê su phán rằng: Tôi là Mục Tử nhân lành. Mục Tử nhân lành hy sinh mạng sống mình cho đoàn chiên. Người làm thuê, vì không phải là mục tử, và vì chiên không thuộc về anh, nên khi thấy sói đến, anh bỏ chiên mà chạy; sói vồ lấy chiên và làm cho chiên tán loạn. Còn Tôi, Tôi là Mục Tử nhân lành. Tôi biết chiên của Tôi, và chiên của Tôi biết Tôi, như Chúa Cha biết Tôi và Tôi biết Chúa Cha, và Tôi hy sinh mạng sống mình cho đoàn chiên. Tôi còn có những chiên khác không thuộc ràn này. Tôi cũng phải đưa chúng về. Chúng sẽ nghe tiếng Tôi. Và sẽ chỉ có một đoàn chiên và một Mục Tử. Đó là Lời Chúa.',
    homilyText:
      'Anh chị em thân mến, câu nói của Chúa Giê su: Tôi biết chiên của Tôi, là một lời an ủi vô bờ bến cho mỗi người đang hiệp thông trong ngôi thánh đường này. Giữa dòng đời hàng triệu con người, đôi khi ta cảm thấy mình nhỏ bé và chẳng ai thấu hiểu nỗi đau riêng của mình. Nhưng Thiên Chúa biết rõ tên thánh, biết rõ hoàn cảnh gia đình, biết cả những giọt nước mắt thầm lặng mà anh chị em chưa từng kể với ai. Như ngôn sứ Êdêkien diễn tả, con nào bị thương Chúa sẽ băng bó, con nào yếu mệt Chúa sẽ ấp ủ chữa lành. Trong Thánh Lễ này, xin anh chị em hãy để vị Mục Tử nhân lành đặt tay chúc lành trên vết thương lòng của mình, để ta được nghỉ ngơi thật sự bên trái tim từ bi của Chúa.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho Hội Thánh, Đức Giáo Hoàng, các Giám mục và Linh mục: xin Chúa ban ơn khôn ngoan và lòng nhiệt thành để các ngài luôn hết lòng chăn dắt đoàn dân Chúa. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những người đang đau ốm nơi bệnh viện hay tại gia đình: xin bàn tay từ mẫu của Chúa xoa dịu cơn đau và ban ơn mau chóng bình phục. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những tâm hồn đang buồn phiền hay mỏi mệt giữa cuộc sống: xin Chúa là Mục Tử nhân lành vỗ về an ủi và dẫn đưa về bến bờ bình an. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'come_to_me_rest',
    themeTitle: 'Hãy Đến Cùng Chúa Khi Mỏi Mệt Và Gánh Nặng',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Chúa là sức mạnh của kẻ yếu đuối và là chốn tựa nương cho người mỏi mệt, xin thương đón nhận mọi lời nguyện cầu thầm kín của đoàn con hôm nay, đổi mới nghị lực trong tâm hồn chúng con để chúng con bước đi trong ánh sáng và niềm vui của Chúa. Chúng con cầu xin nhờ Đức Giê su Kitô, Con Chúa, Chúa chúng con.',
    firstReadingTitle: 'Sách Ngôn Sứ Isaia (Is 40, 28-31)',
    firstReadingText:
      'Bài trích Sách Ngôn Sứ Isaia. Ngươi không biết sao, ngươi không nghe nói sao? Đức Chúa là Thiên Chúa vĩnh cửu, là Đấng sáng tạo tận cùng cõi đất. Người không biết mệt mỏi, chẳng hề kiệt sức; trí khôn ngoan của Người thật khôn dò thấu. Chính Người ban sức mạnh cho kẻ mệt mỏi, và làm cho kẻ yếu sức nên cường tráng dồi dào. Thanh niên cũng có lúc mệt nhoài kiệt lực, trai tráng cũng có khi vấp ngã quỵ chân. Nhưng những ai cậy trông vào Đức Chúa thì được thêm sức mạnh không ngừng. Họ sẽ tung cánh bay cao như phượng hoàng; họ chạy hoài mà không biết mệt, và đi mãi mà chẳng thấy sờn lòng. Đó là Lời Chúa.',
    alleluiaVerse:
      'Alleluia, Alleluia! Lạy Cha là Chúa Tể trời đất, con xin ngợi khen Cha, vì Cha đã mặc khải mầu nhiệm Nước Trời cho những người bé mọn. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Matthêu.',
    gospelSummary: 'Mt 11, 25-30 — "Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng Tôi, Tôi sẽ cho nghỉ ngơi bồi dưỡng."',
    gospelText:
      'Khi ấy, Đức Giê su cất tiếng nói rằng: Lạy Cha là Chúa Tể trời đất, con xin ngợi khen Cha, vì Cha đã giấu không cho bậc khôn ngoan thông thái biết những điều này, nhưng lại mặc khải cho những người bé mọn. Vâng, lạy Cha, vì đó là điều đẹp ý Cha. Tất cả mọi sự đều đã được Cha Tôi giao phó cho Tôi. Không ai biết rõ người Con, trừ Chúa Cha; cũng như không ai biết rõ Chúa Cha, trừ người Con và kẻ mà người Con muốn mặc khải cho. Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng Tôi, Tôi sẽ cho nghỉ ngơi bồi dưỡng. Anh em hãy mang lấy ách của Tôi, và hãy học với Tôi, vì Tôi có lòng hiền hậu và khiêm nhường. Tâm hồn anh em sẽ được nghỉ ngơi bồi dưỡng. Vì ách Tôi êm ái, và gánh Tôi nhẹ nhàng. Đó là Lời Chúa.',
    homilyText:
      'Anh chị em rất thân mến, có lẽ không lời mời gọi nào trong Kinh Thánh dịu dàng hơn câu nói vừa rồi của Chúa Giê su: Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng Tôi. Mỗi người ngồi trong nhà thờ trực tuyến hôm nay đều mang trên vai một gánh nặng riêng: gánh nặng cơm áo gạo tiền, gánh nặng trách nhiệm làm cha làm mẹ, hay nỗi buồn vì những hiểu lầm trong cuộc sống. Chúa không cất hết mọi thử thách trong chớp mắt, nhưng Chúa ghé vai gánh chung chiếc ách ấy với chúng ta, làm cho gánh nặng trở nên nhẹ nhàng vì có tình yêu nâng đỡ. Như lời ngôn sứ Isaia hứa ban, những ai cậy trông vào Chúa sẽ được phục hồi sức mạnh như phượng hoàng tung cánh. Xin Chúa thêm nghị lực mới cho anh chị em ngay từ giây phút này.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho các bậc làm cha làm mẹ đang ngày đêm vất vả nuôi dưỡng gia đình: xin Chúa ban thật nhiều sức khỏe, nghị lực và niềm vui từ lòng hiếu thảo của con cái. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những ai đang mang gánh nặng lo toan trong học tập và mưu sinh: xin Chúa nâng đỡ, soi sáng và mở ra con đường tốt đẹp phía trước. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho mọi người đang hiệp dâng Thánh Lễ hôm nay: xin Chúa cất đi những mệt mỏi lo âu và đổ tràn ơn bình an trong giấc ngủ cũng như trong ngày mới. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'family_love_unity',
    themeTitle: 'Gia Đình Yêu Thương, Hiếu Thảo Và Hiệp Nhất Trong Chúa',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa là Cha giàu lòng thương xót, Chúa đã nêu gương thánh thiện tuyệt vời nơi Thánh Gia Thất Chúa Giê su, Đức Mẹ Maria và Thánh Cả Giuse. Xin thương thánh hóa mọi mái ấm gia đình chúng con, để nhà nhà luôn tràn ngập tiếng cười, lòng bao dung và tình yêu thương bền chặt. Chúng con cầu xin nhờ Đức Giê su Kitô, Chúa chúng con.',
    firstReadingTitle: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Côlôxê (Cl 3, 12-17)',
    firstReadingText:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Côlôxê. Anh em thân mến, anh em là những người được Thiên Chúa tuyển chọn, hiến thánh và yêu thương. Vì thế, anh em hãy mặc lấy những tâm tình từ bi, nhân hậu, khiêm nhu, hiền hòa và nhẫn nại. Hãy chịu đựng và tha thứ cho nhau, nếu trong anh em người này có điều gì phải trách móc người kia. Chúa đã tha thứ cho anh em, thì anh em cũng vậy, anh em phải tha thứ cho nhau. Trên hết mọi đức tính, anh em hãy có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Nguyện xin ơn bình an của Đức Kitô điều khiển tâm hồn anh em, và anh em hãy luôn sống trong tâm tình biết ơn. Phàm làm việc gì, bằng lời nói hay hành động, anh em hãy làm tất cả nhân danh Chúa Giê su, nhờ Người mà tạ ơn Thiên Chúa Cha. Đó là Lời Chúa.',
    alleluiaVerse:
      'Alleluia, Alleluia! Ai ở lại trong tình yêu thì ở lại trong Thiên Chúa, và Thiên Chúa ở lại trong người ấy. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Gioan.',
    gospelSummary: 'Ga 15, 9-14 — "Anh em hãy ở lại trong tình yêu của Thầy... hãy yêu thương nhau như Thầy đã yêu thương anh em."',
    gospelText:
      'Khi ấy, Đức Giê su nói với các môn đệ rằng: Chúa Cha đã yêu mến Thầy thế nào, Thầy cũng yêu mến anh em như vậy. Anh em hãy ở lại trong tình yêu của Thầy. Nếu anh em giữ các điều răn của Thầy, anh em sẽ ở lại trong tình yêu của Thầy, như Thầy đã giữ các điều răn của Cha Thầy và ở lại trong tình yêu của Người. Các điều ấy, Thầy đã nói với anh em để niềm vui của Thầy ở trong anh em, và niềm vui của anh em được nên trọn vẹn. Đây là điều răn của Thầy: anh em hãy yêu thương nhau như Thầy đã yêu thương anh em. Không có tình thương nào cao cả hơn tình thương của người đã hy sinh tính mạng vì bạn hữu của mình. Anh em là bạn hữu của Thầy, nếu anh em thực hiện những điều Thầy truyền dạy. Đó là Lời Chúa.',
    homilyText:
      'Kính thưa cộng đoàn phụng vụ, mái ấm gia đình là món quà quý giá nhất mà Thiên Chúa trao ban cho con người, nhưng cũng là nơi rất cần đến sự kiên nhẫn và bao dung mỗi ngày. Như Thánh Phaolô Tông Đồ từng nhắn nhủ trong Thư gửi tín hữu Côlôxê, chiếc chìa khóa giữ gìn hạnh phúc gia đình chính là tâm tình hiền hòa, nhẫn nại, biết lắng nghe và sẵn sàng tha thứ cho nhau như chính Chúa đã tha thứ cho chúng ta. Một lời nói nhẹ nhàng với cha mẹ, một cử chỉ cảm thông giữa vợ chồng, một lời chúc lành dành cho con cái trước khi đi ngủ chính là hương thơm đẹp lòng Thiên Chúa nhất. Xin Chúa chữa lành mọi rạn nứt và giữ cho gia đình của tất cả anh chị em luôn thuận hòa, đầm ấm trong tình yêu Chúa.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho mọi gia đình luôn giữ được sự hòa thuận, yêu thương và chung thủy: xin Chúa giúp mỗi thành viên biết nhẫn nại lắng nghe và nâng đỡ nhau trong đời sống hằng ngày. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho các em thiếu nhi và người trẻ trong các gia đình: xin Chúa gìn giữ tâm hồn trong sáng, ngoan hiền và ngày càng khôn lớn trong ân nghĩa Chúa. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho linh hồn tổ tiên, ông bà cha mẹ và những người thân yêu đã qua đời: xin Chúa thương đón nhận các ngài vào hưởng ánh sáng tôn nhan Chúa muôn đời. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'light_and_gratitude',
    themeTitle: 'Ánh Sáng Đức Tin Và Tâm Tình Tạ Ơn Hồng Ân Thiên Chúa',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa là Ánh Sáng vĩnh cửu, Chúa đã chiếu soi tâm hồn chúng con bằng ân sủng Đức Tin và muôn ơn lành hồn xác. Xin cho đời sống chúng con luôn trở nên ngọn nến ấm áp lan tỏa lòng nhân ái và bình an đến với mọi người chung quanh. Chúng con cầu xin nhờ Đức Giê su Kitô, Con Chúa, Chúa chúng con.',
    firstReadingTitle: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Êphêxô (Ep 5, 8-10. 19-20)',
    firstReadingText:
      'Bài trích Thư của Thánh Phaolô Tông Đồ gửi tín hữu Êphêxô. Anh em thân mến, xưa anh em là bóng tối, nhưng nay anh em đã trở nên ánh sáng trong Chúa. Vậy anh em hãy ăn ở như con cái ánh sáng; mà hoa trái của ánh sáng là tất cả những gì tốt lành, công chính và chân thật. Anh em hãy tìm hiểu xem điều gì là đẹp lòng Chúa. Cùng nhau đối đáp bằng những bài thánh vịnh, thánh thi và thánh ca do Thần Khí linh hứng; anh em hãy đem cả tâm hồn mà ca hát chúc tụng Chúa. Trong mọi hoàn cảnh và vì mọi sự, anh em hãy nhân danh Đức Giê su Kitô, Chúa chúng ta, mà hằng dâng lời cảm tạ Thiên Chúa là Cha đến muôn thuở muôn đời. Đó là Lời Chúa.',
    alleluiaVerse:
      'Alleluia, Alleluia! Chúa phán: Ta là Ánh Sáng thế gian, ai theo Ta sẽ không phải đi trong bóng tối, nhưng sẽ nhận được ánh sáng đem lại sự sống. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Matthêu.',
    gospelSummary: 'Mt 5, 13-16 — "Chính anh em là muối cho đời và là ánh sáng cho trần gian."',
    gospelText:
      'Khi ấy, Đức Giê su nói với các môn đệ rằng: Chính anh em là muối cho đời. Nhưng muối mà nhạt đi, thì lấy gì muối nó cho mặn lại? Nó đã thành vô dụng, thì chỉ còn việc quăng ra ngoài cho người ta chà đạp thôi. Chính anh em là ánh sáng cho trần gian. Một thành xây trên núi không tài nào che giấu được. Cũng chẳng có ai thắp đèn rồi lại để dưới cái thùng, nhưng đặt trên đế, và đèn soi chiếu cho mọi người trong nhà. Cũng vậy, ánh sáng của anh em phải chiếu giãi trước mặt thiên hạ, để họ thấy những công việc tốt đẹp anh em làm, mà tôn vinh Cha của anh em, Đấng ngự trên trời. Đó là Lời Chúa.',
    homilyText:
      'Anh chị em thân mến, khi nhìn những ngọn nến lung linh trước bàn thờ Chúa, chúng ta được nhắc nhớ về chính ơn gọi của người Kitô hữu giữa đời thường: làm muối ướp mặn tình người và làm ánh sáng sưởi ấm những tâm hồn chung quanh. Làm ánh sáng không đòi hỏi những điều xa vời vĩ đại, mà bắt đầu từ tấm lòng lương thiện, từ sự chân thành trong công việc, từ bàn tay sẵn sàng sẻ chia với người khốn khó và tâm hồn luôn biết tạ ơn Thiên Chúa trong mọi hoàn cảnh. Khi lòng ta đầy ắp biết ơn, bóng tối của than phiền và bi quan sẽ tự khắc tan biến. Nguyện xin ánh sáng Phục Sinh của Chúa Giê su luôn chiếu rạng trên từng bước đường tương lai của anh chị em và toàn thể gia quyến.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho quê hương đất nước và thế giới luôn được hưởng nền hòa bình bền vững: xin Chúa đẩy lui dịch bệnh, thiên tai và ban mùa màng thuận lợi cho muôn dân. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những người nghèo khó, neo đơn và kém may mắn chung quanh chúng ta: xin Chúa khơi dậy lòng quảng đại sẻ chia nơi mọi tâm hồn thiện chí. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho cộng đoàn đang hiệp thông trực tuyến trong Thánh Lễ này: xin Chúa nhận lấy tâm tình tạ ơn của mỗi người và ban muôn phúc lành hồn xác trong tuần sống mới. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'mercy_forgiveness',
    themeTitle: 'Lòng Thương Xót Và Ơn Tha Thứ Của Cha Nhân Lành',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa là Cha giàu lòng từ bi và hay tha thứ, Chúa không bao giờ mệt mỏi chờ đợi những tâm hồn quay về bên Chúa. Xin tẩy sạch mọi vết nhơ yếu đuối của chúng con và mở rộng trái tim chúng con biết khoan dung với anh chị em xung quanh. Chúng con cầu xin nhờ Đức Giê su Kitô, Con Chúa, Chúa chúng con.',
    firstReadingTitle: 'Thư Thánh Phaolô Tông Đồ gửi tín hữu Rôma (Rm 8, 31b-35. 37-39)',
    firstReadingText: '',
    alleluiaVerse:
      'Alleluia, Alleluia! Trên trời sẽ vui mừng vì một người tội lỗi ăn năn sám hối, hơn là vì chín mươi chín người công chính. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Luca.',
    gospelSummary: 'Lc 15, 1-7 — "Hãy chia vui với tôi, vì tôi đã tìm được con chiên của tôi, con chiên bị mất đó."',
    gospelText:
      'Khi ấy, các người thu thuế và các người tội lỗi đều lui tới với Đức Giê su để nghe Người giảng. Người Pharisêu và các kinh sư bèn xầm xì với nhau: Ông này đón tiếp phường tội lỗi và ăn uống với chúng. Đức Giê su mới kể cho họ dụ ngôn này: Người nào trong các ông có một trăm con chiên mà bị mất một con, lại không để chín mươi chín con kia ngoài hoang địa, để đi tìm cho kỳ được con chiên bị mất? Tìm được rồi, người ấy mừng rỡ vác lên vai. Về đến nhà, người ấy mời bạn bè, hàng xóm lại, và nói: Xin chia vui với tôi, vì tôi đã tìm được con chiên của tôi, con chiên bị mất đó. Vậy, tôi nói cho các ông hay: trên trời cũng thế, ai nấy sẽ vui mừng vì một người tội lỗi ăn năn sám hối, hơn là vì chín mươi chín người công chính không cần phải sám hối ăn năn. Đó là Lời Chúa.',
    homilyText:
      'Anh chị em rất thân mến, dụ ngôn con chiên lạc trong Tin Mừng Thánh Luca vừa công bố vẽ nên bức chân dung dịu dàng tuyệt đẹp về Thiên Chúa của chúng ta. Khi một con chiên lầm lỡ đi lạc giữa gai góc cuộc đời, người chủ không cầm roi trách phạt, mà mừng rỡ nâng niu vác nó lên đôi vai của mình đem về nhà. Trong đời sống con người, không ai tránh khỏi những phút giây yếu đuối, nóng giận hay trót làm tổn thương người khác. Điều quý giá nhất trước mặt Chúa không phải là chưa bao giờ vấp ngã, mà là biết khiêm tốn đứng dậy trở về với lòng thương xót của Cha. Xin Chúa chữa lành mặc cảm tội lỗi nơi mỗi chúng ta, và giúp chúng ta cũng biết nhẹ nhàng tha thứ cho người thân, bạn bè của mình ngay hôm nay.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho những tâm hồn đang mặc cảm lỗi lầm hoặc xa cách bàn thờ Chúa: xin lòng thương xót vô biên của Chúa chạm đến và dẫn đưa họ trở về trong niềm vui bình an. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những mối quan hệ đang rạn nứt trong gia đình và xã hội: xin Chúa gieo hạt giống hòa giải, bao dung và tha thứ vào lòng mỗi người. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho toàn thể cộng đoàn đang hiệp thông dự lễ: xin Chúa ban ơn khiêm nhường và trái tim nhân hậu giống như Trái Tim Chúa Giê su. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'beatitudes_hope',
    themeTitle: 'Tám Mối Phúc Thật — Con Đường Hạnh Phúc Nước Trời',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa toàn năng hằng hữu, Chúa đã dạy chúng con tìm kiếm hạnh phúc đích thực nơi lòng khiêm nhường, hiền hòa và trong sạch. Xin ban ơn Thánh Thần soi dẫn để giữa bao bon chen trần thế, chúng con vẫn giữ trọn tâm hồn ngay thẳng và nhân lành trước tôn nhan Chúa. Chúng con cầu xin nhờ Đức Giê su Kitô, Chúa chúng con.',
    firstReadingTitle: 'Thư Thánh Giacôbê Tông Đồ (Gc 1, 17-22)',
    firstReadingText: '',
    alleluiaVerse:
      'Alleluia, Alleluia! Anh em hãy vui mừng hớn hở, vì phần thưởng dành cho anh em ở trên trời thật lớn lao. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Matthêu.',
    gospelSummary: 'Mt 5, 1-12a — "Phúc thay ai có tâm hồn nghèo khó, ai hiền lành, ai xót thương người, ai xây dựng hòa bình."',
    gospelText:
      'Khi ấy, thấy đám đông, Đức Giê su lên núi. Người ngồi xuống, các môn đệ đến gần bên. Người mở miệng dạy họ rằng: Phúc thay ai có tâm hồn nghèo khó, vì Nước Trời là của họ. Phúc thay ai hiền lành, vì họ sẽ được Đất Hứa làm gia nghiệp. Phúc thay ai sầu khổ, vì họ sẽ được Thiên Chúa ủi an. Phúc thay ai khát khao nên người công chính, vì họ sẽ được Thiên Chúa cho thỏa lòng. Phúc thay ai xót thương người, vì họ sẽ được Thiên Chúa xót thương. Phúc thay ai có tâm hồn trong sạch, vì họ sẽ được nhìn thấy Thiên Chúa. Phúc thay ai xây dựng hòa bình, vì họ sẽ được gọi là con Thiên Chúa. Phúc thay ai bị bách hại vì sống công chính, vì Nước Trời là của họ. Anh em hãy vui mừng hớn hở, vì phần thưởng dành cho anh em ở trên trời thật lớn lao. Đó là Lời Chúa.',
    homilyText:
      'Kính thưa cộng đoàn, giữa một thế giới thường đo lường hạnh phúc bằng tiền bạc, danh vọng và sự hơn thua, bản Hiến Chương Tám Mối Phúc Thật của Chúa Giê su vang lên như một làn gió mát lành thanh lọc tâm hồn. Chúa gọi là có phúc những người sống hiền lành, những người biết xót thương kẻ khốn khó, những người giữ tâm hồn trong sạch và kiên trì xây dựng hòa bình giữa gia đình, xóm giềng. Đôi khi sống tử tế và lương thiện khiến ta chịu thiệt thòi trước mắt người đời, nhưng trước mặt Thiên Chúa không một giọt mồ hôi ngay chính nào bị lãng quên. Nguyện xin Chúa đổ tràn niềm vui Nước Trời xuống trên những ai đang âm thầm sống hiền lương và gieo rắc điều lành mỗi ngày.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho những người đang chịu sầu khổ, mất mát hay thiệt thòi trong cuộc sống: xin Chúa tự tay lau khô nước mắt và ban niềm ủi an sâu thẳm cho họ. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những ai đang âm thầm làm việc thiện nguyện và xây dựng hòa bình nơi cộng đồng: xin Chúa chúc lành và nhân gấp bội niềm vui trong đời sống của họ. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho mỗi người chúng ta trong Thánh Lễ này: xin Chúa giữ gìn tâm hồn chúng con luôn trong sạch, hiền hòa và tràn đầy hy vọng Nước Trời. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'bread_of_life',
    themeTitle: 'Chúa Giê su Là Bánh Trường Sinh Nuôi Sống Linh Hồn',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Chúa Giê su Thánh Thể, Chúa đã ở lại với chúng con trong Bí Tích Tình Yêu để làm lương thực nuôi dưỡng linh hồn trên đường lữ thứ. Xin khơi dậy nơi chúng con lòng khao khát Lời Chúa và Thánh Thể Chúa, để đời sống chúng con luôn dồi dào sức sống thần linh. Chúa hằng sống và hiển trị muôn đời.',
    firstReadingTitle: 'Sách Ngôn Sứ Isaia (Is 55, 10-11)',
    firstReadingText: '',
    alleluiaVerse:
      'Alleluia, Alleluia! Chúa phán: Chính Tôi là Bánh Trường Sinh từ trời xuống, ai ăn bánh này sẽ được sống muôn đời. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Gioan.',
    gospelSummary: 'Ga 6, 35-40 — "Chính Tôi là Bánh Trường Sinh. Ai đến với Tôi không hề phải đói, ai tin vào Tôi chẳng khát bao giờ."',
    gospelText:
      'Khi ấy, Đức Giê su nói với dân chúng rằng: Chính Tôi là Bánh Trường Sinh. Ai đến với Tôi, không hề phải đói; ai tin vào Tôi, chẳng khát bao giờ. Nhưng Tôi đã bảo các ông: các ông đã thấy Tôi mà không tin. Tất cả những người Chúa Cha ban cho Tôi đều sẽ đến với Tôi, và ai đến với Tôi, Tôi sẽ không loại ra ngoài, vì Tôi từ trời mà xuống, không phải để làm theo ý Tôi, nhưng để làm theo ý Đấng đã sai Tôi. Mà đây là ý của Đấng đã sai Tôi: là tất cả những người Chúa Cha đã ban cho Tôi, Tôi không để mất một ai, nhưng sẽ cho họ sống lại trong ngày sau hết. Thật vậy, ý của Cha Tôi là tất cả những ai thấy người Con và tin vào người Con, thì được sống muôn đời, và Tôi sẽ cho họ sống lại trong ngày sau hết. Đó là Lời Chúa.',
    homilyText:
      'Anh chị em thân mến, thân xác con người cần cơm bánh mỗi ngày để mạnh khỏe thế nào, thì linh hồn chúng ta cũng cần lương thực thiêng liêng là Lời Chúa và Thánh Thể như vậy. Nhiều khi chúng ta có đủ đầy tiện nghi vật chất nhưng trong lòng vẫn thấy trống trải, khô khan và khắc khoải khôn nguôi. Đó là cơn đói của linh hồn đang tìm kiếm nguồn tình yêu vĩnh cửu. Chúa Giê su hứa chắc chắn với từng người chúng ta hôm nay: Ai đến với Tôi, Tôi sẽ không bao giờ loại ra ngoài. Dù anh chị em đang sốt sắng hay đang mệt mỏi nguội lạnh, chỉ cần mở lòng rước Chúa ngự vào tâm hồn, Bánh Trường Sinh của Người sẽ bồi bổ, sưởi ấm và dẫn dắt anh chị em đi trọn con đường bình an.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho mọi tín hữu luôn yêu mến Thánh Lễ và sốt sắng kết hiệp cùng Chúa Giê su Thánh Thể: xin Chúa nuôi dưỡng linh hồn chúng con bằng ân sủng dồi dào. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những người đang thiếu thốn lương thực, mái ấm và điều kiện sinh sống: xin Chúa qua bàn tay nhân ái của cộng đoàn đem đến cho họ sự sẻ chia kịp thời. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho các linh hồn thân nhân, ân nhân đã an nghỉ trong Chúa: xin Chúa Giê su là Bánh Trường Sinh cho các ngài được sống lại vinh hiển trong ngày sau hết. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'faith_in_storm',
    themeTitle: 'Đức Tin Vững Vàng Giữa Sóng Gió Cuộc Đời',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa quyền năng và từ bi, chỉ một lời Chúa phán ra là sóng yên biển lặng. Xin ngự trên con thuyền gia đình và cuộc đời của mỗi người chúng con, để giữa những cơn giông bão bất ngờ, chúng con không bao giờ hoảng sợ nhưng vững vàng bám chặt lấy tay Chúa. Chúng con cầu xin nhờ Đức Giê su Kitô, Chúa chúng con.',
    firstReadingTitle: 'Sách Ngôn Sứ Giêrêmia (Gr 29, 11-14a)',
    firstReadingText: '',
    alleluiaVerse:
      'Alleluia, Alleluia! Lạy Chúa, xin ở lại với chúng con, vì chính Chúa là Đấng cứu độ và là sức mạnh giữ gìn đời con. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Máccô.',
    gospelSummary: 'Mc 4, 35-41 — "Chúa Giê su thức dậy, ngăm đe gió và truyền cho biển: Hãy im đi, câm đi! Gió liền tắt và biển lặng như tờ."',
    gospelText:
      'Chiều hôm ấy, Đức Giê su nói với các môn đệ: Chúng ta sang bờ bên kia đi. Bỏ đám đông ở lại, các ông chở Người đi, vì Người đang ở sẵn trên thuyền. Bỗng có một trận cuồng phong nổi lên, sóng ập vào thuyền đến nỗi thuyền đầy nước. Trong khi đó, Đức Giê su đang ở đằng lái, dựa đầu vào chiếc gối mà ngủ. Các môn đệ đánh thức Người dậy và nói: Thầy ơi, chúng ta chết mất, Thầy chẳng lo gì sao? Người thức dậy, ngăm đe gió, và truyền cho biển: Hãy im đi, câm đi! Gió liền tắt, và biển lặng như tờ. Rồi Người bảo các ông: Sao nhát thế? Làm sao mà anh em vẫn chưa có đức tin? Các ông hoảng sợ và nói với nhau: Vậy Người này là ai, mà cả đến gió và biển cũng tuân lệnh? Đó là Lời Chúa.',
    homilyText:
      'Kính thưa cộng đoàn, khung cảnh con thuyền chao đảo giữa biển hồ Galilê trong đêm tối rất giống với những biến cố bất ngờ đôi khi ập xuống gia đình hay công việc của chúng ta. Có những lúc cầu nguyện mãi mà thử thách chưa qua, ta dễ thốt lên giống các môn đệ xưa: Chúa ơi, Chúa có thấy con đang chới với không? Nhưng Tin Mừng hôm nay khẳng định một chân lý tuyệt vời: Chúa Giê su vẫn đang ở ngay trên chính con thuyền của anh chị em! Chúa không bao giờ bỏ rơi con thuyền có Người cùng đi. Chỉ cần chúng ta gọi tên Chúa bằng trọn niềm tín thác, Người sẽ ra tay dẹp yên cơn bão lo âu trong lòng ta và đưa con thuyền gia đình anh chị em cập bến bình yên.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho những gia đình đang trải qua biến cố khó khăn về kinh tế, bệnh tật hay thử thách bất ngờ: xin Chúa ban ơn can đảm và sớm đưa con thuyền gia đình họ qua cơn sóng gió. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những người làm nghề đi biển, tài xế và những người lao động xa nhà: xin Chúa che chở bình an trên mọi nẻo đường đi về. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho đức tin của mỗi người trong cộng đoàn chúng ta: xin Chúa giúp chúng con luôn tin tưởng vững vàng rằng Chúa hằng hiện diện bên cạnh chúng con mọi ngày. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'persevering_prayer',
    themeTitle: 'Kiên Trì Cầu Nguyện — Xin Sẽ Được, Tìm Sẽ Thấy',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Cha chí thánh, Cha thấu suốt mọi ước nguyện thầm kín trước khi môi miệng chúng con thốt nên lời. Xin ban cho chúng con tinh thần cầu nguyện kiên trì và lòng tín thác của người con thảo, để chúng con luôn nhận ra bàn tay nhân lành của Cha đáp lời đúng lúc và tốt đẹp nhất. Chúng con cầu xin nhờ Đức Giê su Kitô, Chúa chúng con.',
    firstReadingTitle: 'Thư Thứ Nhất Thánh Phaolô gửi tín hữu Thêxalônica (1 Tx 5, 16-24)',
    firstReadingText: '',
    alleluiaVerse:
      'Alleluia, Alleluia! Anh em cứ xin thì sẽ được, cứ tìm thì sẽ thấy, cứ gõ cửa thì sẽ mở cho. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Luca.',
    gospelSummary: 'Lc 11, 9-13 — "Cứ xin thì sẽ được, cứ tìm thì sẽ thấy... Cha trên trời lại không ban Thánh Thần cho những kẻ kêu xin Người sao?"',
    gospelText:
      'Khi ấy, Đức Giê su nói với các môn đệ rằng: Thầy bảo anh em, cứ xin thì sẽ được, cứ tìm thì sẽ thấy, cứ gõ cửa thì sẽ mở cho. Vì hễ ai xin thì nhận được, ai tìm thì thấy, ai gõ cửa thì sẽ mở cho. Ai trong anh em là một người cha, mà khi con xin cá, lại lấy rắn thay vì cá mà cho nó? Hoặc nó xin trứng, lại cho nó bò cạp? Vậy nếu anh em vốn là những kẻ xấu mà còn biết cho con cái mình những của tốt lành, phương chi Cha trên trời lại không ban Thánh Thần cho những kẻ kêu xin Người sao? Đó là Lời Chúa.',
    homilyText:
      'Anh chị em rất thân mến, khi thắp lên một ngọn nến nhỏ hay gửi một lời cầu nguyện trong ngôi thánh đường này, chắc hẳn ai trong chúng ta cũng mang theo một ước nguyện tha thiết dâng lên Chúa. Có những lời xin được Chúa nhận lời rất nhanh, nhưng cũng có những lời xin Chúa mời gọi ta kiên nhẫn chờ đợi. Chúa Giê su lấy trái tim của người cha người mẹ dưới thế để giúp ta hiểu tấm lòng của Thiên Chúa: không người cha nào nỡ từ chối điều tốt lành cho con mình; nếu có điều Chúa chưa ban theo ý ta muốn hôm nay, là vì Cha trên trời đang chuẩn bị cho ta một hồng ân khác sâu sắc và bền vững hơn. Xin anh chị em đừng bao giờ nản lòng khi cầu nguyện, vì mỗi lời thầm thĩ chân thành đều được Thiên Chúa trân trọng lắng nghe.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho mọi ý nguyện thầm kín mà anh chị em giáo dân đã thắp nến và ký thác nơi Nhà Thờ hôm nay: xin Cha trên trời thương đoái nhận và ban muôn ơn lành tốt đẹp nhất. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho những người đang chán nản hoặc khô khan trong đời sống tâm linh: xin Chúa Thánh Thần thắp lại ngọn lửa cậy trông và niềm vui cầu nguyện nơi tâm hồn họ. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho các bậc cha mẹ trong mọi gia đình: xin Chúa ban ơn khôn ngoan, sức khỏe và sự bình an để luôn là điểm tựa yêu thương cho con cháu. Chúng ta cùng cầu xin Chúa.'
    ]
  },
  {
    id: 'charity_to_brethren',
    themeTitle: 'Lòng Bác Ái Và Tình Yêu Phục Vụ Tha Nhân',
    collectPrayer:
      'Chúng ta dâng lời cầu nguyện. Lạy Thiên Chúa là Tình Yêu tuyệt đối, Chúa muốn chúng con nhận ra chính khuôn mặt Đức Kitô nơi những anh chị em bé nhỏ và nghèo khó quanh mình. Xin mở rộng đôi bàn tay và trái tim chúng con, để từng nghĩa cử sẻ chia hằng ngày trở nên của lễ sống động đẹp lòng Chúa. Chúng con cầu xin nhờ Đức Giê su Kitô, Chúa chúng con.',
    firstReadingTitle: 'Thư Thứ Nhất của Thánh Gioan Tông Đồ (1 Ga 4, 7-12)',
    firstReadingText: '',
    alleluiaVerse:
      'Alleluia, Alleluia! Chúa phán: Thầy ban cho anh em một điều răn mới, là anh em hãy yêu thương nhau như Thầy đã yêu thương anh em. Alleluia!',
    gospelAnnouncement: 'Tin Mừng Chúa Giê su Kitô theo Thánh Matthêu.',
    gospelSummary: 'Mt 25, 34-40 — "Mỗi lần các ngươi làm như thế cho một trong những anh em bé nhỏ nhất của Ta đây, là các ngươi đã làm cho chính Ta vậy."',
    gospelText:
      'Khi ấy, Đức Giê su nói với các môn đệ rằng: Trong ngày sau hết, Đức Vua sẽ phán cùng những người ở bên phải rằng: Nào những kẻ Cha Ta chúc phúc, hãy đến thừa hưởng Vương Quốc dọn sẵn cho các ngươi ngay từ thuở tạo thiên lập địa. Vì xưa Ta đói, các ngươi đã cho ăn; Ta khát, các ngươi đã cho uống; Ta là khách lạ, các ngươi đã tiếp rước; Ta trần truồng, các ngươi đã cho mặc; Ta đau yếu, các ngươi đã thăm viếng; Ta ngồi tù, các ngươi đã đến hỏi han. Bấy giờ những người công chính sẽ thưa rằng: Lạy Chúa, có bao giờ chúng con đã thấy Chúa đói mà cho ăn, khát mà cho uống đâu? Đức Vua sẽ đáp lại rằng: Ta bảo thật các ngươi, mỗi lần các ngươi làm như thế cho một trong những anh em bé nhỏ nhất của Ta đây, là các ngươi đã làm cho chính Ta vậy. Đó là Lời Chúa.',
    homilyText:
      'Kính thưa cộng đoàn phụng vụ, bài Tin Mừng Thánh Matthêu hôm nay mở ra cho chúng ta bài thi cuối cùng của đời người trước mặt Thiên Chúa, và đề thi ấy chỉ gói gọn trong hai chữ: Tình Thương. Chúa Giê su không hỏi chúng ta có chức tước cao sang đến đâu, nhưng Chúa nhớ từng chén nước mát, từng lời thăm hỏi người đau yếu, từng tấm lòng quảng đại giúp đỡ người cơ nhỡ. Khi chúng ta sống tử tế, đỡ đần một người khó khăn hay đóng góp xây dựng việc lành bác ái, chính Chúa Giê su đón nhận tấm lòng ấy như làm cho chính Người. Nguyện xin Chúa chúc lành gấp trăm cho mọi tấm lòng quảng đại nhân ái của anh chị em và gìn giữ gia đình anh chị em luôn dư tràn phúc lộc.',
    intercessions: [
      'Chúng ta hãy cầu nguyện cho các hoạt động bác ái, từ thiện giúp đỡ người nghèo khổ, trẻ mồ côi và người già neo đơn: xin Chúa khơi dậy nhiều tấm lòng vàng cùng chung tay sưởi ấm những mảnh đời khó khăn. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho mọi ân nhân xa gần đã quảng đại đóng góp gìn giữ Nhà Thờ và sẻ chia bác ái: xin Chúa trả công bội hậu và ban muôn ơn lành hồn xác cho quý ân nhân cùng gia quyến. Chúng ta cùng cầu xin Chúa.',
      'Chúng ta hãy cầu nguyện cho cộng đoàn đang hiệp thông dự lễ: xin Chúa giúp mỗi chúng con biết sống yêu thương, tử tế và mang niềm vui đến cho mọi người gặp gỡ hằng ngày. Chúng ta cùng cầu xin Chúa.'
    ]
  }
];

// ============================================================================
// CRYPTOGRAPHIC ANTI-REPEAT RANDOMIZER (PERSISTED ACROSS SERVER RESTARTS)
// ============================================================================
const RANDOM_BUCKETS = [
  'liturgySet',
  'firstReading',
  'psalmRefrain',
  'entrance',
  'psalm',
  'offertory',
  'recessional'
];

const randomHistory = {
  liturgySet: [],
  firstReading: [],
  psalmRefrain: [],
  entrance: [],
  psalm: [],
  offertory: [],
  recessional: []
};

function hydrateMassRandomHistory(saved) {
  if (!saved || typeof saved !== 'object') return;
  for (const bucket of RANDOM_BUCKETS) {
    if (Array.isArray(saved[bucket])) {
      randomHistory[bucket] = saved[bucket]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .slice(-24);
    }
  }
}

function exportMassRandomHistory() {
  const out = {};
  for (const bucket of RANDOM_BUCKETS) {
    out[bucket] = Array.isArray(randomHistory[bucket]) ? randomHistory[bucket].slice(-24) : [];
  }
  return out;
}

function pickRandomAvoidingRecent(items, getKey, bucket, forbiddenKeys = null) {
  if (!Array.isArray(items) || items.length === 0) return null;
  if (items.length === 1) {
    const onlyKey = String(getKey(items[0]) || '');
    if (bucket && onlyKey) {
      randomHistory[bucket] = [...(randomHistory[bucket] || []).slice(-23), onlyKey];
    }
    return items[0];
  }

  const forbidden = forbiddenKeys instanceof Set ? forbiddenKeys : new Set();
  let available = items.filter((item) => !forbidden.has(String(getKey(item) || '')));
  if (available.length === 0) {
    available = items.slice();
  }

  let pool = available;
  if (bucket && Array.isArray(randomHistory[bucket]) && available.length > 1) {
    const hist = randomHistory[bucket];
    // Avoid at least the last ~55% of the pool so consecutive Masses never repeat readings or hymns
    const avoidCount = Math.min(available.length - 1, Math.max(1, Math.ceil(available.length * 0.55)));
    const recentBlocked = new Set(hist.slice(-avoidCount));
    const freshPool = available.filter((item) => !recentBlocked.has(String(getKey(item) || '')));
    if (freshPool.length > 0) {
      pool = freshPool;
    } else {
      const lastKey = hist[hist.length - 1];
      const nonImmediate = available.filter((item) => String(getKey(item) || '') !== lastKey);
      if (nonImmediate.length > 0) pool = nonImmediate;
    }
  }

  const chosenIdx = pool.length === 1 ? 0 : crypto.randomInt(0, pool.length);
  const chosen = pool[chosenIdx];
  const chosenKey = String(getKey(chosen) || '');
  if (bucket && chosenKey) {
    const nextHist = (randomHistory[bucket] || []).filter((k) => k !== chosenKey);
    nextHist.push(chosenKey);
    randomHistory[bucket] = nextHist.slice(-24);
  }
  return chosen;
}

function cleanHymnDisplayTitle(rawTitle = '') {
  return String(rawTitle || '')
    .replace(/^\s*\[[^\]]+\]\s*/g, '')
    .replace(
      /\s*\((?:Thánh\s*Ca\s*Việt|Hát\s*Tập\s*Thể(?:\s*Cộng\s*Đoàn)?|Hợp\s*Ca(?:\s*Cộng\s*Đoàn)?|Top\s*Ca|Hợp\s*Xướng|Đàn\s*Organ)\)\s*$/i,
      ''
    )
    .trim();
}

function countWords(text = '') {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function normalizePaceKey(pace = 'standard') {
  if (pace === 'fast' || pace === 'compact') return 'fast';
  if (pace === 'solemn') return 'solemn';
  return 'standard';
}

// Compute realistic step duration so spoken readings/prayers & sung hymns NEVER feel rushed or cut off
// nor leave long dead-silence gaps after the final turn (N/N) completes.
function estimateStepDurationMs(
  rite,
  { pace = 'standard', voiceEnabled = true, prevWasHymn = false } = {}
) {
  const paceKey = normalizePaceKey(pace);

  if (rite.hymnSlot && rite.resolvedHymn) {
    const singSec = Number(rite.resolvedHymn.singDurationSec) || 46;
    // Sing full musical phrase + 2.2s smooth fade-out + 1.8s reverent church silence before next rite!
    return Math.round((singSec + 4.0) * 1000);
  }

  const turns = Array.isArray(rite.dialogue) ? rite.dialogue : [];
  const totalWords = turns.reduce((acc, t) => acc + countWords(t.text), 0);

  if (!voiceEnabled || turns.length === 0) {
    const mult = paceKey === 'fast' ? 0.65 : paceKey === 'solemn' ? 1.3 : 1.0;
    const readSec = Math.max(12, Math.round((totalWords / 4.8 + 5) * mult));
    return readSec * 1000;
  }

  // Calibrated to Vietnamese Neural TTS (NamMinh/HoaiMy + 6-voice choir) syllable & punctuation cadence
  // + exact client inter-turn pauses (360ms/480ms). Server further refines this to exact MP3 frame ms.
  let speechMs = 0;
  for (let i = 0; i < turns.length; i++) {
    const t = turns[i];
    const txt = String((t && t.text) || '').trim();
    const words = countWords(txt);
    const majorPunc = (txt.match(/[.!?;:]/g) || []).length;
    const minorPunc = (txt.match(/[,]/g) || []).length;
    const role = (t && t.role) || 'priest';
    const syllablesPerSec =
      role === 'lector' ? 4.25 : role === 'congregation' ? 3.85 : 4.05;

    speechMs += (words / syllablesPerSec) * 1000 + majorPunc * 420 + minorPunc * 180 + 260;
    if (i < turns.length - 1) {
      const nextRole = (turns[i + 1] && turns[i + 1].role) || 'priest';
      speechMs += (nextRole !== role ? 360 : 480) + 55;
    } else {
      speechMs += 55;
    }
  }

  const initialWaitMs = Math.max(
    250,
    prevWasHymn
      ? Math.max(1800, Number(rite.postHymnDelayMs) || 1800)
      : Number(rite.postHymnDelayMs) || 450
  );

  return Math.max(6500, Math.round(initialWaitMs + speechMs + 2100));
}

function resolveHymnForSlot({
  slot,
  settings = {},
  playlist = [],
  pace = 'standard',
  usedFilesInSession = null
}) {
  const poolMeta = CONGREGATIONAL_HYMN_POOLS[slot];
  if (!poolMeta) return null;

  const rawSetting = String(settings[poolMeta.settingKey] || 'auto').trim();
  const isAuto = !rawSetting || rawSetting === 'auto' || rawSetting === 'random';
  const sessionUsed = usedFilesInSession instanceof Set ? usedFilesInSession : new Set();

  let candidateFile = '';
  if (isAuto) {
    // Combine curated slot tracks + any Admin-uploaded tracks matching slot tag/name
    const candidateSet = new Set();
    for (const fn of poolMeta.files) {
      if (playlist.length === 0 || playlist.some((t) => t.filename === fn)) {
        candidateSet.add(fn);
      }
    }
    if (poolMeta.autoTagRegex) {
      for (const track of playlist) {
        if (
          track &&
          track.filename &&
          (poolMeta.autoTagRegex.test(track.filename) || poolMeta.autoTagRegex.test(track.title || ''))
        ) {
          candidateSet.add(track.filename);
        }
      }
    }
    const list = candidateSet.size > 0 ? Array.from(candidateSet) : poolMeta.files.slice();
    candidateFile = pickRandomAvoidingRecent(list, (fn) => fn, slot, sessionUsed) || list[0];
  } else {
    candidateFile = rawSetting;
  }

  const found =
    playlist.find((t) => t.filename === candidateFile) ||
    (candidateFile && HYMN_TRACK_PROFILES[candidateFile]
      ? { filename: candidateFile, title: candidateFile.replace(/\.[^.]+$/, '') }
      : null) ||
    playlist.find((t) => poolMeta.files.includes(t.filename)) ||
    playlist[0];

  if (!found) return null;
  sessionUsed.add(found.filename);

  const profile = HYMN_TRACK_PROFILES[found.filename] || {
    seekSec: 4.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  };
  const paceKey = normalizePaceKey(pace);
  const singDurationSec = profile.singDur[paceKey] || profile.singDur.standard || 46.0;

  return {
    slot,
    label: poolMeta.label,
    filename: found.filename,
    title: found.title,
    cleanTitle: cleanHymnDisplayTitle(found.title),
    seekSec: profile.seekSec,
    singDurationSec,
    fadeOutSec: 2.2
  };
}

function buildMassSessionRites({ settings = {}, playlist = [] } = {}) {
  const pace = settings.massPace || 'standard';
  const voiceEnabled = settings.ttsEnabled !== false && settings.massVoiceEnabled !== false;

  const requestedMode = String(settings.massLiturgySetMode || 'random').trim();
  const pinnedLiturgySet = LITURGY_SETS.find((s) => s.id === requestedMode) || null;
  const lit =
    pinnedLiturgySet || pickRandomAvoidingRecent(LITURGY_SETS, (s) => s.id, 'liturgySet') || LITURGY_SETS[0];

  // Independently randomize First Reading (Bài Đọc I) from 14-reading pool on every Mass
  const firstReading =
    pickRandomAvoidingRecent(FIRST_READINGS_POOL, (r) => r.id, 'firstReading') ||
    FIRST_READINGS_POOL[0];

  // Independently randomize all 4 sung slots (Ca Nhập Lễ, Đáp Ca, Ca Dâng Lễ, Ca Kết Lễ) with zero duplicate MP3s
  const usedFilesInSession = new Set();
  const entranceHymn = resolveHymnForSlot({
    slot: 'entrance',
    settings,
    playlist,
    pace,
    usedFilesInSession
  });
  const psalmHymn = resolveHymnForSlot({
    slot: 'psalm',
    settings,
    playlist,
    pace,
    usedFilesInSession
  });
  const offertoryHymn = resolveHymnForSlot({
    slot: 'offertory',
    settings,
    playlist,
    pace,
    usedFilesInSession
  });
  const recessionalHymn = resolveHymnForSlot({
    slot: 'recessional',
    settings,
    playlist,
    pace,
    usedFilesInSession
  });

  // Match Responsorial Psalm title & refrain to the chosen Đáp Ca track (or randomize from extra Psalms for custom tracks)
  const psalmMeta =
    (psalmHymn && PSALM_REFRAINS_BY_TRACK[psalmHymn.filename]) ||
    pickRandomAvoidingRecent(EXTRA_PSALM_REFRAINS, (p) => p.id, 'psalmRefrain') ||
    EXTRA_PSALM_REFRAINS[0];

  const rawRites = [
    // 1. CA NHẬP LỄ TẬP THỂ & RƯỚC ĐẦU LỄ (Người Phục Vụ đi trước Cha Chủ Tế)
    {
      id: 'entrance_hymn',
      sectionTitle: 'CA NHẬP LỄ TẬP THỂ',
      riteTitle: entranceHymn
        ? `Ca Nhập Lễ — ${entranceHymn.cleanTitle || entranceHymn.title}`
        : 'Hát Mở Lễ Tập Thể & Rước Đầu Lễ',
      hymnSlot: 'entrance',
      resolvedHymn: entranceHymn,
      posture: 'stand',
      priestStation: 'procession_in',
      priestGesture: 'folded_hands',
      lectorStation: 'procession_in',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'cathedral_grand',
      postHymnDelayMs: 0,
      subtitle: entranceHymn
        ? `🎵 ${entranceHymn.label}: "${entranceHymn.title}" — Cộng đoàn đứng hát Mở Lễ đón Người Phục Vụ và Cha Chủ Tế tiến lên Cung Thánh.`
        : '🎵 Cộng đoàn đứng hát Ca Nhập Lễ đón đoàn rước tiến lên Cung Thánh.',
      congregationResponse: entranceHymn
        ? `🎵 Cộng đoàn hát Ca Nhập Lễ: "${entranceHymn.cleanTitle || entranceHymn.title}" 🙏`
        : '🎵 Cộng đoàn đứng hát Ca Nhập Lễ tập thể 🙏',
      dialogue: []
    },

    // 2. LÀM DẤU THÁNH GIÁ, LỜI CHÀO & KINH THÚ NHẬN TẬP THỂ
    {
      id: 'sign_and_penitential',
      sectionTitle: 'NGHI THỨC ĐẦU LỄ',
      riteTitle: 'Làm Dấu Thánh Giá & Kinh Thú Nhận Tập Thể',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'altar_facing_people',
      priestGesture: 'orans',
      lectorStation: 'sanctuary_side',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'none',
      postHymnDelayMs: 1800,
      subtitle: 'Cha Chủ Tế làm dấu Thánh Giá mở đầu Thánh Lễ — Cộng đoàn đồng thanh thưa đáp và đọc Kinh Thú Nhận.',
      congregationResponse: '👥 Cộng đoàn: "Và ở cùng Cha! ... Tôi thú nhận cùng Thiên Chúa toàn năng..."',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Nhân danh Cha, và Con, và Thánh Thần.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Amen.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Nguyện xin ân sủng Đức Giê su Kitô, Chúa chúng ta, tình yêu của Chúa Cha, và ơn thông hiệp của Chúa Thánh Thần ở cùng tất cả anh chị em.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Và ở cùng Cha.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Anh chị em thân mến, để xứng đáng cử hành mầu nhiệm thánh, chúng ta hãy thành tâm nhìn nhận tội lỗi chúng ta.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đọc Kinh Thú Nhận',
          text: 'Tôi thú nhận cùng Thiên Chúa toàn năng, và cùng anh chị em: tôi đã phạm tội nhiều trong tư tưởng, lời nói, việc làm, và những điều thiếu sót; lỗi tại tôi, lỗi tại tôi, lỗi tại tôi mọi đàng. Vì vậy tôi xin Đức Bà Maria trọn đời đồng trinh, các thiên thần, các thánh, và anh chị em, khẩn cầu cho tôi trước tòa Thiên Chúa, Chúa chúng ta.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Xin Thiên Chúa toàn năng thương xót, tha tội, và dẫn đưa chúng ta đến sự sống muôn đời.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Amen. Xin Chúa thương xót chúng con. Xin Chúa Kitô thương xót chúng con.'
        }
      ]
    },

    // 3. KINH VINH DANH TẬP THỂ & LỜI NGUYỆN NHẬP LỄ
    {
      id: 'gloria_collect',
      sectionTitle: 'NGHI THỨC ĐẦU LỄ',
      riteTitle: 'Kinh Vinh Danh Tập Thể & Lời Nguyện Nhập Lễ',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'altar_facing_people',
      priestGesture: 'orans',
      lectorStation: 'sanctuary_side',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'altar',
      postHymnDelayMs: 400,
      subtitle: `Kinh Vinh Danh & Lời Nguyện Nhập Lễ (${lit.themeTitle}).`,
      congregationResponse: '👥 Cộng đoàn đọc Kinh Vinh Danh & thưa: "Amen."',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế xướng',
          text: 'Vinh danh Thiên Chúa trên các tầng trời.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đọc Kinh Vinh Danh',
          text: 'Và bình an dưới thế cho người thiện tâm. Chúng con ca ngợi Chúa, chúng con chúc tụng Chúa, chúng con thờ lạy Chúa, chúng con tôn vinh Chúa, chúng con cảm tạ Chúa vì vinh quang cao cả Chúa. Lạy Chúa là Thiên Chúa, là Vua trên trời, là Chúa Cha toàn năng. Chỉ có Chúa là Đấng Thánh, chỉ có Chúa là Chúa, cùng Đức Chúa Thánh Thần trong vinh quang Đức Chúa Cha. Amen.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế — Lời Nguyện Nhập Lễ',
          text: lit.collectPrayer
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Amen.'
        }
      ]
    },

    // 4. BÀI ĐỌC I — NGƯỜI PHỤC VỤ BƯỚC LÊN GIẢNG ĐÀI ĐỌC (CHA NGỒI TẠI GHẾ CHỦ TẾ)
    {
      id: 'first_reading',
      sectionTitle: 'PHỤNG VỤ LỜI CHÚA',
      riteTitle: `Bài Đọc I — ${firstReading.title}`,
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'sit',
      priestStation: 'chair',
      priestGesture: 'seated_listen',
      lectorStation: 'ambo',
      lectorGesture: 'proclaim_book',
      lectorRoleLabel: '📖 Người Phục Vụ • Bài Đọc I',
      altarEffect: 'none',
      bell: 'none',
      postHymnDelayMs: 500,
      subtitle: `Người Phục Vụ đọc Bài Đọc I: ${firstReading.title}`,
      congregationResponse: '👥 Cộng đoàn đồng thanh: "Tạ ơn Chúa."',
      dialogue: [
        {
          role: 'lector',
          label: 'Người Phục Vụ — Bài Đọc I',
          text: firstReading.text
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Tạ ơn Chúa.'
        }
      ]
    },

    // 5. THÁNH VỊNH ĐÁP CA — NGƯỜI PHỤC VỤ XƯỚNG ĐÁP CA TẠI GIẢNG ĐÀI (CHA NGỒI GHẾ CHỦ TẾ)
    {
      id: 'responsorial_psalm',
      sectionTitle: 'THÁNH VỊNH ĐÁP CA',
      riteTitle: `Đáp Ca — ${psalmMeta.psalmTitle}`,
      hymnSlot: 'psalm',
      resolvedHymn: psalmHymn,
      posture: 'sit',
      priestStation: 'chair',
      priestGesture: 'seated_listen',
      lectorStation: 'ambo',
      lectorGesture: 'cantor_sing',
      lectorRoleLabel: '📖 Người Phục Vụ • Xướng Đáp Ca',
      altarEffect: 'none',
      bell: 'none',
      postHymnDelayMs: 0,
      subtitle: psalmHymn
        ? `🎵 ${psalmHymn.title} — Câu Đáp: "${psalmMeta.refrain}"`
        : `🎵 ${psalmMeta.psalmTitle} — Câu Đáp: "${psalmMeta.refrain}"`,
      congregationResponse: `🎵 Đáp Ca: "${psalmMeta.refrain}" 🙏`,
      dialogue: []
    },

    // 6. TUNG HÔ ALLELUIA & CHA CHỦ TẾ BƯỚC LÊN GIẢNG ĐÀI CÔNG BỐ TIN MỪNG
    {
      id: 'gospel',
      sectionTitle: 'PHỤNG VỤ LỜI CHÚA',
      riteTitle: 'Tung Hô Alleluia & Cha Công Bố Tin Mừng',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'ambo',
      priestGesture: 'proclaim_book',
      lectorStation: 'sanctuary_side',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'candle',
      postHymnDelayMs: 1800,
      subtitle: lit.gospelSummary,
      congregationResponse: '👥 Cộng đoàn: "Lạy Chúa, vinh danh Chúa! ... Lạy Chúa Kitô, ngợi khen Chúa!"',
      dialogue: [
        {
          role: 'congregation',
          label: 'Cộng đoàn tung hô Tin Mừng',
          text: lit.alleluiaVerse
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Chúa ở cùng anh chị em.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Và ở cùng Cha.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: lit.gospelAnnouncement
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Lạy Chúa, vinh danh Chúa.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế — Công bố Tin Mừng',
          text: lit.gospelText
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Lạy Chúa Kitô, ngợi khen Chúa.'
        }
      ]
    },

    // 7. BÀI GIẢNG CỦA CHA CHỦ TẾ TẠI GIẢNG ĐÀI
    {
      id: 'homily',
      sectionTitle: 'BÀI GIẢNG LỜI CHÚA',
      riteTitle: `Cha Giảng Lễ: ${lit.themeTitle}`,
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'sit',
      priestStation: 'ambo',
      priestGesture: 'homily',
      lectorStation: 'sanctuary_side',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'none',
      postHymnDelayMs: 550,
      subtitle: `Bài giảng của Cha Chủ Tế: "${lit.themeTitle}".`,
      congregationResponse: '🙏 Cộng đoàn ngồi trang nghiêm lắng nghe Bài Giảng Lời Chúa',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế giảng lễ',
          text: lit.homilyText
        }
      ]
    },

    // 8. LỜI NGUYỆN CHUNG (NGƯỜI PHỤC VỤ BƯỚC LÊN GIẢNG ĐÀI XƯỚNG CẦU NGUYỆN, CHA Ở GHẾ CHỦ TẾ)
    {
      id: 'universal_prayer',
      sectionTitle: 'LỜI NGUYỆN TÍN HỮU',
      riteTitle: 'Người Phục Vụ Đọc Lời Cầu Nguyện Chung',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'chair',
      priestGesture: 'orans',
      lectorStation: 'ambo',
      lectorGesture: 'proclaim_book',
      lectorRoleLabel: '📖 Người Phục Vụ • Lời Cầu Nguyện',
      altarEffect: 'none',
      bell: 'none',
      postHymnDelayMs: 500,
      subtitle: 'Người Phục Vụ bước lên Giảng Đài xướng các ý Lời Nguyện Tín Hữu — Cộng đoàn đồng thanh cầu xin Chúa.',
      congregationResponse: '👥 Cộng đoàn đồng thanh: "Xin Chúa nhậm lời chúng con."',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế mời gọi',
          text: 'Anh chị em thân mến, tin tưởng vào tình thương vô biên của Thiên Chúa, chúng ta cùng tha thiết dâng lên Chúa những lời nguyện xin chung của cộng đoàn.'
        },
        {
          role: 'lector',
          label: 'Người Phục Vụ — Lời Cầu Nguyện 1',
          text: lit.intercessions[0]
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Xin Chúa nhậm lời chúng con.'
        },
        {
          role: 'lector',
          label: 'Người Phục Vụ — Lời Cầu Nguyện 2',
          text: lit.intercessions[1]
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Xin Chúa nhậm lời chúng con.'
        },
        {
          role: 'lector',
          label: 'Người Phục Vụ — Lời Cầu Nguyện 3',
          text: lit.intercessions[2] || lit.intercessions[0]
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Xin Chúa nhậm lời chúng con.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế kết nguyện',
          text: 'Lạy Chúa, xin thương đoái nhận những ước nguyện chân thành của đoàn con cái Chúa, và ban cho chúng con muôn ơn bình an hồn xác. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Amen.'
        }
      ]
    },

    // 9. CA DÂNG LỄ TẬP THỂ
    {
      id: 'offertory',
      sectionTitle: 'CA DÂNG LỄ TẬP THỂ',
      riteTitle: offertoryHymn
        ? `Ca Dâng Lễ — ${offertoryHymn.cleanTitle || offertoryHymn.title}`
        : 'Hát Ca Dâng Lễ Tập Thể & Tiến Dâng Bánh Rượu',
      hymnSlot: 'offertory',
      resolvedHymn: offertoryHymn,
      posture: 'sit',
      priestStation: 'altar_facing_altar',
      priestGesture: 'offertory_lift',
      lectorStation: 'altar_server',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
      altarEffect: 'offertory',
      bell: 'none',
      postHymnDelayMs: 0,
      subtitle: offertoryHymn
        ? `🎵 ${offertoryHymn.label}: "${offertoryHymn.title}" — Tiến dâng bánh miến rượu nho cùng mọi ước nguyện của cộng đoàn lên Bàn Thờ.`
        : '🎵 Cộng đoàn hát Ca Dâng Lễ tiến dâng bánh rượu lên Bàn Thờ.',
      congregationResponse: offertoryHymn
        ? `🎵 Cộng đoàn hát Ca Dâng Lễ: "${offertoryHymn.cleanTitle || offertoryHymn.title}" 🙏`
        : '🎵 Cộng đoàn hát Ca Dâng Lễ tập thể 🙏',
      dialogue: []
    },

    // 10. KINH TẠ ƠN, THÁNH THÁNH THÁNH & TRUYỀN PHÉP MÌNH THÁNH CHÚA
    {
      id: 'consecration_host',
      sectionTitle: 'PHỤNG VỤ THÁNH THỂ',
      riteTitle: 'Kinh Thánh Thánh Thánh & Truyền Phép Mình Thánh Chúa',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'kneel',
      priestStation: 'altar_facing_altar',
      priestGesture: 'elevate_high',
      lectorStation: 'altar_server',
      lectorGesture: 'kneel_adore',
      lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
      altarEffect: 'elevate_host',
      bell: 'sanctus_triple',
      postHymnDelayMs: 1800,
      subtitle: '✟ Tất cả các con hãy nhận lấy mà ăn: NÀY LÀ MÌNH THẦY, hiến tế vì các con.',
      congregationResponse: '👥 Cộng đoàn quỳ đọc Kinh Thánh Thánh Thánh & thờ lạy Mình Thánh Chúa 🙏',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế — Kinh Tiền Tụng',
          text: 'Chúa ở cùng anh chị em.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Và ở cùng Cha.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Hãy nâng tâm hồn lên.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Chúng con đang hướng về Chúa.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Hãy tạ ơn Chúa là Thiên Chúa chúng ta.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Thật là chính đáng. Thánh! Thánh! Thánh! Chúa là Thiên Chúa các đạo binh. Trời đất đầy vinh quang Chúa. Hoan hô Chúa trên các tầng trời! Chúc tụng Đấng ngự đến nhân danh Chúa. Hoan hô Chúa trên các tầng trời!'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế — Truyền Phép Mình Thánh',
          text: 'Lạy Chúa, Chúa thật là Đấng Thánh, là nguồn mọi sự thánh thiện. Xin dùng ơn Thánh Thần Chúa thánh hóa những của lễ này trở nên cho chúng con Mình và Máu Đức Giê su Kitô, Chúa chúng con. Khi tự nguyện nộp mình chịu khổ hình, Người cầm lấy bánh, tạ ơn, bẻ ra và trao cho các môn đệ mà nói: Tất cả các con hãy nhận lấy mà ăn, vì này là Mình Thầy, sẽ bị nộp vì các con.'
        }
      ]
    },

    // 11. TRUYỀN PHÉP CHÉN MÁU THÁNH & TUNG HÔ MẦU NHIỆM ĐỨC TIN
    {
      id: 'consecration_chalice',
      sectionTitle: 'PHỤNG VỤ THÁNH THỂ',
      riteTitle: 'Truyền Phép Chén Máu Thánh & Tung Hô Đức Tin',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'kneel',
      priestStation: 'altar_facing_altar',
      priestGesture: 'elevate_high',
      lectorStation: 'altar_server',
      lectorGesture: 'kneel_adore',
      lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
      altarEffect: 'elevate_chalice',
      bell: 'sanctus_triple',
      postHymnDelayMs: 400,
      subtitle: '✟ NÀY LÀ CHÉN MÁU THẦY, máu Giao Ước mới và vĩnh cửu — Đây là Mầu Nhiệm Đức Tin.',
      congregationResponse: '👥 Cộng đoàn: "Lạy Chúa, chúng con loan truyền Chúa chịu chết, và tuyên xưng Chúa sống lại..."',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế — Truyền Phép Máu Thánh',
          text: 'Cùng một thể thức ấy, sau bữa ăn tối, Người cầm lấy chén, cũng tạ ơn, trao cho các môn đệ mà nói: Tất cả các con hãy nhận lấy mà uống, vì này là Chén Máu Thầy, Máu Giao Ước mới và vĩnh cửu, sẽ đổ ra cho các con và nhiều người được tha tội. Các con hãy làm việc này mà nhớ đến Thầy. Đây là Mầu Nhiệm Đức Tin.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn tung hô Đức Tin',
          text: 'Lạy Chúa, chúng con loan truyền Chúa chịu chết, và tuyên xưng Chúa sống lại, cho tới khi Chúa đến.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế — Vinh Tụng Ca',
          text: 'Chính nhờ Người, với Người và trong Người, mà mọi danh dự và vinh quang đều quy về Chúa là Cha toàn năng, trong sự hợp nhất của Chúa Thánh Thần đến muôn đời.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Amen.'
        }
      ]
    },

    // 12. KINH LẠY CHA TẬP THỂ & HIỆP LỄ THIÊNG LIÊNG
    {
      id: 'communion',
      sectionTitle: 'NGHI THỨC HIỆP LỄ',
      riteTitle: 'Kinh Lạy Cha Tập Thể & Rước Lễ Thiêng Liêng',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'communion_front',
      priestGesture: 'holding_host',
      lectorStation: 'altar_server',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
      altarEffect: 'communion',
      bell: 'altar',
      postHymnDelayMs: 400,
      subtitle: 'Cộng đoàn đồng thanh đọc Kinh Lạy Cha & Rước Chúa Giê su Thánh Thể ngự thiêng liêng vào tâm hồn.',
      congregationResponse: '👥 Cộng đoàn đọc Kinh Lạy Cha & Kinh Rước Lễ Thiêng Liêng 🙏',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Vâng lệnh Chúa Cứu Thế và theo thể thức Người dạy, chúng ta dám nguyện rằng:'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đọc Kinh Lạy Cha',
          text: 'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con, như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Lạy Chúa Giê su Kitô, xin đừng chấp tội chúng con, nhưng xin nhìn đến đức tin của Hội Thánh Chúa, và ban cho Hội Thánh được bình an hợp nhất theo thánh ý Chúa. Bình an của Chúa hằng ở cùng anh chị em.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Và ở cùng Cha. Lạy Chiên Thiên Chúa, Đấng xóa tội trần gian, xin thương xót chúng con. Lạy Chiên Thiên Chúa, Đấng xóa tội trần gian, xin ban bình an cho chúng con.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế nâng Mình Thánh Chúa',
          text: 'Đây Chiên Thiên Chúa, đây Đấng xóa tội trần gian, phúc cho ai được mời đến dự tiệc Chiên Thiên Chúa.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn — Rước Lễ Thiêng Liêng',
          text: 'Lạy Chúa, con chẳng đáng Chúa ngự vào nhà con, nhưng xin Chúa phán một lời, thì linh hồn con sẽ lành mạnh. Lạy Đức Chúa Giê su, con tin thật Chúa ngự trong Phép Mình Thánh. Con kính mến Chúa trên hết mọi sự, cùng ước ao chịu lấy Chúa trong linh hồn con. Xin Chúa hãy ngự vào linh hồn con cách thiêng liêng, xin chớ để con lìa bỏ Chúa bao giờ. Amen.'
        }
      ]
    },

    // 13. PHÉP LÀNH TRỌNG THỂ & SAI ĐI
    {
      id: 'final_blessing',
      sectionTitle: 'NGHI THỨC PHÉP LÀNH CUỐI LỄ',
      riteTitle: 'Phép Lành Trọng Thể & Sai Đi',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'altar_facing_people',
      priestGesture: 'blessing',
      lectorStation: 'altar_server',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'blessing',
      bell: 'cathedral_grand',
      postHymnDelayMs: 500,
      subtitle: 'Cha Chủ Tế ban Phép Lành Trọng Thể — "Thánh Lễ đã xong, chúc anh chị em đi bình an!"',
      congregationResponse: '👥 Cộng đoàn: "Amen! ... Tạ ơn Chúa!"',
      dialogue: [
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Chúa ở cùng anh chị em.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Và ở cùng Cha.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế ban Phép Lành',
          text: 'Xin Thiên Chúa toàn năng là Cha, và Con, và Thánh Thần ban phúc lành và gìn giữ toàn thể anh chị em cùng gia quyến trong ơn bình an.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Amen.'
        },
        {
          role: 'priest',
          label: 'Cha Chủ Tế',
          text: 'Thánh Lễ đã xong, chúc anh chị em đi bình an.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn đồng thanh',
          text: 'Tạ ơn Chúa.'
        }
      ]
    },

    // 14. CA KẾT LỄ TẬP THỂ & RƯỚC KẾT LỄ
    {
      id: 'recessional',
      sectionTitle: 'CA KẾT LỄ TẬP THỂ',
      riteTitle: recessionalHymn
        ? `Ca Kết Lễ — ${recessionalHymn.cleanTitle || recessionalHymn.title}`
        : 'Hát Ca Kết Lễ Tập Thể & Rước Kết Lễ',
      hymnSlot: 'recessional',
      resolvedHymn: recessionalHymn,
      posture: 'stand',
      priestStation: 'procession_out',
      priestGesture: 'folded_hands',
      lectorStation: 'procession_out',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'altar',
      postHymnDelayMs: 0,
      subtitle: recessionalHymn
        ? `🎵 ${recessionalHymn.label}: "${recessionalHymn.title}" — Người Phục Vụ và Cha Chủ Tế cúi chào Bàn Thờ rước về phòng thánh.`
        : '🎵 Cộng đoàn đứng hát Ca Kết Lễ tập thể khi đoàn rước trở về phòng thánh.',
      congregationResponse: recessionalHymn
        ? `🎵 Cộng đoàn hát Ca Kết Lễ: "${recessionalHymn.cleanTitle || recessionalHymn.title}" 🙏`
        : '🎵 Cộng đoàn hát Ca Kết Lễ tập thể trước khi đọc Kinh Kết Lễ 🙏',
      dialogue: []
    },

    // 15. ĐỌC KINH KẾT LỄ TẬP THỂ (KINH CÁM ƠN, KINH TRÔNG CẬY & 3 CÂU LẠY RẤT THÁNH TRÁI TIM)
    {
      id: 'closing_prayer',
      sectionTitle: 'KINH KẾT LỄ TẬP THỂ',
      riteTitle: 'Cộng Đoàn Đọc Kinh Cám Ơn & Kinh Trông Cậy Cuối Lễ',
      hymnSlot: null,
      resolvedHymn: null,
      posture: 'stand',
      priestStation: 'hidden',
      priestGesture: 'folded_hands',
      lectorStation: 'hidden',
      lectorGesture: 'folded_hands',
      lectorRoleLabel: '📖 Người Phục Vụ',
      altarEffect: 'none',
      bell: 'altar',
      postHymnDelayMs: 2000,
      subtitle: 'Toàn thể cộng đoàn đứng trang nghiêm đồng thanh đọc Kinh Cám Ơn, Kinh Trông Cậy và Lạy Rất Thánh Trái Tim kết lễ.',
      congregationResponse: '👥 Cộng đoàn đồng thanh đọc Kinh Kết Lễ Tập Thể 🙏',
      dialogue: [
        {
          role: 'congregation',
          label: 'Cộng đoàn đọc Kinh Cám Ơn & Kinh Trông Cậy',
          text: 'Chúng con cám ơn Đức Chúa Trời là Chúa lòng lành vô cùng, chẳng bỏ chúng con, mà lại sinh ra chúng con, cho chúng con được làm người, cùng hằng gìn giữ chúng con, và ban ơn cho chúng con được sốt sắng hiệp dâng Thánh Lễ hôm nay. Chúng con trông cậy rất thánh Đức Mẹ Chúa Trời, xin chớ chê chớ bỏ lời chúng con nguyện trong cơn gian nan thiếu thốn, Đức Nữ Đồng Trinh hiển vinh sáng láng. Hằng chữa chúng con cho khỏi mọi sự dữ. Amen.'
        },
        {
          role: 'congregation',
          label: 'Cộng đoàn — Lạy Rất Thánh Trái Tim & Làm Dấu Kết Lễ',
          text: 'Lạy Rất Thánh Trái Tim Đức Chúa Giê su, thương xót chúng con. Lạy Trái Tim cực thanh cực tịnh Rất Thánh Đức Bà Maria, cầu cho chúng con. Lạy Ông Thánh Giuse là bạn thanh sạch Đức Bà Maria trọn đời đồng trinh, cầu cho chúng con. Nhân danh Cha, và Con, và Thánh Thần. Amen.'
        }
      ]
    }
  ];

  const rites = rawRites.map((r, idx) => ({
    ...r,
    estimatedDurationMs: estimateStepDurationMs(r, {
      pace,
      voiceEnabled,
      prevWasHymn: idx > 0 && Boolean(rawRites[idx - 1].hymnSlot)
    })
  }));

  return {
    liturgySetId: lit.id,
    liturgyThemeTitle: lit.themeTitle,
    firstReadingId: firstReading.id,
    firstReadingTitle: firstReading.title,
    psalmTitle: psalmMeta.psalmTitle,
    psalmRefrain: psalmMeta.refrain,
    gospelSummary: lit.gospelSummary,
    selectedHymns: {
      entrance: entranceHymn ? entranceHymn.cleanTitle || entranceHymn.title : '',
      psalm: psalmHymn ? psalmHymn.cleanTitle || psalmHymn.title : '',
      offertory: offertoryHymn ? offertoryHymn.cleanTitle || offertoryHymn.title : '',
      recessional: recessionalHymn ? recessionalHymn.cleanTitle || recessionalHymn.title : ''
    },
    rites
  };
}

module.exports = {
  HYMN_TRACK_PROFILES,
  CONGREGATIONAL_HYMN_POOLS,
  PSALM_REFRAINS_BY_TRACK,
  FIRST_READINGS_POOL,
  LITURGY_SETS,
  hydrateMassRandomHistory,
  exportMassRandomHistory,
  buildMassSessionRites
};
