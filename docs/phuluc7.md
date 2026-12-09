# PHỤ LỤC 7

## PHIẾU KHAI BÁO SỬ DỤNG CÔNG NGHỆ SỐ, TRÍ TUỆ NHÂN TẠO

> Bản điều chỉnh này dành cho mã nguồn hiện tại của dự án Phòng thí nghiệm Vật lý tương tác. Các nội dung riêng của LUMI LAMPS 4.0 như camera, MoveNet, EfficientDet, Claude API, Azure Speech, ESP32 điều khiển đèn và mô hình 3D đế đèn không thuộc hệ thống trong repository này nên không kê khai ở đây.

## I. THÔNG TIN CHUNG

| Nội dung | Thông tin |
|---|---|
| Tên dự án dự thi | **Phòng thí nghiệm Vật lý tương tác** (tên trong repository; đối chiếu tên đăng ký chính thức trước khi nộp) |
| Lĩnh vực dự thi | Kĩ thuật điện, điện tử và viễn thông |
| Họ và tên học sinh/nhóm trưởng | Học sinh A – lớp (đã ẩn danh) |
| Họ và tên thành viên (nếu có) | Học sinh B – lớp (đã ẩn danh) |
| Họ và tên người hướng dẫn nghiên cứu | Lê Hồng Thân |
| Cơ sở giáo dục | Trường THCS Nguyễn Văn Linh, Cẩm Lệ, Đà Nẵng |
| Đơn vị dự thi | Trường THCS Nguyễn Văn Linh, Cẩm Lệ, Đà Nẵng |

## II. KÊ KHAI SỬ DỤNG CÔNG NGHỆ SỐ, TRÍ TUỆ NHÂN TẠO

### 1. Công cụ sử dụng

#### a) Công cụ hỗ trợ thực hiện dự án

| TT | Tên công cụ công nghệ số, AI | Mục đích sử dụng; công việc/nội dung sử dụng | Mức độ sử dụng công cụ | Ghi chú |
|---:|---|---|---|---|
| 1 | Visual Studio Code, Git, GitHub | Soạn thảo mã nguồn và tài liệu; quản lý phiên bản và lưu trữ mã nguồn. | Sử dụng trực tiếp trong quá trình phát triển. | Đây là công cụ phát triển, không phải mô hình AI. |
| 2 | Node.js, npm, Electron | Chạy ứng dụng; cài thư viện; kiểm tra cú pháp và chạy kiểm thử giao diện. | Sử dụng trực tiếp. | Các lệnh kiểm tra được khai báo trong `package.json`. |
| 3 | Arduino IDE, arduino-cli, Python | Nạp firmware ESP32 đọc FSR402; chạy dịch vụ nhận dạng tiếng nói và tập lệnh tạo giọng đọc. | Sử dụng trực tiếp. | Firmware cảm biến nằm trong `touch-esp32/fsr402_uart/`. |
| 4 | Microsoft Edge TTS (`edge-tts`) | Chuyển lời thoại tiếng Việt thành các tệp MP3 dùng trong bài học. | Dùng khi tạo hoặc cập nhật tài nguyên giọng đọc; không cần Internet khi ứng dụng phát các tệp đã có. | Mặc định dùng giọng `vi-VN-NamMinhNeural`; xem `scripts/generate-voice.js`. |
| 5 | Copilot SDK trong VS Code (trợ lý AI) | Hỗ trợ rà soát mã nguồn hiện tại, cập nhật script và hình sơ đồ, đồng bộ tài liệu hệ thống và soạn bản điều chỉnh Phụ lục 7 trong đợt cập nhật này. | AI hỗ trợ phân tích và biên soạn; nội dung cần được nhóm/người hướng dẫn kiểm tra trước khi sử dụng chính thức. | Không huấn luyện mô hình bằng dữ liệu dự án; không thay thế kiểm thử trên thiết bị thật. |
| 6 | Claude Code hoặc trợ lý AI tạo mã khác | **Nhóm cần xác nhận có thực sự dùng công cụ này để phát triển dự án hiện tại hay không.** Nếu có, bổ sung đúng tên công cụ, phần việc được hỗ trợ và nhật ký yêu cầu/phản hồi thực tế. | Chưa thể xác nhận chỉ từ mã nguồn và tài liệu hiện có. | Không chuyển nguyên nội dung sử dụng Claude Code trong phiếu LUMI LAMPS sang dự án này vì khác hệ thống và khác chức năng. Xóa dòng này nếu nhóm không sử dụng. |

#### b) Mô hình và dịch vụ AI được sử dụng trong sản phẩm hoặc quá trình tạo tài nguyên

| TT | Tên công cụ công nghệ số, AI | Mục đích sử dụng; công việc/nội dung sử dụng | Mức độ sử dụng công cụ | Ghi chú |
|---:|---|---|---|---|
| 1 | Vosk và mô hình tiếng Việt `vosk-model-small-vn-0.4` | Nhận dạng câu trả lời nói của học sinh trong Vật lý · Game 1. Mô hình chỉ nhận các cụm từ phù hợp với câu hỏi đang mở. | Mô hình có sẵn, chạy ngoại tuyến trên Raspberry Pi; không huấn luyện lại. | Âm thanh được xử lý cục bộ; kết quả có độ tin cậy dưới 0,6 không được dùng để chọn đáp án. |
| 2 | Microsoft Edge TTS, giọng `vi-VN-NamMinhNeural` | Tạo trước lời hướng dẫn, câu hỏi, phản hồi và lời đọc trong các bài học thành tệp MP3. | Dùng dịch vụ trực tuyến lúc tạo tệp; khi học, ứng dụng phát tệp MP3 cục bộ. | Không gửi âm thanh học sinh lên Edge TTS trong lúc sử dụng ứng dụng. |

### 2. Minh chứng sử dụng trí tuệ nhân tạo

| TT | Công nghệ/hoạt động | Minh chứng và phạm vi sử dụng | Giới hạn, cách kiểm tra |
|---:|---|---|---|
| 1 | Trợ lý AI Copilot SDK trong VS Code | Yêu cầu trong phiên làm việc này là đối chiếu tài liệu với mã nguồn dự án hiện tại, sửa sơ đồ/giải thuật cho đúng, giải thích hệ thống đơn giản và điều chỉnh Phụ lục 7. Trợ lý đã rà soát tài liệu, firmware và mã bài học; cập nhật sơ đồ, mô tả thang ADC và luồng kết nối lại. | Phạm vi hỗ trợ là tài liệu và script vẽ sơ đồ; không khẳng định đã chạy thử trên Raspberry Pi hay tạo nội dung về hệ thống LUMI LAMPS. | Minh chứng: lịch sử hội thoại và thay đổi trong repository. Nhóm/người hướng dẫn cần đọc, xác nhận và chịu trách nhiệm về hồ sơ cuối. |
| 2 | Nhận dạng tiếng nói bằng Vosk | Mã điều phối nhận dạng ở `src/renderer/lessons/voice-answer.js`; dịch vụ xử lý âm thanh ở `speech/stt_server.py`; mô hình được cài riêng trong `speech/model/`. | Nhận dạng câu trả lời tiếng Việt theo danh sách từ của câu hỏi, không phải trợ lý hội thoại và không tự đánh giá ngoài các đáp án đã định nghĩa. Có thể kiểm tra bằng micro hoặc `STT_TEST_AUDIO`. |
| 3 | Tổng hợp giọng đọc bằng Edge TTS | Tập lệnh `scripts/generate-voice.js` tạo tài nguyên MP3 cho các câu trong `src/renderer/lessons/questions.js` và `src/renderer/voice-lines.js`; ứng dụng phát các tệp trong `src/renderer/assets/voice/`. | Cần Internet khi tạo hoặc làm mới MP3; phát các tệp đã tạo không cần Internet. |
| 4 | Claude Code hoặc trợ lý AI tạo mã nguồn khác (nếu có sử dụng) | Repository không lưu nhật ký prompt/phản hồi hoặc dấu xác thực cho biết công cụ nào đã tạo từng phần mã. | Chỉ khai báo sau khi nhóm kiểm tra lại lịch sử làm việc và đính kèm minh chứng thực tế. Không dùng các yêu cầu trong phiếu LUMI LAMPS làm nhật ký của dự án này. |

**Phạm vi hệ thống hiện tại:** ứng dụng gồm bốn bài học Vật lý, Toán, Hóa; cảm biến lực FSR402 với ESP32; micro và nhận dạng tiếng Việt offline. Mã nguồn hiện tại không có camera, nhận diện tư thế/hành vi, mô hình MoveNet/EfficientDet, Claude API, Azure Speech, chatbot, trang phụ huynh hoặc điều khiển đèn.

**Giải thích ngắn gọn:** Vosk nghe câu trả lời trên thiết bị và đổi lời nói thành chữ để so với đáp án. Edge TTS được dùng trước để tạo giọng đọc thành các tệp âm thanh. Hai chức năng này khác với AI trò chuyện trực tuyến; ứng dụng không gửi câu hỏi học sinh tới Claude hay dịch vụ hội thoại đám mây.

<div align="right">Cẩm Lệ, ngày …… tháng …… năm ……</div>

| Người hướng dẫn nghiên cứu | Học sinh/Trưởng nhóm |
|---|---|
| (Ký, ghi rõ họ tên)<br><br><br>**Lê Hồng Thân** | (Ký, ghi rõ họ tên)<br><br><br>**Học sinh A** |

| Thành viên |
|---|
| (Ký, ghi rõ họ tên)<br><br><br>**Học sinh B** |
