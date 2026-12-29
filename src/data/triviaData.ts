export interface TriviaCategory {
  id: number;
  en: string;
  vi: string;
}

export interface TriviaItemText {
  title: string;
  body: string;
}

export interface TriviaFact {
  id: number;
  categoryId: number;
  en: TriviaItemText;
  vi: TriviaItemText;
}

export const TRIVIA_CATEGORIES: TriviaCategory[] = [
  {
    "id": 1,
    "en": "HISTORY & INVENTION",
    "vi": "LỊCH SỬ & PHÁT MINH"
  },
  {
    "id": 2,
    "en": "MIND-BLOWING NUMBERS",
    "vi": "NHỮNG CON SỐ ĐÁNG KINH NGẠC"
  },
  {
    "id": 3,
    "en": "SCIENCE & MATHEMATICS",
    "vi": "KHOA HỌC & TOÁN HỌC"
  },
  {
    "id": 4,
    "en": "CUBE ANATOMY & MECHANICS",
    "vi": "CẤU TẠO & CƠ CHẾ RUBIK"
  },
  {
    "id": 5,
    "en": "SPEEDCUBING & COMPETITION",
    "vi": "SPEEDCUBING & THI ĐẤU"
  },
  {
    "id": 6,
    "en": "DIFFERENT TYPES OF RUBIK'S CUBES",
    "vi": "NHỮNG LOẠI RUBIK KHÁC NHAU"
  },
  {
    "id": 7,
    "en": "AMAZING CUBE PATTERNS",
    "vi": "NHỮNG MẪU HÌNH RUBIK THÚ VỊ"
  },
  {
    "id": 8,
    "en": "BRAIN POWER & LEARNING",
    "vi": "TRÍ NÃO & HỌC TẬP"
  },
  {
    "id": 9,
    "en": "FUN & SURPRISING FACTS",
    "vi": "NHỮNG ĐIỀU VUI NHỘN & BẤT NGỜ"
  },
  {
    "id": 10,
    "en": "ADVANCED & EXTRAORDINARY FACTS",
    "vi": "NHỮNG SỰ THẬT NÂNG CAO & ĐẶC BIỆT"
  }
];

export const TRIVIA_FACTS: TriviaFact[] = [
  {
    "id": 1,
    "categoryId": 1,
    "en": {
      "title": "The Inventor of the Cube",
      "body": "Ernő Rubik, a Hungarian architect and professor, invented the Rubik's Cube in 1974."
    },
    "vi": {
      "title": "Ai là người phát minh ra Rubik?",
      "body": "Ernő Rubik, một kiến trúc sư và giáo sư người Hungary, đã phát minh ra khối Rubik vào năm 1974."
    }
  },
  {
    "id": 2,
    "categoryId": 1,
    "en": {
      "title": "It Wasn't Always Called Rubik's Cube",
      "body": "The puzzle was originally called the \"Magic Cube\" before it became known as the Rubik's Cube."
    },
    "vi": {
      "title": "Rubik không phải tên gọi ban đầu!",
      "body": "Ban đầu, khối Rubik có tên là \"Magic Cube\", nghĩa là Khối lập phương ma thuật."
    }
  },
  {
    "id": 3,
    "categoryId": 1,
    "en": {
      "title": "The Original Purpose",
      "body": "Ernő Rubik originally created the cube as a teaching tool to help students understand three-dimensional movement and spatial relationships."
    },
    "vi": {
      "title": "Mục đích ban đầu của Rubik",
      "body": "Ernő Rubik tạo ra khối lập phương này như một công cụ giảng dạy, giúp học sinh hiểu về chuyển động ba chiều và tư duy không gian."
    }
  },
  {
    "id": 4,
    "categoryId": 1,
    "en": {
      "title": "The First Working Prototype",
      "body": "The first working prototype was handmade by Ernő Rubik. It was very different from the colorful plastic cubes we use today."
    },
    "vi": {
      "title": "Phiên bản Rubik đầu tiên",
      "body": "Phiên bản đầu tiên được Ernő Rubik tự tay chế tạo. Nó rất khác với những khối Rubik nhựa nhiều màu sắc ngày nay."
    }
  },
  {
    "id": 5,
    "categoryId": 1,
    "en": {
      "title": "The Magic Cube Patent",
      "body": "Ernő Rubik applied for a Hungarian patent for his invention in 1975."
    },
    "vi": {
      "title": "Bằng sáng chế Magic Cube",
      "body": "Ernő Rubik đã nộp đơn xin cấp bằng sáng chế tại Hungary vào năm 1975."
    }
  },
  {
    "id": 6,
    "categoryId": 1,
    "en": {
      "title": "Its International Debut",
      "body": "The Rubik's Cube was introduced to the international toy market in 1980."
    },
    "vi": {
      "title": "Rubik ra mắt quốc tế",
      "body": "Rubik được giới thiệu rộng rãi trên thị trường đồ chơi quốc tế vào năm 1980."
    }
  },
  {
    "id": 7,
    "categoryId": 1,
    "en": {
      "title": "A Worldwide Sensation",
      "body": "The Rubik's Cube became one of the most recognizable toys of the 1980s."
    },
    "vi": {
      "title": "Cơn sốt trên toàn thế giới",
      "body": "Rubik trở thành một trong những món đồ chơi nổi tiếng nhất thập niên 1980."
    }
  },
  {
    "id": 8,
    "categoryId": 1,
    "en": {
      "title": "The First World Championship",
      "body": "The first official Rubik's Cube World Championship took place in Budapest, Hungary, in 1982."
    },
    "vi": {
      "title": "Giải vô địch thế giới đầu tiên",
      "body": "Giải vô địch Rubik thế giới chính thức đầu tiên được tổ chức tại Budapest, Hungary, vào năm 1982."
    }
  },
  {
    "id": 9,
    "categoryId": 1,
    "en": {
      "title": "The Inventor's Birthday",
      "body": "Ernő Rubik was born on July 13, 1944."
    },
    "vi": {
      "title": "Ngày sinh của người phát minh",
      "body": "Ernő Rubik sinh ngày 13 tháng 7 năm 1944."
    }
  },
  {
    "id": 10,
    "categoryId": 1,
    "en": {
      "title": "More Than a Toy",
      "body": "The Rubik's Cube is also used in mathematics, computer science, engineering, and educational activities."
    },
    "vi": {
      "title": "Rubik không chỉ là một món đồ chơi",
      "body": "Rubik còn được sử dụng trong toán học, khoa học máy tính, kỹ thuật và các hoạt động giáo dục."
    }
  },
  {
    "id": 11,
    "categoryId": 2,
    "en": {
      "title": "43 Quintillion Possibilities",
      "body": "A standard 3×3 Rubik's Cube has exactly 43,252,003,274,489,856,000 possible positions!"
    },
    "vi": {
      "title": "43 tỷ tỷ trạng thái",
      "body": "Một khối Rubik 3×3 có chính xác 43.252.003.274.489.856.000 trạng thái khác nhau!"
    }
  },
  {
    "id": 12,
    "categoryId": 2,
    "en": {
      "title": "More Than 43 Billion Billion",
      "body": "There are so many possible cube positions that randomly scrambling one is extremely unlikely to produce a particular position you have seen before."
    },
    "vi": {
      "title": "Hơn 43 tỷ tỷ khả năng",
      "body": "Có quá nhiều trạng thái Rubik khác nhau đến mức việc xáo trộn ngẫu nhiên rất khó tạo ra chính xác một trạng thái mà bạn từng gặp trước đó."
    }
  },
  {
    "id": 13,
    "categoryId": 2,
    "en": {
      "title": "Six Colorful Sides",
      "body": "A traditional 3×3 Rubik's Cube has six different face colors."
    },
    "vi": {
      "title": "Sáu mặt đầy màu sắc",
      "body": "Một khối Rubik 3×3 truyền thống có sáu màu khác nhau."
    }
  },
  {
    "id": 14,
    "categoryId": 2,
    "en": {
      "title": "54 Colored Squares",
      "body": "A standard 3×3 cube has 54 visible colored squares: nine on each of its six faces."
    },
    "vi": {
      "title": "54 ô màu",
      "body": "Rubik 3×3 có tổng cộng 54 ô màu nhìn thấy được, mỗi mặt có 9 ô."
    }
  },
  {
    "id": 15,
    "categoryId": 2,
    "en": {
      "title": "Eight Corner Pieces",
      "body": "A 3×3 cube has eight corner pieces. Each corner has three colored sides."
    },
    "vi": {
      "title": "Tám viên góc",
      "body": "Một khối Rubik 3×3 có 8 viên góc. Mỗi viên có 3 mặt màu."
    }
  },
  {
    "id": 16,
    "categoryId": 2,
    "en": {
      "title": "Twelve Edge Pieces",
      "body": "A 3×3 cube has twelve edge pieces. Each edge has two colored sides."
    },
    "vi": {
      "title": "Mười hai viên cạnh",
      "body": "Rubik 3×3 có 12 viên cạnh. Mỗi viên có 2 mặt màu."
    }
  },
  {
    "id": 17,
    "categoryId": 2,
    "en": {
      "title": "Six Center Pieces",
      "body": "A standard 3×3 cube has six center pieces, one for each face."
    },
    "vi": {
      "title": "Sáu viên trung tâm",
      "body": "Một khối Rubik 3×3 có 6 viên trung tâm, mỗi mặt có một viên."
    }
  },
  {
    "id": 18,
    "categoryId": 2,
    "en": {
      "title": "The Hidden Mechanism",
      "body": "The colorful outside of a Rubik's Cube hides an internal mechanism that holds all its moving pieces together."
    },
    "vi": {
      "title": "Cơ chế ẩn bên trong",
      "body": "Bên dưới lớp màu sắc bên ngoài là một cơ chế bên trong giúp giữ các mảnh Rubik kết nối với nhau."
    }
  },
  {
    "id": 19,
    "categoryId": 2,
    "en": {
      "title": "The Famous 20-Move Number",
      "body": "Mathematicians proved that every possible 3×3 position can be solved in 20 moves or fewer, when a 90°, 180°, or 270° face turn each counts as one move."
    },
    "vi": {
      "title": "Con số 20 bước nổi tiếng",
      "body": "Các nhà toán học đã chứng minh rằng mọi trạng thái hợp lệ của Rubik 3×3 đều có thể giải trong tối đa 20 bước, nếu một lần xoay 90°, 180° hoặc 270° đều được tính là một bước."
    }
  },
  {
    "id": 20,
    "categoryId": 2,
    "en": {
      "title": "The Cube's Smallest Challenge",
      "body": "Some scrambled cube positions can be solved with just one move!"
    },
    "vi": {
      "title": "Có những trạng thái chỉ cần một bước",
      "body": "Một số trạng thái Rubik đã bị xáo trộn có thể được giải chỉ bằng một bước xoay!"
    }
  },
  {
    "id": 21,
    "categoryId": 3,
    "en": {
      "title": "Rubik's Cube Is Mathematics",
      "body": "The Rubik's Cube is a fascinating example of mathematics in action."
    },
    "vi": {
      "title": "Rubik là một trò chơi toán học",
      "body": "Rubik là một ví dụ thú vị cho thấy toán học có thể xuất hiện trong những trò chơi hằng ngày."
    }
  },
  {
    "id": 22,
    "categoryId": 3,
    "en": {
      "title": "What Is an Algorithm?",
      "body": "An algorithm is a sequence of moves designed to achieve a particular result on the cube."
    },
    "vi": {
      "title": "Thuật toán là gì?",
      "body": "Thuật toán là một chuỗi các bước xoay được thiết kế để đạt được một kết quả nhất định trên khối Rubik."
    }
  },
  {
    "id": 23,
    "categoryId": 3,
    "en": {
      "title": "Algorithms Are Like Recipes",
      "body": "Just like a cooking recipe tells you what to do step by step, a Rubik's Cube algorithm tells you which moves to make."
    },
    "vi": {
      "title": "Thuật toán giống như công thức nấu ăn",
      "body": "Giống như công thức nấu ăn hướng dẫn bạn từng bước, thuật toán Rubik chỉ cho bạn những bước xoay cần thực hiện."
    }
  },
  {
    "id": 24,
    "categoryId": 3,
    "en": {
      "title": "The Six Basic Faces",
      "body": "The six faces are commonly represented by the letters U, D, L, R, F, and B."
    },
    "vi": {
      "title": "Sáu mặt cơ bản của Rubik",
      "body": "Sáu mặt của Rubik thường được ký hiệu bằng các chữ cái U, D, L, R, F và B."
    }
  },
  {
    "id": 25,
    "categoryId": 3,
    "en": {
      "title": "What Does R Mean?",
      "body": "In cube notation, R means turning the right face clockwise when looking directly at that face."
    },
    "vi": {
      "title": "Chữ R có nghĩa là gì?",
      "body": "Trong ký hiệu Rubik, R có nghĩa là xoay mặt bên phải theo chiều kim đồng hồ khi nhìn trực tiếp vào mặt đó."
    }
  },
  {
    "id": 26,
    "categoryId": 3,
    "en": {
      "title": "What Does R' Mean?",
      "body": "The symbol R' means turning the right face in the opposite direction."
    },
    "vi": {
      "title": "Ký hiệu R' có nghĩa là gì?",
      "body": "Ký hiệu R' có nghĩa là xoay mặt bên phải theo chiều ngược lại."
    }
  },
  {
    "id": 27,
    "categoryId": 3,
    "en": {
      "title": "What Does R2 Mean?",
      "body": "R2 means turning the right face twice, making a 180-degree turn."
    },
    "vi": {
      "title": "Ký hiệu R2 có nghĩa là gì?",
      "body": "R2 có nghĩa là xoay mặt bên phải hai lần, tương đương một góc 180 độ."
    }
  },
  {
    "id": 28,
    "categoryId": 3,
    "en": {
      "title": "A Cube Has Its Own Language",
      "body": "Speedcubers use special notation to describe cube moves. This allows them to communicate algorithms quickly."
    },
    "vi": {
      "title": "Rubik có ngôn ngữ riêng",
      "body": "Những người chơi Rubik sử dụng ký hiệu đặc biệt để mô tả các bước xoay, giúp giao tiếp thuật toán nhanh chóng."
    }
  },
  {
    "id": 29,
    "categoryId": 3,
    "en": {
      "title": "A Cube Can Be Studied by Computers",
      "body": "Mathematicians and computer scientists have used powerful computers to study all possible positions of the 3×3 cube."
    },
    "vi": {
      "title": "Máy tính có thể nghiên cứu Rubik",
      "body": "Các nhà toán học và chuyên gia máy tính đã sử dụng máy tính mạnh để nghiên cứu tất cả các trạng thái có thể có của Rubik 3×3."
    }
  },
  {
    "id": 30,
    "categoryId": 3,
    "en": {
      "title": "The Mathematics of Patterns",
      "body": "Rubik's Cube is connected to a branch of mathematics called group theory, which studies mathematical structures and operations."
    },
    "vi": {
      "title": "Toán học đằng sau các mẫu hình",
      "body": "Rubik có liên quan đến một lĩnh vực toán học gọi là lý thuyết nhóm, chuyên nghiên cứu các cấu trúc và phép toán toán học."
    }
  },
  {
    "id": 31,
    "categoryId": 4,
    "en": {
      "title": "The Center Pieces Stay in Their Relative Positions",
      "body": "On a standard 3×3 cube, the center pieces stay in their relative positions as the faces turn. They determine the color arrangement of each face."
    },
    "vi": {
      "title": "Viên trung tâm giữ nguyên vị trí tương đối",
      "body": "Trên Rubik 3×3 tiêu chuẩn, các viên trung tâm giữ nguyên vị trí tương đối khi xoay các mặt. Chúng giúp xác định màu sắc của từng mặt."
    }
  },
  {
    "id": 32,
    "categoryId": 4,
    "en": {
      "title": "Corners Have Three Colors",
      "body": "Every corner piece has three colored stickers or colored plastic surfaces."
    },
    "vi": {
      "title": "Viên góc có ba màu",
      "body": "Mỗi viên góc có ba mặt màu khác nhau."
    }
  },
  {
    "id": 33,
    "categoryId": 4,
    "en": {
      "title": "Edges Have Two Colors",
      "body": "Every edge piece has two colored surfaces."
    },
    "vi": {
      "title": "Viên cạnh có hai màu",
      "body": "Mỗi viên cạnh có hai mặt màu khác nhau."
    }
  },
  {
    "id": 34,
    "categoryId": 4,
    "en": {
      "title": "The Cube Is Not Made of 27 Independent Blocks",
      "body": "Although it looks like 27 little cubes, the visible puzzle pieces are connected through a hidden internal mechanism."
    },
    "vi": {
      "title": "Rubik không được tạo thành từ 27 khối độc lập",
      "body": "Mặc dù nhìn giống như 27 khối nhỏ ghép lại, các mảnh Rubik thực tế được kết nối với nhau thông qua cơ chế bên trong."
    }
  },
  {
    "id": 35,
    "categoryId": 4,
    "en": {
      "title": "The Core Holds Everything Together",
      "body": "Inside a traditional 3×3 mechanism, a central structure supports the six center assemblies and the moving pieces."
    },
    "vi": {
      "title": "Lõi bên trong giữ các mảnh Rubik",
      "body": "Trong cơ chế Rubik 3×3 truyền thống, một cấu trúc trung tâm hỗ trợ sáu cụm viên trung tâm và các mảnh có thể xoay."
    }
  },
  {
    "id": 36,
    "categoryId": 4,
    "en": {
      "title": "Every Face Can Turn Independently",
      "body": "The six faces of a standard cube can be rotated to rearrange its colored pieces."
    },
    "vi": {
      "title": "Mỗi mặt đều có thể xoay",
      "body": "Sáu mặt của Rubik tiêu chuẩn có thể xoay để thay đổi vị trí các mảnh màu."
    }
  },
  {
    "id": 37,
    "categoryId": 4,
    "en": {
      "title": "A 180-Degree Turn Is Called a Half Turn",
      "body": "When you rotate a face by half a circle, you have performed a half turn."
    },
    "vi": {
      "title": "Xoay 180 độ được gọi là xoay nửa vòng",
      "body": "Khi bạn xoay một mặt đúng nửa vòng tròn, đó được gọi là một lần xoay nửa vòng."
    }
  },
  {
    "id": 38,
    "categoryId": 4,
    "en": {
      "title": "The Cube Has a Solved Position",
      "body": "A cube is solved when every face displays only one color."
    },
    "vi": {
      "title": "Rubik có trạng thái hoàn thành",
      "body": "Rubik được xem là giải xong khi mỗi mặt chỉ có một màu duy nhất."
    }
  },
  {
    "id": 39,
    "categoryId": 4,
    "en": {
      "title": "Not Every Scramble Is Possible",
      "body": "Some arrangements cannot be created by legal turns of a normal cube. A properly scrambled cube always follows certain mathematical rules."
    },
    "vi": {
      "title": "Không phải mọi cách sắp xếp đều hợp lệ",
      "body": "Có những cách sắp xếp không thể tạo ra bằng các bước xoay hợp lệ. Một khối Rubik được xáo trộn đúng cách luôn tuân theo những quy luật toán học nhất định."
    }
  },
  {
    "id": 40,
    "categoryId": 4,
    "en": {
      "title": "You Can Take Some Cubes Apart",
      "body": "Some cube designs can be disassembled and reassembled, although doing so incorrectly can damage the puzzle or create an invalid configuration."
    },
    "vi": {
      "title": "Một số loại Rubik có thể tháo rời",
      "body": "Một số thiết kế Rubik có thể được tháo ra và lắp lại, nhưng nếu lắp sai có thể làm hỏng hoặc tạo ra trạng thái không hợp lệ."
    }
  },
  {
    "id": 41,
    "categoryId": 5,
    "en": {
      "title": "Speedcubing Is a Sport",
      "body": "Speedcubing is the activity of solving twisty puzzles as quickly as possible."
    },
    "vi": {
      "title": "Speedcubing là một môn thể thao",
      "body": "Speedcubing là hoạt động giải Rubik và các câu đố xoay trong thời gian nhanh nhất có thể."
    }
  },
  {
    "id": 42,
    "categoryId": 5,
    "en": {
      "title": "Meet the WCA",
      "body": "The World Cube Association, or WCA, organizes official speedcubing competitions around the world."
    },
    "vi": {
      "title": "WCA là gì?",
      "body": "WCA, viết tắt của World Cube Association, là Hiệp hội Rubik Thế giới, tổ chức các giải đấu Rubik chính thức trên toàn cầu."
    }
  },
  {
    "id": 43,
    "categoryId": 5,
    "en": {
      "title": "Not Just One Cube Event",
      "body": "Official competitions include different puzzles, such as 2×2, 3×3, 4×4, 5×5, and several other puzzle categories."
    },
    "vi": {
      "title": "Không chỉ có một nội dung thi đấu",
      "body": "Các cuộc thi chính thức bao gồm nhiều loại câu đố như 2×2, 3×3, 4×4, 5×5 và nhiều thể loại khác."
    }
  },
  {
    "id": 44,
    "categoryId": 5,
    "en": {
      "title": "One-Handed Solving",
      "body": "Competitors can participate in an official event where they solve a cube using only one hand."
    },
    "vi": {
      "title": "Giải Rubik bằng một tay",
      "body": "Người chơi có thể tham gia nội dung thi đấu giải Rubik chỉ bằng một tay."
    }
  },
  {
    "id": 45,
    "categoryId": 5,
    "en": {
      "title": "Blindfolded Solving Is Real",
      "body": "Some competitors memorize a scrambled cube and solve it while wearing a blindfold."
    },
    "vi": {
      "title": "Giải Rubik bịt mắt là có thật!",
      "body": "Một số người chơi ghi nhớ trạng thái Rubik đã bị xáo trộn rồi giải nó khi đang bị bịt mắt."
    }
  },
  {
    "id": 46,
    "categoryId": 5,
    "en": {
      "title": "Average Times Matter",
      "body": "In many official speedcubing events, competitors complete several attempts, and an average is calculated from their results."
    },
    "vi": {
      "title": "Thời gian trung bình rất quan trọng",
      "body": "Trong nhiều nội dung thi đấu Speedcubing chính thức, người chơi thực hiện nhiều lần giải và kết quả trung bình được tính từ các lần thi."
    }
  },
  {
    "id": 47,
    "categoryId": 5,
    "en": {
      "title": "Inspection Time",
      "body": "In standard WCA speedsolving events, competitors get a short inspection period before starting their timed solve."
    },
    "vi": {
      "title": "Thời gian quan sát Rubik",
      "body": "Trong các nội dung thi đấu tốc độ tiêu chuẩn của WCA, người chơi được dành một khoảng thời gian ngắn để quan sát Rubik trước khi bắt đầu."
    }
  },
  {
    "id": 48,
    "categoryId": 5,
    "en": {
      "title": "Speedcubers Memorize Algorithms",
      "body": "Competitive cubers often memorize many different algorithms to solve specific cube situations."
    },
    "vi": {
      "title": "Người chơi tốc độ ghi nhớ thuật toán",
      "body": "Những người chơi chuyên nghiệp thường ghi nhớ nhiều thuật toán khác nhau để giải các tình huống cụ thể."
    }
  },
  {
    "id": 49,
    "categoryId": 5,
    "en": {
      "title": "Practice Makes Faster",
      "body": "Regular practice helps cubers improve their recognition, finger movements, and solving efficiency."
    },
    "vi": {
      "title": "Luyện tập giúp giải nhanh hơn",
      "body": "Luyện tập thường xuyên giúp người chơi cải thiện khả năng nhận diện tình huống, thao tác ngón tay và hiệu quả giải Rubik."
    }
  },
  {
    "id": 50,
    "categoryId": 5,
    "en": {
      "title": "A Competition Requires More Than Speed",
      "body": "Official competitions also have rules for inspection, timing, penalties, and puzzle handling."
    },
    "vi": {
      "title": "Thi đấu không chỉ cần tốc độ",
      "body": "Các giải đấu chính thức còn có quy định về thời gian quan sát, bấm giờ, hình phạt và cách sử dụng Rubik."
    }
  },
  {
    "id": 51,
    "categoryId": 6,
    "en": {
      "title": "The 2×2 Cube",
      "body": "The 2×2 cube is often called the Pocket Cube. It has only eight corner pieces."
    },
    "vi": {
      "title": "Rubik 2×2",
      "body": "Rubik 2×2 còn được gọi là Pocket Cube. Nó chỉ có 8 viên góc."
    }
  },
  {
    "id": 52,
    "categoryId": 6,
    "en": {
      "title": "The 4×4 Cube",
      "body": "The 4×4 cube is also known as the Rubik's Revenge."
    },
    "vi": {
      "title": "Rubik 4×4",
      "body": "Rubik 4×4 còn có tên gọi là Rubik's Revenge."
    }
  },
  {
    "id": 53,
    "categoryId": 6,
    "en": {
      "title": "The 5×5 Cube",
      "body": "The 5×5 cube is sometimes called the Professor's Cube."
    },
    "vi": {
      "title": "Rubik 5×5",
      "body": "Rubik 5×5 đôi khi được gọi là Professor's Cube."
    }
  },
  {
    "id": 54,
    "categoryId": 6,
    "en": {
      "title": "Bigger Cubes Exist",
      "body": "There are 6×6, 7×7, and even larger NxN cubes."
    },
    "vi": {
      "title": "Có những khối Rubik lớn hơn nữa",
      "body": "Ngoài 5×5 còn có Rubik 6×6, 7×7 và nhiều loại có kích thước lớn hơn."
    }
  },
  {
    "id": 55,
    "categoryId": 6,
    "en": {
      "title": "The Pyraminx",
      "body": "The Pyraminx is a pyramid-shaped twisty puzzle with four triangular faces."
    },
    "vi": {
      "title": "Pyraminx",
      "body": "Pyraminx là một loại câu đố xoay có hình kim tự tháp với bốn mặt tam giác."
    }
  },
  {
    "id": 56,
    "categoryId": 6,
    "en": {
      "title": "The Megaminx",
      "body": "The Megaminx is a dodecahedron-shaped puzzle with twelve faces."
    },
    "vi": {
      "title": "Megaminx",
      "body": "Megaminx có hình khối mười hai mặt và mỗi mặt đều có thể xoay."
    }
  },
  {
    "id": 57,
    "categoryId": 6,
    "en": {
      "title": "The Mirror Cube",
      "body": "The Mirror Cube uses pieces of different shapes and sizes. It is solved by shape rather than by matching colors."
    },
    "vi": {
      "title": "Mirror Cube",
      "body": "Mirror Cube sử dụng các mảnh có hình dạng và kích thước khác nhau. Người chơi giải nó bằng cách sắp xếp hình dạng thay vì ghép màu sắc."
    }
  },
  {
    "id": 58,
    "categoryId": 6,
    "en": {
      "title": "The Skewb",
      "body": "The Skewb is a twisty puzzle that turns around its corners instead of its face centers."
    },
    "vi": {
      "title": "Skewb",
      "body": "Skewb là một loại câu đố xoay có cơ chế xoay quanh các góc thay vì tâm của các mặt."
    }
  },
  {
    "id": 59,
    "categoryId": 6,
    "en": {
      "title": "The Square-1",
      "body": "The Square-1 can change its overall shape as you turn it, making it very different from a regular cube."
    },
    "vi": {
      "title": "Square-1",
      "body": "Square-1 có thể thay đổi hình dạng tổng thể khi xoay, khiến nó khác biệt so với Rubik thông thường."
    }
  },
  {
    "id": 60,
    "categoryId": 6,
    "en": {
      "title": "The 1×1 Cube",
      "body": "The 1×1 cube is a humorous puzzle concept. Since it has only one visible piece, there is practically nothing to scramble!"
    },
    "vi": {
      "title": "Rubik 1×1",
      "body": "Rubik 1×1 là một ý tưởng câu đố mang tính hài hước. Vì chỉ có một mảnh nhìn thấy được nên gần như không có gì để xáo trộn!"
    }
  },
  {
    "id": 61,
    "categoryId": 7,
    "en": {
      "title": "The Checkerboard Pattern",
      "body": "You can create a checkerboard pattern on a Rubik's Cube using a special sequence of moves."
    },
    "vi": {
      "title": "Mẫu hình bàn cờ",
      "body": "Bạn có thể tạo ra mẫu hình bàn cờ trên Rubik bằng một chuỗi bước xoay đặc biệt."
    }
  },
  {
    "id": 62,
    "categoryId": 7,
    "en": {
      "title": "The Cube-in-a-Cube Pattern",
      "body": "Some algorithms create the illusion of a smaller cube inside a larger cube."
    },
    "vi": {
      "title": "Mẫu hình khối lập phương trong khối lập phương",
      "body": "Một số thuật toán tạo ra hình ảnh giống như có một khối lập phương nhỏ nằm bên trong một khối lớn hơn."
    }
  },
  {
    "id": 63,
    "categoryId": 7,
    "en": {
      "title": "The Six Spots Pattern",
      "body": "A special pattern can make the center of each face look like a different colored spot."
    },
    "vi": {
      "title": "Mẫu hình sáu chấm",
      "body": "Một thuật toán đặc biệt có thể tạo ra hình ảnh giống như mỗi mặt Rubik có một chấm màu ở chính giữa."
    }
  },
  {
    "id": 64,
    "categoryId": 7,
    "en": {
      "title": "The Superflip",
      "body": "The Superflip is a special position where all twelve edge pieces are flipped while all corners remain in their solved positions."
    },
    "vi": {
      "title": "Superflip",
      "body": "Superflip là một trạng thái đặc biệt trong đó cả 12 viên cạnh đều bị lật hướng, trong khi tất cả các viên góc vẫn ở vị trí đã giải."
    }
  },
  {
    "id": 65,
    "categoryId": 7,
    "en": {
      "title": "The Cross Pattern",
      "body": "You can create different cross patterns on the faces of a cube using algorithms."
    },
    "vi": {
      "title": "Mẫu hình chữ thập",
      "body": "Bạn có thể tạo ra nhiều mẫu hình chữ thập khác nhau trên Rubik bằng các thuật toán."
    }
  },
  {
    "id": 66,
    "categoryId": 7,
    "en": {
      "title": "A Solved Cube Can Become a Work of Art",
      "body": "With the right moves, you can transform a solved cube into many beautiful patterns."
    },
    "vi": {
      "title": "Rubik đã giải xong có thể trở thành tác phẩm nghệ thuật",
      "body": "Với những bước xoay phù hợp, bạn có thể biến một khối Rubik đã giải xong thành nhiều mẫu hình đẹp mắt."
    }
  },
  {
    "id": 67,
    "categoryId": 7,
    "en": {
      "title": "Repeating Algorithms Can Create Patterns",
      "body": "Repeating certain move sequences can produce interesting designs."
    },
    "vi": {
      "title": "Lặp lại thuật toán có thể tạo ra mẫu hình",
      "body": "Lặp lại một số chuỗi bước xoay nhất định có thể tạo nên những thiết kế thú vị."
    }
  },
  {
    "id": 68,
    "categoryId": 7,
    "en": {
      "title": "Patterns Are Not Random Decorations",
      "body": "Many cube patterns are created using carefully planned algorithms."
    },
    "vi": {
      "title": "Các mẫu hình không phải được tạo ngẫu nhiên",
      "body": "Nhiều mẫu hình Rubik được tạo ra nhờ các thuật toán được tính toán cẩn thận."
    }
  },
  {
    "id": 69,
    "categoryId": 7,
    "en": {
      "title": "The Cube Can Make Symmetrical Designs",
      "body": "Some cube patterns use symmetry to create visually balanced arrangements."
    },
    "vi": {
      "title": "Rubik có thể tạo ra các mẫu hình đối xứng",
      "body": "Một số mẫu hình Rubik sử dụng tính đối xứng để tạo nên những cách sắp xếp cân đối và đẹp mắt."
    }
  },
  {
    "id": 70,
    "categoryId": 7,
    "en": {
      "title": "There Are Many Ways to Decorate a Cube",
      "body": "Cubers enjoy experimenting with different patterns, including stripes, spots, checkerboards, and geometric designs."
    },
    "vi": {
      "title": "Có rất nhiều cách trang trí Rubik",
      "body": "Người chơi Rubik thích thử nghiệm nhiều mẫu hình khác nhau như sọc, chấm, bàn cờ và các thiết kế hình học."
    }
  },
  {
    "id": 71,
    "categoryId": 8,
    "en": {
      "title": "Rubik's Cube Trains Spatial Thinking",
      "body": "Practicing with a cube can help develop the ability to visualize objects and movements in three-dimensional space."
    },
    "vi": {
      "title": "Rubik rèn luyện tư duy không gian",
      "body": "Luyện tập với Rubik có thể giúp phát triển khả năng hình dung vật thể và chuyển động trong không gian ba chiều."
    }
  },
  {
    "id": 72,
    "categoryId": 8,
    "en": {
      "title": "Memory Gets a Workout",
      "body": "Learning algorithms gives your memory something interesting to practice."
    },
    "vi": {
      "title": "Trí nhớ được rèn luyện",
      "body": "Việc học các thuật toán giúp bạn có thêm cơ hội rèn luyện trí nhớ."
    }
  },
  {
    "id": 73,
    "categoryId": 8,
    "en": {
      "title": "Concentration Is Important",
      "body": "Solving a cube requires paying attention to pieces, colors, and move sequences."
    },
    "vi": {
      "title": "Sự tập trung rất quan trọng",
      "body": "Giải Rubik đòi hỏi bạn phải chú ý đến các mảnh, màu sắc và chuỗi bước xoay."
    }
  },
  {
    "id": 74,
    "categoryId": 8,
    "en": {
      "title": "Problem-Solving Skills Matter",
      "body": "Every scramble presents a new challenge that requires planning and logical thinking."
    },
    "vi": {
      "title": "Kỹ năng giải quyết vấn đề rất cần thiết",
      "body": "Mỗi lần xáo trộn tạo ra một thử thách mới, đòi hỏi sự lên kế hoạch và tư duy logic."
    }
  },
  {
    "id": 75,
    "categoryId": 8,
    "en": {
      "title": "Patience Is Part of Solving",
      "body": "You might not solve a cube immediately, but every attempt can teach you something."
    },
    "vi": {
      "title": "Kiên nhẫn là một phần của việc giải Rubik",
      "body": "Bạn có thể không giải được Rubik ngay lập tức, nhưng mỗi lần thử đều có thể giúp bạn học được điều gì đó."
    }
  },
  {
    "id": 76,
    "categoryId": 8,
    "en": {
      "title": "Mistakes Can Teach You",
      "body": "Making a wrong turn can help you understand why certain algorithms work."
    },
    "vi": {
      "title": "Sai lầm cũng giúp bạn học hỏi",
      "body": "Một bước xoay sai có thể giúp bạn hiểu rõ hơn tại sao một thuật toán nhất định lại hoạt động."
    }
  },
  {
    "id": 77,
    "categoryId": 8,
    "en": {
      "title": "Learning One Step at a Time Works",
      "body": "Many beginners solve the cube by learning a sequence of smaller stages."
    },
    "vi": {
      "title": "Học từng bước sẽ dễ dàng hơn",
      "body": "Nhiều người mới bắt đầu giải Rubik bằng cách học từng giai đoạn nhỏ."
    }
  },
  {
    "id": 78,
    "categoryId": 8,
    "en": {
      "title": "You Don't Have to Be a Genius",
      "body": "Anyone willing to learn and practice can understand how to solve a Rubik's Cube."
    },
    "vi": {
      "title": "Bạn không cần phải là thiên tài",
      "body": "Bất kỳ ai sẵn sàng học hỏi và luyện tập đều có thể hiểu cách giải Rubik."
    }
  },
  {
    "id": 79,
    "categoryId": 8,
    "en": {
      "title": "Faster Fingers Are Not Everything",
      "body": "Recognizing the correct pattern and choosing the right algorithm are just as important as turning quickly."
    },
    "vi": {
      "title": "Ngón tay nhanh không phải là tất cả",
      "body": "Nhận diện đúng tình huống và chọn thuật toán phù hợp cũng quan trọng như tốc độ xoay."
    }
  },
  {
    "id": 80,
    "categoryId": 8,
    "en": {
      "title": "Every Expert Was Once a Beginner",
      "body": "Even the world's best cubers had to learn their first moves!"
    },
    "vi": {
      "title": "Mọi chuyên gia đều từng là người mới bắt đầu",
      "body": "Ngay cả những người chơi Rubik giỏi nhất thế giới cũng từng phải học những bước xoay đầu tiên!"
    }
  },
  {
    "id": 81,
    "categoryId": 9,
    "en": {
      "title": "The Cube Can Be Solved Blindfolded",
      "body": "Blindfolded cubers memorize the cube's position before solving it without looking."
    },
    "vi": {
      "title": "Có thể giải Rubik khi bị bịt mắt",
      "body": "Người chơi Rubik bịt mắt ghi nhớ trạng thái của khối Rubik trước khi giải mà không cần nhìn."
    }
  },
  {
    "id": 82,
    "categoryId": 9,
    "en": {
      "title": "Some Cubes Have Magnets",
      "body": "Modern speedcubes often contain magnets that help align the turning layers."
    },
    "vi": {
      "title": "Một số Rubik có nam châm",
      "body": "Nhiều loại Rubik tốc độ hiện đại sử dụng nam châm để giúp các lớp xoay căn chỉnh chính xác hơn."
    }
  },
  {
    "id": 83,
    "categoryId": 9,
    "en": {
      "title": "Not All Cubes Have Stickers",
      "body": "Many modern cubes use colored plastic instead of stickers."
    },
    "vi": {
      "title": "Không phải Rubik nào cũng có miếng dán",
      "body": "Nhiều loại Rubik hiện đại sử dụng nhựa có màu thay vì miếng dán."
    }
  },
  {
    "id": 84,
    "categoryId": 9,
    "en": {
      "title": "Some Cubes Turn Very Smoothly",
      "body": "Modern speedcubes are designed with special mechanisms to make turning faster and smoother."
    },
    "vi": {
      "title": "Một số Rubik xoay rất mượt",
      "body": "Các loại Rubik tốc độ hiện đại được thiết kế với cơ chế đặc biệt giúp xoay nhanh và mượt hơn."
    }
  },
  {
    "id": 85,
    "categoryId": 9,
    "en": {
      "title": "There Are Electronic Cubes",
      "body": "Some smart cubes contain electronic sensors that can track moves and connect to mobile applications."
    },
    "vi": {
      "title": "Có cả Rubik điện tử",
      "body": "Một số Rubik thông minh có cảm biến điện tử giúp ghi nhận các bước xoay và kết nối với ứng dụng trên điện thoại."
    }
  },
  {
    "id": 86,
    "categoryId": 9,
    "en": {
      "title": "You Can Learn Cube Solving Through an App",
      "body": "Some applications teach users how to solve the cube through guided instructions and interactive demonstrations."
    },
    "vi": {
      "title": "Bạn có thể học giải Rubik bằng ứng dụng",
      "body": "Một số ứng dụng hướng dẫn người chơi giải Rubik thông qua các chỉ dẫn từng bước và hình minh họa tương tác."
    }
  },
  {
    "id": 87,
    "categoryId": 9,
    "en": {
      "title": "The Cube Has Inspired Artists",
      "body": "Artists have used Rubik's Cubes to create large mosaics and colorful portraits."
    },
    "vi": {
      "title": "Rubik đã truyền cảm hứng cho nghệ thuật",
      "body": "Các nghệ sĩ đã sử dụng Rubik để tạo ra những bức tranh ghép và chân dung đầy màu sắc."
    }
  },
  {
    "id": 88,
    "categoryId": 9,
    "en": {
      "title": "Cubes Can Be Used in Classrooms",
      "body": "Teachers use Rubik's Cubes to introduce mathematical concepts and spatial reasoning."
    },
    "vi": {
      "title": "Rubik có thể được sử dụng trong lớp học",
      "body": "Giáo viên sử dụng Rubik để giới thiệu các khái niệm toán học và tư duy không gian."
    }
  },
  {
    "id": 89,
    "categoryId": 9,
    "en": {
      "title": "A Cube Can Be a Family Challenge",
      "body": "Solving a cube can be a fun activity for friends, siblings, and parents."
    },
    "vi": {
      "title": "Rubik có thể trở thành thử thách gia đình",
      "body": "Giải Rubik là một hoạt động thú vị dành cho bạn bè, anh chị em và cha mẹ."
    }
  },
  {
    "id": 90,
    "categoryId": 9,
    "en": {
      "title": "There Are Cube Collectors",
      "body": "Some people collect different cube designs, brands, sizes, and unusual twisty puzzles."
    },
    "vi": {
      "title": "Có những người sưu tập Rubik",
      "body": "Một số người thích sưu tập các thiết kế Rubik, thương hiệu, kích thước và những câu đố xoay độc đáo."
    }
  },
  {
    "id": 91,
    "categoryId": 10,
    "en": {
      "title": "God's Number Is Not a Solving Algorithm",
      "body": "God's Number tells us the maximum number of moves needed to solve any legal 3×3 position optimally. It does not mean every solver uses only 20 moves."
    },
    "vi": {
      "title": "God's Number không phải là một thuật toán giải Rubik",
      "body": "God's Number cho biết số bước tối đa cần thiết để giải tối ưu mọi trạng thái Rubik 3×3 hợp lệ. Điều này không có nghĩa là mọi người chơi đều chỉ sử dụng 20 bước."
    }
  },
  {
    "id": 92,
    "categoryId": 10,
    "en": {
      "title": "The Superflip Helped Mathematicians",
      "body": "The Superflip was one of the first positions proven to require at least 20 moves in the half-turn metric."
    },
    "vi": {
      "title": "Superflip giúp các nhà toán học nghiên cứu Rubik",
      "body": "Superflip là một trong những trạng thái đầu tiên được chứng minh cần ít nhất 20 bước để giải theo cách tính mỗi lần xoay 90° hoặc 180° là một bước."
    }
  },
  {
    "id": 93,
    "categoryId": 10,
    "en": {
      "title": "A Cube Can Be Solved in Different Ways",
      "body": "Two people can solve the same scrambled cube using completely different sequences of moves."
    },
    "vi": {
      "title": "Một khối Rubik có thể được giải bằng nhiều cách khác nhau",
      "body": "Hai người chơi có thể giải cùng một trạng thái Rubik bằng những chuỗi bước xoay hoàn toàn khác nhau."
    }
  },
  {
    "id": 94,
    "categoryId": 10,
    "en": {
      "title": "The Shortest Solution Is Not Always the Easiest",
      "body": "An algorithm with fewer moves may be harder for a beginner to memorize or perform."
    },
    "vi": {
      "title": "Cách giải ngắn nhất không phải lúc nào cũng dễ nhất",
      "body": "Một thuật toán có ít bước hơn đôi khi lại khó ghi nhớ hoặc khó thực hiện hơn đối với người mới bắt đầu."
    }
  },
  {
    "id": 95,
    "categoryId": 10,
    "en": {
      "title": "Computer Solvers Use Search Algorithms",
      "body": "Computer programs can explore possible move sequences to find solutions to scrambled cubes."
    },
    "vi": {
      "title": "Máy tính sử dụng thuật toán tìm kiếm để giải Rubik",
      "body": "Các chương trình máy tính có thể tìm kiếm trong nhiều chuỗi bước xoay khác nhau để tìm ra cách giải một khối Rubik bị xáo trộn."
    }
  },
  {
    "id": 96,
    "categoryId": 10,
    "en": {
      "title": "The Cube Is a Permutation Puzzle",
      "body": "Turning a cube changes the positions and orientations of its pieces. Mathematicians study these changes using permutations."
    },
    "vi": {
      "title": "Rubik là một câu đố về hoán vị",
      "body": "Xoay Rubik làm thay đổi vị trí và hướng của các mảnh. Các nhà toán học nghiên cứu những thay đổi này bằng lý thuyết hoán vị."
    }
  },
  {
    "id": 97,
    "categoryId": 10,
    "en": {
      "title": "The 3×3 Cube Has Legal and Illegal States",
      "body": "Not every imaginable arrangement of colored pieces can be reached by turning a normal cube."
    },
    "vi": {
      "title": "Rubik có trạng thái hợp lệ và không hợp lệ",
      "body": "Không phải mọi cách sắp xếp các mảnh màu đều có thể đạt được bằng cách xoay một khối Rubik bình thường."
    }
  },
  {
    "id": 98,
    "categoryId": 10,
    "en": {
      "title": "A Cube Can Return to Its Starting Position",
      "body": "If you perform a sequence of moves and then perform its inverse in reverse order, you return to the original position."
    },
    "vi": {
      "title": "Rubik có thể quay trở lại trạng thái ban đầu",
      "body": "Nếu bạn thực hiện một chuỗi bước xoay rồi thực hiện chuỗi bước ngược lại theo thứ tự đảo ngược, Rubik sẽ trở về trạng thái ban đầu."
    }
  },
  {
    "id": 99,
    "categoryId": 10,
    "en": {
      "title": "A 180-Degree Turn Counts as One Move in God's Number",
      "body": "In the half-turn metric, a half turn counts as one move, even though the face rotates twice as far as a quarter turn."
    },
    "vi": {
      "title": "Xoay 180 độ chỉ được tính là một bước trong God's Number",
      "body": "Theo cách tính half-turn metric, xoay một mặt 180 độ được tính là một bước, dù mặt đó xoay xa gấp đôi so với một lần xoay 90 độ."
    }
  },
  {
    "id": 100,
    "categoryId": 10,
    "en": {
      "title": "The Cube Is Still Being Studied Today",
      "body": "Decades after its invention, the Rubik's Cube continues to inspire research in mathematics, computer science, education, and puzzle design."
    },
    "vi": {
      "title": "Rubik vẫn được nghiên cứu cho đến ngày nay",
      "body": "Nhiều thập kỷ sau khi ra đời, Rubik vẫn tiếp tục truyền cảm hứng cho các nghiên cứu về toán học, khoa học máy tính, giáo dục và thiết kế câu đố."
    }
  }
];
