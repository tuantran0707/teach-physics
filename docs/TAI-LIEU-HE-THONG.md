# Tài liệu hệ thống Phòng thí nghiệm Vật lý tương tác

Tài liệu mô tả thiết bị học tương tác gồm phần cứng, phần mềm, giao thức truyền dữ liệu, giải thuật, cách cài đặt, vận hành và bảo trì. Mô tả chức năng được đối chiếu với mã nguồn hiện tại; các kết quả thử trên Raspberry Pi được ghi riêng để không nhầm với kết quả kiểm thử trên máy tính.

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Sơ đồ khối tổng quát](#2-sơ-đồ-khối-tổng-quát)
3. [Phần cứng](#3-phần-cứng)
4. [Truyền thông giữa các khối](#4-truyền-thông-giữa-các-khối)
5. [Ngôn ngữ và phần mềm sử dụng](#5-ngôn-ngữ-và-phần-mềm-sử-dụng)
6. [Phần mềm trên Raspberry Pi](#6-phần-mềm-trên-raspberry-pi)
7. [Các bài học](#7-các-bài-học)
8. [Khởi động và vận hành](#8-khởi-động-và-vận-hành)
9. [Cài đặt và triển khai](#9-cài-đặt-và-triển-khai)
10. [Bảo trì và mở rộng](#10-bảo-trì-và-mở-rộng)
11. [Hiệu năng trên Raspberry Pi 3](#11-hiệu-năng-trên-raspberry-pi-3)
12. [Xử lý sự cố](#12-xử-lý-sự-cố)
13. [Tình trạng hiện tại](#13-tình-trạng-hiện-tại)
14. [Phụ lục](#14-phụ-lục)

---

## 1. Tổng quan

Thiết bị dạy học bằng màn hình cảm ứng cho ba môn Vật lý, Toán, Hóa. Đối tượng chính là **học sinh chậm phát triển trí tuệ**, nên mọi bài theo cùng nguyên tắc:

- Câu chữ ngắn, từ dễ hiểu; mỗi màn hình chỉ một việc cần làm.
- **Luôn có loa đọc**: lời giới thiệu, từng bước hướng dẫn, mỗi thao tác (gieo xúc xắc, chọn hướng, kéo đúng, kéo sai) đều có giọng đọc. Nút 🔊 để nghe lại.
- Thao tác chính là **chạm** và **kéo thả**; sai thì được nhắc và làm lại, không bị phạt.

| Môn | Bài | Tên trên màn hình | Nội dung | Nguồn dữ liệu |
|---|---|---|---|---|
| Vật lý | Game 1 | Khu vườn trên mây | Quãng đường, độ dịch chuyển, vận tốc | Trò chơi trên màn hình; trả lời bằng chạm hoặc micro |
| Vật lý | Game 2 | Lực và gia tốc | Định luật II Newton a = F / m | Cảm biến lực FSR402 qua USB, hoặc thanh trượt “Thử” |
| Toán | | Tập hợp | Xếp đồ vật vào tập hợp hoa, quả, con vật, đồ vật | Kéo thả trên màn hình |
| Hóa | | Cấu tạo nguyên tử | Proton, neutron trong hạt nhân; electron ở lớp vỏ | Kéo thả trên màn hình |

Thành phần chính:

- **Raspberry Pi 3 Model B Rev 1.2** chạy ứng dụng Electron, nối màn hình cảm ứng 7 inch, loa và micro USB.
- **ESP32 (1)** đọc cảm biến lực FSR402, gửi lực cho Pi qua cáp USB.
- **Micro USB** để học sinh nói đáp án ở Game 1. Nhận dạng giọng nói chạy ngay trên Pi, không cần Internet.

Bài đo vận tốc bằng xe robot (Bài 3 cũ) đã được bỏ khỏi ứng dụng. Firmware xe vẫn giữ trong `arduino/esp32_line_robot/` để tham khảo (mục 3.4).

**Cách hệ thống hoạt động, nói đơn giản:**

1. Học sinh chọn một bài trên màn hình cảm ứng; Raspberry Pi chạy bài học và phát lời hướng dẫn qua loa.
2. Ở Game 2, cảm biến lực gửi tín hiệu đến ESP32; ESP32 đổi tín hiệu thành số lực rồi gửi cho Pi qua USB. Nếu không cắm cảm biến, học sinh kéo thanh trượt **Thử**.
3. Ở Game 1, học sinh có thể chạm đáp án hoặc nói vào micro. Vosk trên Pi đổi tiếng nói thành chữ; ứng dụng so với các đáp án của câu hỏi.
4. Các tệp giọng đọc đã tạo sẵn được phát ngay trên Pi. Khi học bình thường, ứng dụng không cần gửi giọng nói hay câu hỏi tới dịch vụ AI trên mạng.

---

## 2. Sơ đồ khối tổng quát

<!-- cach-doc-so-do -->
**Cách đọc các sơ đồ trong tài liệu.** Mỗi sơ đồ có phần *Giải thích cho học sinh* ngay bên dưới.

- **Sơ đồ khối** (Hình 1, 2): mỗi hình chữ nhật là một bộ phận, mũi tên cho biết dữ liệu hoặc điện đi từ đâu tới đâu. Mũi tên hai đầu: dữ liệu đi cả hai chiều.
- **Lưu đồ giải thuật** (Hình 3–9): đọc từ ô **BẮT ĐẦU**, đi theo mũi tên. Hình thoi là câu hỏi Đúng/Sai: đi theo nhánh **Đ** nếu đúng, nhánh **S** nếu sai. Hình bình hành là nhập hoặc xuất dữ liệu (học sinh thao tác, loa đọc). Hình chữ nhật có hai vạch đứng là chương trình con, vẽ riêng bên cạnh. Vòng tròn có chữ (A, B, C) là điểm nối: đi tiếp từ vòng tròn cùng chữ đang có mũi tên đi ra. Ký hiệu đầy đủ ở mục 14.1.

Mọi hình được vẽ bằng script `scripts/draw-diagrams.js` (mục 10.5).
<!-- /cach-doc-so-do -->

![Hình 1. Sơ đồ khối tổng quát của hệ thống](so-do/hinh-1-so-do-khoi-tong-quat.png)

*Hình 1. Sơ đồ khối tổng quát của hệ thống*

<!-- giai-thich:hardware -->
**Giải thích cho học sinh.** Hãy hình dung thiết bị như một nhóm làm thí nghiệm, mỗi khối giữ một việc.

1. **Khối xử lý trung tâm** (Raspberry Pi) là “bộ não”: nhận số liệu, tính toán, quyết định hiện gì lên màn hình và đọc gì ra loa.
2. **Khối hiển thị** là nơi học sinh nhìn và chạm. Mũi tên HDMI đi từ Pi sang màn hình (hình ảnh), mũi tên USB đi ngược lại (thao tác chạm).
3. **Khối âm thanh** chỉ nhận dữ liệu từ Pi nên mũi tên đi một chiều: Pi phát bài hát và giọng đọc ra loa.
4. **Khối thu âm** cũng chỉ một chiều nhưng ngược lại: micro gửi giọng nói của học sinh vào Pi.
5. **Khối đo lực**: tay kéo cảm biến FSR402, vi điều khiển ESP32 (1) đổi tín hiệu điện thành số niutơn (N), rồi gửi cho Pi qua dây USB.

**Liên hệ Vật lý.** Thiết bị có một “dụng cụ đo” là khối đo lực, đo **lực** theo đơn vị niutơn (N). Game 2 dùng số đo này để tính **gia tốc** a = F / m.

**Thử trả lời.** Vì sao mũi tên giữa loa và Pi đi từ Pi ra, còn mũi tên giữa micro và Pi đi vào Pi?

<details><summary>Xem đáp án</summary>Loa chỉ phát âm thanh mà Pi gửi ra. Micro thì thu giọng nói và gửi vào cho Pi xử lý.</details>
<!-- /giai-thich -->

| Khối | Thành phần | Chức năng |
|---|---|---|
| Khối nguồn | Adapter 5 V – 2,5 A | Cấp nguồn cho Raspberry Pi và thiết bị USB |
| Khối xử lý trung tâm | Raspberry Pi 3B, RAM 1 GB | Chạy ứng dụng, xử lý dữ liệu đo, nhận dạng giọng nói |
| Khối hiển thị | Màn hình cảm ứng 7 inch (HDMI + USB) | Hiển thị bài học, nhận thao tác chạm và kéo thả |
| Khối âm thanh | Loa | Phát bài hát và giọng đọc |
| Khối thu âm | Micro USB | Học sinh nói đáp án ở Game 1 |
| Khối đo lực | FSR402, ESP32 (1) | Đo lực kéo 0–60 N, gửi qua UART |

---

## 3. Phần cứng

### 3.1. Raspberry Pi

| Mục | Giá trị trên thiết bị hiện tại |
|---|---|
| Model | Raspberry Pi 3 Model B Rev 1.2 |
| Hệ điều hành | Raspberry Pi OS 13 (trixie), 32-bit `armv7l` |
| Tài khoản | `pap`, tự đăng nhập vào desktop |
| Thư mục ứng dụng | `/home/pap/Desktop/teach-physics` |
| Thẻ nhớ | 16 GB |
| Đồ họa | Chromium không dùng được GPU của Pi 3 (VC4 chỉ hỗ trợ OpenGL ES 2.0), mọi hình ảnh do CPU vẽ |

### 3.2. Khối đo lực

Mã nguồn: [touch-esp32/fsr402_uart/fsr402_uart.ino](../touch-esp32/fsr402_uart/fsr402_uart.ino)

Đấu nối:

- `3V3 → FSR402 → GPIO34`
- Điện trở 10 kΩ từ `GPIO34` xuống `GND`
- Cáp USB từ ESP32 vào Raspberry Pi: vừa cấp nguồn vừa truyền dữ liệu. Trên Pi cổng thường là `/dev/ttyUSB0`.

Thông số xử lý:

| Tham số | Giá trị | Ý nghĩa |
|---|---|---|
| `SEND_INTERVAL_MS` | 200 ms | Chu kỳ gửi (5 lần/giây) |
| `ADC_SAMPLES` | 16 | Số lần đọc ADC để lấy trung bình |
| Thang đo | ADC 20–4090 ↔ 0–60 N | ADC 12 bit có thể đọc 0–4095; firmware kẹp số đo ở 0 N khi ADC ≤ 20 và ở 60 N khi ADC ≥ 4090 |
| `ADC_ZERO`, `ADC_SATURATION` | 20, 4090 | Hai đầu hiệu chuẩn của cảm biến; khoảng giữa được nội suy tuyến tính |
| `FILTER_ALPHA` | 0,30 | Hệ số bộ lọc EMA |
| `UPDATE_DEADBAND_N` | 3 N | Chỉ cập nhật giá trị gửi khi lệch từ 3 N trở lên |
| `OUTPUT_STEP_N` | 0,5 N | Bước làm tròn |

Cách đọc lực: FSR402 đổi lực ấn thành điện áp, ESP32 đọc điện áp bằng ADC 12 bit (0–4095). Firmware coi ADC ≤ 20 là 0 N, ADC ≥ 4090 là 60 N; ở giữa tính **F = (ADC − 20) / (4090 − 20) × 60 N**. Ví dụ ADC = 2055 xấp xỉ 30 N. Đây là thang tuyến tính phục vụ hoạt động học tập; FSR402 cần được hiệu chuẩn nếu cần số đo thực nghiệm chính xác.

### 3.3. Micro và loa

| Mục | Giá trị |
|---|---|
| Micro | Micro USB loại thường (cắm là chạy, không cần driver). Raspberry Pi không có micro sẵn |
| Loa | Loa riêng (jack 3,5 mm hoặc USB) |
| Thu âm | `arecord`, 16 kHz, 16 bit, mono, đọc thẳng card bằng `plughw:CARD=<tên>,DEV=0` |

Cách chọn micro: `stt_server.py` đọc danh sách `arecord -l` và ưu tiên card có tên chứa `USB`, `Mic`, `ReSpeaker` hoặc `Seeed`, rồi tới các card thu âm khác, cuối cùng là `default`. Muốn chỉ định thì đặt biến môi trường `STT_DEVICE`, ví dụ `STT_DEVICE=plughw:CARD=Device,DEV=0`. Không dùng `default` làm lựa chọn đầu vì trên Pi (PipeWire) thiết bị này có thể báo lỗi *capture slave is not defined*.

**Chống tiếng loa lọt vào micro.** Loa và micro đặt gần nhau, nên máy làm việc kiểu bộ đàm, mỗi lúc chỉ nói hoặc nghe:

1. Loa đang đọc thì micro tắt.
2. Đọc xong, chờ thêm 0,6 s rồi mới bật micro để giảm khả năng thu lại tiếng loa.
3. Bỏ 0,3 s đầu của mỗi lần thu (tiếng “bụp” khi mở micro).
4. Giao diện bỏ mọi kết quả nhận được trong lúc loa đang phát, và bỏ kết quả có độ tin cậy dưới 0,6.

Đặt micro cách loa càng xa càng tốt, hướng micro về phía học sinh.

### 3.4. Xe đo vận tốc (đã bỏ khỏi ứng dụng)

Xe robot ESP32 (2) đo vận tốc qua các vạch đen cách nhau 10 cm, trước đây dùng cho Bài 3. Từ ngày 03/12/2026 ứng dụng không còn bài này và không còn mã kết nối xe (HTTP, UDP). Firmware, sơ đồ chân, cách hiệu chuẩn và đọc log của xe vẫn giữ trong [arduino/esp32_line_robot/README.md](../arduino/esp32_line_robot/README.md). Cấu hình `robot_config.h` chứa mật khẩu Wi-Fi, không đưa lên Git.

---

## 4. Truyền thông giữa các khối

| Kết nối | Giao thức | Dữ liệu | Chu kỳ |
|---|---|---|---|
| ESP32 (1) → Pi | UART qua USB, 115200 baud, mỗi dòng một giá trị | `value:32.50N` | 200 ms |
| Micro → `stt_server.py` | ALSA (`arecord`), PCM 16 kHz mono | Âm thanh thô | Liên tục khi đang nghe |
| `stt_server.py` ↔ `main.js` | stdin/stdout của tiến trình con, JSON mỗi dòng một thông điệp | Lệnh nghe, kết quả nhận dạng | Theo câu hỏi |
| `main.js` ↔ giao diện | IPC của Electron | Lực, trạng thái cổng, sự kiện giọng nói | Theo sự kiện |

### 4.1. Cổng nối tiếp

Ứng dụng chấp nhận ba dạng dòng dữ liệu:

```text
value:32.50N                     ← định dạng của ESP32 (1)
{"type":"force","value":32.5}    ← JSON đầy đủ
32.5                             ← chỉ một số, được hiểu là lực (N)
```

Dòng không đúng định dạng được báo trên giao diện, không làm dừng ứng dụng. Nếu cổng chưa có thiết bị, ứng dụng thử mở lại sau mỗi 3 s.

### 4.2. Nhận dạng giọng nói

`main.js` chạy [speech/stt_server.py](../speech/stt_server.py) bằng Python trong `speech/.venv` (nếu có, không thì `python3`) và nói chuyện bằng JSON, mỗi dòng một thông điệp:

```text
Vào (stdin):   {"cmd":"listen","session":3,"grammar":["đáp án a","bê","hướng đông",...]}
               {"cmd":"stop"}   {"cmd":"quit"}
Ra (stdout):   {"type":"ready","model":"vosk-model-small-vn-0.4"}
               {"type":"listening","session":3,"device":"plughw:CARD=Device,DEV=0"}
               {"type":"partial","session":3,"text":"đáp án"}
               {"type":"final","session":3,"text":"đáp án bê","conf":0.93}
               {"type":"stopped","session":3}
               {"type":"error","code":"mic","message":"..."}
```

- `grammar` là danh sách cụm từ được phép nghe cho câu hỏi đang mở (tối đa 200 cụm). Vosk chỉ chọn trong danh sách này hoặc trả `[unk]`, nên nhận đúng hơn nhiều so với nghe tự do.
- `session` tăng mỗi lần bật micro; giao diện bỏ các kết quả trễ của lần nghe trước.
- Biến môi trường: `STT_MODEL` (thư mục mô hình, mặc định `speech/model`), `STT_DEVICE` (micro ALSA), `STT_TEST_AUDIO` (file PCM 16 kHz thay micro, dùng để kiểm thử).

---

## 5. Ngôn ngữ và phần mềm sử dụng

### 5.1. Ngôn ngữ lập trình

| Ngôn ngữ | Dùng ở đâu | Quy mô |
|---|---|---|
| JavaScript (ES2020 trở lên) | Ứng dụng Electron: `src/main.js`, `src/preload.js`, các bài học trong `src/renderer/`; các script trong `scripts/` | khoảng 3 100 dòng |
| CSS3 | `src/renderer/styles.css`: bố cục Grid/Flexbox, biến CSS, hiệu ứng, khối chế độ nhẹ | khoảng 470 dòng |
| HTML5 | `src/renderer/index.html` là khung trang; giao diện từng bài được tạo bằng chuỗi HTML trong JavaScript | khoảng 25 dòng |
| Python 3 | `speech/stt_server.py` (nhận dạng giọng nói), `speech/fix_execstack.py`; công cụ `edge-tts` tạo giọng đọc trên laptop | khoảng 310 dòng |
| C++ (Arduino) | Firmware ESP32: `fsr402_uart.ino` (cảm biến lực); `esp32_line_robot.ino` (xe, không còn dùng) | khoảng 620 dòng |
| Bash | `speech/setup-pi.sh`; lệnh quản trị trên Raspberry Pi | khoảng 40 dòng |

Định dạng dữ liệu: JSON (thông điệp nhận dạng giọng nói, `package.json`), dòng văn bản qua UART (`value:32.50N`), Markdown (tài liệu), MP3 và WAV (âm thanh), SVG và PNG (hình ảnh).

Ứng dụng viết bằng JavaScript thuần, không dùng framework giao diện (React, Vue) và không dùng công cụ đóng gói (bundler). Sửa file xong, mở lại ứng dụng là thay đổi có hiệu lực, không cần bước build.

### 5.2. Nền tảng và thư viện của ứng dụng

| Thành phần | Phiên bản | Vai trò |
|---|---|---|
| Electron | 39.8.10 | Đóng gói Chromium và Node.js thành ứng dụng desktop. Bản 39 có sẵn binary cho Raspberry Pi OS 32-bit (`armv7l`) |
| Node.js | Laptop: 22 trở lên (đang dùng 24.11). Pi: 20 (gói của Raspberry Pi OS) | Chạy `npm` và script khởi động. Mã ứng dụng chạy trên Node.js tích hợp sẵn trong Electron |
| npm | Đi kèm Node.js | Cài gói, chạy các lệnh `npm start`, `npm run check`, `npm run smoke`, `npm run voice` |
| serialport | 13.0.0 | Liệt kê cổng nối tiếp trong hộp thoại chọn cổng; mở cổng trên Windows. Trên Linux, ứng dụng cấu hình cổng bằng lệnh `stty` và đọc trực tiếp file thiết bị `/dev/ttyUSB0` |
| Vosk (Python) | 0.3.45 | Nhận dạng giọng nói offline. Cài trong `speech/.venv` trên Pi |
| Mô hình `vosk-model-small-vn-0.4` | 0.4 | Mô hình tiếng Việt nhỏ (32 MB nén, 51 MB giải nén), đặt ở `speech/model`; Pi 3 dùng khoảng 96 MB RAM |

API dùng trong giao diện (có sẵn trong Chromium):

| API | Dùng để |
|---|---|
| Pointer Events | Kéo thả bằng ngón tay (`drag.js`): Tập hợp, Nguyên tử, vật nặng ở Game 2 |
| SVG | Xe tải ở Game 2; vẽ lại hành trình và mũi tên độ dịch chuyển ở Game 1 |
| HTMLAudioElement | Phát bài hát và các file giọng đọc MP3 (`voice.js`) |
| Web Audio API | Tiếng gieo xúc xắc |
| Web Speech API | Giọng đọc dự phòng khi thiếu file MP3 |

API dùng trong tiến trình chính (Node.js): `child_process` (gọi `stty`, chạy `stt_server.py`), `fs` (đọc cổng nối tiếp), IPC của Electron (`ipcMain`, `contextBridge`).

### 5.3. Firmware ESP32

| Thành phần | Phiên bản | Vai trò |
|---|---|---|
| Arduino IDE | 2.3.8 | Soạn, biên dịch và nạp firmware |
| arduino-cli | 1.4.1 | Biên dịch bằng dòng lệnh, đi kèm Arduino IDE |
| Board package *esp32 by Espressif Systems* | 3.3.10 | Lõi Arduino cho ESP32 |

### 5.4. Hệ điều hành và dịch vụ trên Raspberry Pi

| Thành phần | Vai trò |
|---|---|
| Raspberry Pi OS 13 (trixie) 32-bit, nhân Linux 6.18 | Hệ điều hành |
| LightDM | Tự đăng nhập user `pap` khi bật máy |
| labwc | Trình quản lý cửa sổ Wayland; chạy các chương trình autostart |
| PipeWire | Âm thanh (loa 3,5 mm và HDMI) |
| NetworkManager | Kết nối Wi-Fi |
| OpenSSH server | Đăng nhập SSH; SFTP cho WinSCP |
| swayidle | Tắt màn hình sau 10 phút không chạm |
| Raspberry Pi Connect (`rpi-connect`) | Truy cập từ xa qua trình duyệt; hiện đang tắt (mục 9.5) |

### 5.5. Công cụ trên laptop

| Công cụ | Phiên bản đang dùng | Dùng để |
|---|---|---|
| Visual Studio Code | – | Soạn mã nguồn và tài liệu |
| Git | 2.51 | Quản lý phiên bản |
| GitHub | – | Lưu trữ mã nguồn: https://github.com/tuantran0707/teach-physics (công khai) |
| WinSCP | – | Chuyển file giữa laptop và Pi qua SFTP (mục 9.4) |
| PuTTY (`putty`, `plink`, `pscp`) | – | SSH, chạy lệnh và chép file bằng dòng lệnh |
| Python + `edge-tts` | 3.14, 7.3.1 | Tạo giọng đọc MP3 (`npm run voice`), mặc định dùng giọng nam `vi-VN-NamMinhNeural` |
| Raspberry Pi Imager | – | Ghi Raspberry Pi OS lên thẻ nhớ |

### 5.6. Tài nguyên bên ngoài

| Tài nguyên | Nguồn | Ghi chú |
|---|---|---|
| Hình Sóc Nâu, Robot (`assets/garden/squirrel.svg`, `robot.svg`) | OpenMoji | Giấy phép CC BY-SA 4.0, xem [TAI-SAN-HINH-ANH.md](TAI-SAN-HINH-ANH.md) |
| Hình hoa, quả, con vật, đồ vật ở bài Tập hợp | Emoji của hệ điều hành | Không kèm file ảnh; mỗi máy hiển thị theo bộ emoji của mình |
| Giọng đọc (`assets/voice/*.mp3`) | Dịch vụ đọc văn bản của Microsoft, gọi qua `edge-tts` | Cần Internet lúc tạo; ứng dụng phát file đã tạo, không cần mạng |
| Mô hình nhận dạng `vosk-model-small-vn-0.4` | alphacephei.com/vosk/models | Giấy phép Apache 2.0; không đưa lên Git, mỗi máy tự tải (mục 9.2.1) |
| Bài hát | – | Nguồn chưa được ghi trong [TAI-SAN-HINH-ANH.md](TAI-SAN-HINH-ANH.md); cần bổ sung vì repo đang công khai |

---

## 6. Phần mềm trên Raspberry Pi

### 6.1. Cấu trúc mã nguồn

```text
teach-physics/
├── src/
│   ├── main.js                  Tiến trình chính: cửa sổ, cổng nối tiếp, chạy bộ nhận giọng nói
│   ├── preload.js               Cầu nối IPC, bật chế độ nhẹ trên Pi
│   └── renderer/
│       ├── index.html
│       ├── app.js               Trang chủ ba môn, hướng dẫn có giọng đọc, bài hát, hộp thoại cảm biến
│       ├── voice-lines.js       Mọi câu loa đọc (mã câu → chữ, cách đọc)
│       ├── voice.js             Phát lần lượt các file MP3, ngắt khi có câu mới
│       ├── drag.js              Kéo thả bằng ngón tay (dùng chung)
│       ├── styles.css           Giao diện, gồm khối CSS chế độ nhẹ (physics-lite)
│       ├── lessons/
│       │   ├── questions.js     Bộ 10 câu hỏi Game 1
│       │   ├── voice-answer.js  Trả lời câu hỏi bằng micro
│       │   ├── displacement.js  Vật lý · Game 1: Khu vườn trên mây
│       │   ├── newton.js        Vật lý · Game 2: Lực và gia tốc
│       │   ├── sets.js          Toán · Tập hợp
│       │   └── atom.js          Hóa · Cấu tạo nguyên tử
│       └── assets/
│           ├── garden/          Hình nhân vật, bài hát song.wav
│           └── voice/           File MP3 giọng đọc (câu hỏi và mọi câu trong voice-lines.js)
├── speech/
│   ├── stt_server.py            Nhận dạng giọng nói (Vosk), chạy như tiến trình con
│   ├── setup-pi.sh              Cài Vosk và mô hình trên Pi
│   ├── fix_execstack.py         Sửa libvosk.so để nạp được trên Raspberry Pi OS Trixie
│   ├── model/                   Mô hình tiếng Việt (tự tải, không có trên Git)
│   └── .venv/                   Môi trường Python (tự tạo, không có trên Git)
├── scripts/
│   ├── start-electron.js        Khởi chạy Electron (npm start)
│   ├── smoke-electron.js        Kiểm thử nhanh cả 4 bài (npm run smoke)
│   ├── generate-voice.js        Tạo giọng đọc (npm run voice)
│   └── draw-diagrams.js         Vẽ các hình trong docs/so-do/ (npm run diagrams)
├── touch-esp32/fsr402_uart/     Firmware cảm biến lực
├── arduino/esp32_line_robot/    Firmware xe đo vận tốc (không còn dùng)
├── deploy/                      File autostart mẫu
└── docs/                        Tài liệu và hình vẽ (so-do/)
```

### 6.2. Kiến trúc

![Hình 2. Sơ đồ khối phần mềm trên Raspberry Pi](so-do/hinh-2-so-do-khoi-phan-mem.png)

*Hình 2. Sơ đồ khối phần mềm trên Raspberry Pi*

<!-- giai-thich:software -->
**Giải thích cho học sinh.** Phần mềm trên Pi chia ba lớp, giống một quán ăn có bếp, người phục vụ và bàn ăn.

1. **Tiến trình chính** là “nhà bếp”: làm việc trực tiếp với thiết bị thật, gồm mở cửa sổ, đọc cảm biến lực qua cổng USB, chạy chương trình nghe giọng nói.
2. **Lớp trung gian** là “người phục vụ”: chuyển dữ liệu giữa bếp và bàn ăn qua một cầu nối duy nhất. Giao diện không được tự vào bếp, nhờ vậy an toàn hơn.
3. **Giao diện** là “bàn ăn”: trang chủ và bốn bài học mà học sinh nhìn thấy. Các bài dùng chung bộ phát giọng đọc và bộ kéo thả.
4. Đọc theo mũi tên: số đo lực và lời nói đi từ trên xuống (bếp → người phục vụ → bàn ăn). Lệnh “bắt đầu nghe” đi ngược lên, nên một số mũi tên có hai đầu.

**Thử trả lời.** Khi học sinh nói “Đáp án Bê”, lời nói đi qua những phần nào để tới cửa sổ câu hỏi?

<details><summary>Xem đáp án</summary>Micro → stt_server.py (đổi tiếng nói thành chữ) → tiến trình chính → lớp trung gian (cầu nối IPC) → giao diện (Game 1).</details>
<!-- /giai-thich -->

- **Tiến trình chính** (`main.js`, Node.js) giữ quyền truy cập phần cứng: mở cổng nối tiếp, chạy `stt_server.py`, tạo cửa sổ toàn màn hình trên Pi. Cửa sổ đặt `autoplayPolicy: 'no-user-gesture-required'` để loa đọc được ngay khi vào bài, chưa cần chạm.
- **Lớp trung gian** (`preload.js`) cung cấp đối tượng `window.physicsBridge`. Giao diện không chạy Node.js (`contextIsolation: true`, `nodeIntegration: false`).
- **Giao diện** gồm trang chủ và các bài học. Mỗi bài là một mô-đun có hàm `mount()` trả về `{ cleanup, start }`: `cleanup` dọn timer và sự kiện khi rời bài, `start` chạy khi học sinh đóng màn hướng dẫn (thường là đọc câu đầu tiên).

Các kênh IPC:

| Kênh | Hướng | Nội dung |
|---|---|---|
| `serial:list`, `serial:connect`, `serial:disconnect` | Giao diện → chính | Liệt kê, mở, đóng cổng nối tiếp |
| `sensor:data` | Chính → giao diện | `{ type: 'force', value }` |
| `sensor:connection`, `sensor:error`, `sensor:warning` | Chính → giao diện | Trạng thái và lỗi cổng nối tiếp |
| `stt:start`, `stt:listen`, `stt:stop` | Giao diện → chính | Nạp mô hình, bắt đầu nghe với danh sách cụm từ, dừng nghe |
| `stt:event` | Chính → giao diện | Thông điệp từ `stt_server.py` (mục 4.2), thêm `exit` khi tiến trình dừng |

**Giọng đọc.** Mỗi câu loa đọc có một mã trong `voice-lines.js`, ví dụ `'g1-hd-1': 'Bấm nút xúc xắc để biết số bước.'`. Câu có thể kèm cách đọc riêng (`say`) khi chữ hiển thị đọc dễ sai: “Proton” đọc là “Prô tôn”, “N” đọc là “niu tơn”. `npm run voice` tạo `assets/voice/<mã>.mp3` cho mọi câu. Số được ghép từ các file `so-0` … `so-60`, ví dụ “Được 4 bước” = `g1-duoc` + `so-4` + `buoc`. `voice.js` phát lần lượt từng file; câu mới ngắt câu đang đọc. Thiếu file MP3 thì dùng giọng đọc của hệ điều hành.

### 6.3. Chế độ nhẹ

Trên Linux ARM, `main.js` truyền cờ `--physics-lite`, `preload.js` gắn class `physics-lite` vào thẻ `<html>`. Khối CSS tương ứng tắt blur nền, bóng đổ và các animation trang trí lặp vô hạn (nút nhấp nháy, vòng electron quay), nhưng giữ các chuyển động có ý nghĩa (xe tải chạy, Sóc đi). Ép bật/tắt bằng biến môi trường `PHYSICS_LITE=1` hoặc `PHYSICS_LITE=0`.

---

## 7. Các bài học

Mọi bài bắt đầu bằng **màn hướng dẫn**: loa đọc lời giới thiệu rồi từng bước, bước đang đọc được tô sáng. Nút 🔊 đọc lại, nút **Bắt đầu ▶** vào bài. Nút **Hướng dẫn** trên thanh tiêu đề mở lại màn này bất cứ lúc nào.

### 7.1. Vật lý · Game 1: Khu vườn trên mây

Trước khi vào trò chơi, màn hình phát bài hát **Khỉ Vàng và Voi Lam** kèm lời chạy theo nhạc, giới thiệu khái niệm quãng đường, tốc độ, độ dịch chuyển, vận tốc.

Luật chơi (đã rút gọn cho học sinh chậm phát triển trí tuệ):

- Bản đồ **7 × 5 ô**, mỗi ô 1 m. Hang Sóc ở góc dưới bên trái, Hội chợ ở góc trên bên phải.
- **2 loại quả** (táo, cam), mỗi loại 2 cây; 3 chướng ngại (vũng bùn, bụi gai, hố sâu), không đặt sát Hang. Bản đồ sinh ngẫu nhiên và luôn được kiểm tra: đi tới được mọi cây và Hội chợ, có cây quả trong vòng 4 bước. Nút **Đổi bản đồ** dùng được trước nước đi đầu tiên.
- Đối thủ: **Robot** (máy tự tìm đường ngắn nhất) hoặc **Sóc Vàng** (học sinh thứ hai).
- Mỗi lượt: bấm **🎲 Xúc xắc** (1–6 bước) → bấm mũi tên Bắc/Nam/Đông/Tây để vạch đường → bấm **Đi ▶**. Nút đang cần bấm nhấp nháy. Khi đường vạch chạm Hội chợ thì dừng tại đó, không cần đi hết số bước.
- Gặp cây có loại quả chưa hái: trả lời câu hỏi, đúng thì hái được quả. Gặp chướng ngại: mất lượt.
- Hái đủ **2 loại quả** rồi tới Hội chợ thì thắng. Cổng Hội chợ chặn người chơi chưa đủ quả.

Loa đọc ở mọi bước: “Được 4 bước. Em chọn đường đi nhé.”, tên hướng khi bấm mũi tên, số bước khi Sóc đi (“một, hai, ba…”), tên chướng ngại khi gặp, “Hái được quả táo!”, lượt của ai, v.v.

Câu hỏi và giọng đọc:

- 10 câu trong [src/renderer/lessons/questions.js](../src/renderer/lessons/questions.js), bốc theo bộ đã xáo: hỏi hết 10 câu mới lặp lại.
- Máy tự đọc câu hỏi và các đáp án, nút 🔊 Nghe để đọc lại. Sau khi chọn, máy đọc “Chính xác!” hoặc “Chưa đúng.” kèm lời giải thích.

Trả lời bằng giọng nói (micro USB):

- Máy đọc xong câu hỏi thì micro tự bật (nút 🎤 xanh nhấp nháy). Học sinh nói **“Đáp án A”**, **“Đáp án Bê”**, **“Đáp án Xê”**, hoặc đọc luôn nội dung đáp án như “hướng Đông”, “năm mét”. Máy tô sáng đáp án nghe được rồi chọn, giống như học sinh chạm vào nút. Chạm vào đáp án vẫn dùng được bình thường.
- Nhận dạng chạy offline bằng **Vosk** (mục 4.2). Mỗi câu hỏi chỉ cho Vosk chọn trong vài chục cụm từ của câu đó. Chỉ nói “a” thì quá ngắn, máy hay bỏ qua, nên màn hình nhắc học sinh nói “Đáp án A”. Mô hình không có từ “cê”, “ét”, nên chữ C được nghe là “xê”, chữ s là “ét xì” hoặc “sờ”.
- Chống tiếng loa lọt vào micro: mục 3.3. Kết quả có độ tin cậy dưới 0,6 bị coi là “chưa rõ” và học sinh được nhắc nói lại.
- Không có micro hoặc chưa cài Vosk: nút 🎤 báo “Micro chưa sẵn sàng”, học sinh chạm để trả lời như thường.

Kết thúc ván: trò chơi vẽ lại hành trình (đường xanh là quãng đường s, mũi tên tím là độ dịch chuyển d), rồi hiện **bảng kết quả** ba dòng và loa đọc lại:

| Dòng | Ví dụ | Cách tính |
|---|---|---|
| Quãng đường s | 12 m | Số ô đã đi × 1 m |
| Độ dịch chuyển d | 7,2 m | Đoạn thẳng từ Hang tới Hội chợ |
| Vận tốc v = d : t | 0,04 m/s | d chia cho thời gian chơi t (giây) |

Nút **🔊 Nghe** đọc lại bảng, **🗺️ Xem đường đi** chạy lại hoạt hình, **Chơi lại** bắt đầu ván mới.

![Hình 3. Lưu đồ một lượt chơi trong Game 1](so-do/hinh-3-luu-do-game-1.png)

*Hình 3. Lưu đồ một lượt chơi trong Game 1*

<!-- giai-thich:game -->
**Giải thích cho học sinh.** Lưu đồ mô tả một lượt chơi của Game 1: Khu vườn trên mây.

1. Gieo xúc xắc được n bước. Nếu là lượt của Robot, máy tự tìm đường ngắn nhất; nếu là học sinh, học sinh chọn hướng Bắc/Nam/Đông/Tây cho đủ n bước (hoặc dừng sớm khi chạm Hội chợ).
2. Trước mỗi bước, kiểm tra ô tiếp theo: nếu là Hội chợ mà chưa đủ 2 loại quả thì bị chặn, chuyển lượt.
3. Đi 1 ô thì **quãng đường s tăng thêm 1 m**.
4. Gặp cây có quả chưa hái: trả lời câu hỏi; trả lời đúng thì được bỏ quả vào giỏ.
5. Tới Hội chợ với đủ 2 loại quả thì **thắng**, xem bảng kết quả. Gặp chướng ngại (bùn, gai, hố) thì mất lượt. Còn bước thì đi tiếp, hết bước thì chuyển lượt.

**Liên hệ Vật lý.** Cuối ván, bảng so sánh **quãng đường s** (tổng số mét đã đi, theo đường vòng) với **độ dịch chuyển d** (đoạn thẳng từ Hang Sóc tới Hội chợ). Luôn có s ≥ d. **Vận tốc** v = d : t.

**Thử trả lời.** Sóc đi 3 ô về Đông rồi 4 ô về Bắc. Quãng đường và độ dịch chuyển bằng bao nhiêu?

<details><summary>Xem đáp án</summary>s = 3 + 4 = 7 m; d = √(3² + 4²) = 5 m.</details>
<!-- /giai-thich -->

![Hình 4. Lưu đồ trả lời câu hỏi bằng giọng nói](so-do/hinh-4-luu-do-tra-loi-bang-giong-noi.png)

*Hình 4. Lưu đồ trả lời câu hỏi bằng giọng nói*

<!-- giai-thich:voice -->
**Giải thích cho học sinh.** Lưu đồ cho biết máy nghe em trả lời như thế nào, và vì sao máy không nhầm tiếng loa với tiếng em.

1. Máy hiện câu hỏi. Trong lúc **loa đọc thì micro tắt**, giống nói chuyện qua bộ đàm: mỗi lúc chỉ một bên nói.
2. Loa đọc xong, máy chờ thêm **0,6 giây** cho tiếng loa tắt hẳn, rồi mới bật micro. 0,3 giây đầu của micro cũng bỏ đi.
3. Máy chỉ nghe các câu có trong câu hỏi đó: “Đáp án A / Bê / Xê” hoặc nội dung đáp án.
4. Nghe được mà **loa đang phát**, hoặc máy **chưa chắc chắn** (độ tin cậy dưới 0,6), hoặc câu nói **không khớp** đáp án nào: máy báo “chưa rõ” và nghe lại.
5. Khớp đúng một đáp án: máy chọn đáp án đó, y như em chạm vào. Loa đọc “Chính xác” hoặc “Chưa đúng”.

**Thử trả lời.** Vì sao máy tắt micro khi loa đang đọc câu hỏi?

<details><summary>Xem đáp án</summary>Loa nằm gần micro. Nếu micro vẫn bật, máy có thể nghe chính tiếng loa đọc “đáp án A” rồi tự chọn đáp án A.</details>
<!-- /giai-thich -->

### 7.2. Vật lý · Game 2: Lực và gia tốc

Định luật II Newton: **a = F / m**. Màn hình chia hai làn đường, mỗi làn một xe tải mini 2 kg. Học sinh kéo cảm biến lực thật (0–60 N); không có cảm biến thì dùng thanh trượt **Thử** ở góc dưới.

**Phần 1 · Cùng khối lượng, khác lực.**

1. Loa: “Xe ở trên. Em kéo nhẹ cảm biến, không quá 30 N, rồi thả tay.” Kéo trên 30 N thì loa nhắc “Mạnh quá rồi. Em kéo nhẹ thôi nhé.” và đo lại.
2. Loa: “Xe ở dưới. Em kéo mạnh cảm biến, trên 30 N, rồi thả tay.” Kéo không quá 30 N thì loa nhắc “Chưa đủ mạnh…”.
3. Bấm **Chạy ▶**: xe dưới chạy nhanh, xe trên chạy chậm (nhãn 🐇 NHANH, 🐢 CHẬM). Kết luận hiện và đọc: **“Cùng khối lượng. Lực lớn thì gia tốc lớn. Lực bé thì gia tốc bé.”**

**Phần 2 · Cùng lực, khác khối lượng.**

1. Loa: “Em kéo vật nặng, đặt lên xe ở dưới.” Học sinh kéo khối gạch 🧱 2 kg lên xe dưới (chạm vào gạch cũng được). Xe dưới thành 4 kg.
2. Kéo cảm biến **một lần**: cùng lực đó dùng cho cả hai xe.
3. Bấm **Chạy ▶**: xe nhẹ chạy nhanh, xe có vật nặng chạy chậm. Kết luận: **“Cùng lực kéo. Xe nhẹ thì gia tốc lớn. Xe nặng thì gia tốc bé.”**

Mỗi làn hiện F, m và a = F : m. Ví dụ đo thử: phần 1 kéo 18 N và 44 N → a = 9,0 và 22,0 m/s²; phần 2 kéo 30 N → a = 15,0 m/s² (2 kg) và 7,5 m/s² (4 kg).

Cách lấy số đo từ cảm biến: lực đạt 3 N thì bắt đầu tính một lần kéo; máy ghi **lực lớn nhất** trong lần kéo. Khi lực xuống dưới 2 N (thả tay) hoặc kéo giữ quá 3,5 s thì chốt số đo. Lần kéo có lực lớn nhất dưới 5 N bị bỏ qua (chạm nhẹ, nhiễu).

Hoạt cảnh: hai xe chạy nhanh dần đều với quãng đường x = ½·a·t². Hai làn dùng chung một tỉ lệ, chọn sao cho xe nhanh hơn tới đích sau 2,4 s; xe chậm tới đích muộn hơn theo đúng tỉ lệ √(a₁/a₂), tối đa 9 s.

![Hình 5. Lưu đồ đo lực trên ESP32 (1)](so-do/hinh-5-luu-do-do-luc-esp32.png)

*Hình 5. Lưu đồ đo lực trên ESP32 (1)*

<!-- giai-thich:force -->
**Giải thích cho học sinh.** Đây là việc ESP32 (1) làm mỗi 0,2 giây: đọc cảm biến lực và gửi số niutơn cho Pi.

1. Cảm biến FSR402 đổi lực ấn thành điện áp. ESP32 đọc điện áp bằng bộ chuyển đổi **ADC 12 bit**, cho ra một số nguyên từ **0 đến 4095**. Tay càng ấn mạnh, số ADC càng lớn.
2. Đọc **16 lần rồi lấy trung bình**, giống đo nhiều lần rồi lấy trung bình trong giờ thực hành.
3. Firmware hiệu chuẩn hai đầu: ADC **20** tương ứng **0 N**, ADC **4090** tương ứng **60 N**. Ở giữa, **F = (ADC − 20) / (4090 − 20) × 60**; ADC ≤ 20 được kẹp về 0 N, ADC ≥ 4090 được kẹp về 60 N. Ví dụ ADC = 2055 thì F ≈ 30 N. Đây là thang tuyến tính để minh họa, không thay thế hiệu chuẩn lực chuẩn.
4. **Làm mượt:** F₁ = F₁ + 0,3 × (F − F₁). Số đo mới chỉ “kéo” F₁ đi 30% về phía nó, nên số trên màn hình chuyển đều khi tay hơi run. Khi thả cảm biến, số đo giảm dần; nếu số đã lọc xuống dưới 3 N thì firmware đưa nhanh về 0.
5. Số gửi đi (F₂) đổi khi lực thay đổi **từ 3 N trở lên**, làm tròn tới 0,5 N. Gửi cho Pi qua dây USB dạng `value:30.00N`, rồi quay lại chờ chu kỳ tiếp theo (vòng tròn A).

**Liên hệ Vật lý.** Đơn vị lực là **niutơn (N)**. Sau khi hiệu chuẩn, số lực tăng tuyến tính theo ADC trong khoảng 20–4090. Đây là thang quy đổi dùng cho hoạt động học tập.

**Thử trả lời.** Cảm biến đọc được ADC = 2055. Lực bằng bao nhiêu niutơn?

<details><summary>Xem đáp án</summary>F = (2055 − 20) / (4090 − 20) × 60 = 30 N.</details>
<!-- /giai-thich -->

![Hình 6. Lưu đồ Game 2: Lực và gia tốc](so-do/hinh-6-luu-do-game-2.png)

*Hình 6. Lưu đồ Game 2: Lực và gia tốc (bên phải là chương trình con “Đo một lần kéo”)*

<!-- giai-thich:newtonLesson -->
**Giải thích cho học sinh.** Game 2 lấy lực kéo của em để tính gia tốc của xe tải.

1. **Đo một lần kéo** (chương trình con bên phải): khi lực đạt 3 N là em bắt đầu kéo; máy nhớ **lực lớn nhất Fmax**. Khi em thả tay (lực dưới 2 N) hoặc kéo giữ quá 3,5 giây, máy dùng số Fmax đó. Lần kéo nhỏ hơn 5 N bị bỏ qua.
2. Phần 1, xe trên cần lực **nhẹ** (không quá 30 N), xe dưới cần lực **mạnh** (trên 30 N). Kéo chưa đúng thì loa nhắc và em kéo lại.
3. Bấm **Chạy**: mỗi xe có gia tốc a = F : m. Xe có gia tốc lớn hơn chạy nhanh hơn. Loa đọc kết luận.
4. Phần 2: đặt vật nặng lên xe dưới (xe thành 4 kg), kéo **một lần**, cùng lực đó dùng cho cả hai xe, rồi bấm Chạy lần nữa.

**Liên hệ Vật lý.** Định luật II Newton: a = F / m. Cùng m, F gấp đôi thì a gấp đôi. Cùng F, m gấp đôi thì a còn một nửa.

**Thử trả lời.** Kéo xe 2 kg bằng lực 20 N. Đặt thêm vật 2 kg lên xe rồi kéo cùng lực đó. Gia tốc đổi thế nào?

<details><summary>Xem đáp án</summary>Lúc đầu a = 20 : 2 = 10 m/s². Thêm vật nặng, m = 4 kg, a = 20 : 4 = 5 m/s², chỉ còn một nửa.</details>
<!-- /giai-thich -->

### 7.3. Toán · Tập hợp

Bên trái là một vòng tròn lớn chứa 12 hình xếp lộn xộn. Bên phải là 4 vòng tròn tập hợp:

| Tập hợp | Phần tử |
|---|---|
| Hoa | 🌹 hoa hồng, 🌻 hoa hướng dương, 🌼 hoa cúc |
| Quả | 🍎 quả táo, 🍌 quả chuối, 🍉 quả dưa hấu |
| Con vật | 🐶 con chó, 🐱 con mèo, 🐟 con cá |
| Đồ vật | 🪑 cái ghế, ⏰ đồng hồ, ✏️ bút chì |

- **Chạm** vào hình: loa đọc tên (“Hoa hồng.”). Chạm vào tên tập hợp: loa đọc “Tập hợp hoa.”
- **Kéo đúng**: hình nằm lại trong vòng, loa đọc “Đúng rồi! Hoa hồng thuộc tập hợp hoa.”
- **Kéo sai**: hình bay về chỗ cũ, loa đọc “Chưa đúng. Hoa hồng thuộc tập hợp hoa. Em thử lại nhé.”
- Xếp xong cả 12 hình: loa khen, màn hình viết các tập hợp theo cách viết của sách Toán: Hoa = { 🌹 ; 🌻 ; 🌼 }. Nút **🔀 Xếp lại** trộn hình để chơi lại.

![Hình 7. Lưu đồ bài Tập hợp](so-do/hinh-7-luu-do-tap-hop.png)

*Hình 7. Lưu đồ bài Tập hợp*

<!-- giai-thich:sets -->
**Giải thích cho học sinh.** Mỗi lần em chạm hoặc kéo một hình, máy làm theo lưu đồ này.

1. Chỉ chạm (không kéo): loa đọc tên hình, rồi chờ em làm tiếp (điểm nối A).
2. Kéo mà thả ra ngoài các vòng: hình bay về chỗ cũ.
3. Thả vào vòng **sai**: loa nói hình đó thuộc tập hợp nào, hình bay về chỗ cũ để em thử lại.
4. Thả vào vòng **đúng**: hình nằm lại trong vòng, loa khen. Xếp đủ 12 hình thì máy viết các tập hợp, ví dụ Hoa = { 🌹 ; 🌻 ; 🌼 }.

**Liên hệ Toán.** Mỗi hình là một **phần tử**; hoa hồng **thuộc** tập hợp Hoa, viết 🌹 ∈ Hoa. Hoa hồng **không thuộc** tập hợp Quả, viết 🌹 ∉ Quả.

**Thử trả lời.** Con mèo thuộc tập hợp nào? Có thuộc tập hợp Đồ vật không?

<details><summary>Xem đáp án</summary>Con mèo thuộc tập hợp Con vật, không thuộc tập hợp Đồ vật.</details>
<!-- /giai-thich -->

### 7.4. Hóa · Cấu tạo nguyên tử

Học sinh xây lần lượt ba nguyên tử bằng cách kéo hạt vào mô hình:

| Nguyên tử | Proton (đỏ, +) | Neutron (xám, 0) | Electron (xanh, −) |
|---|---|---|---|
| Hiđro (H) | 1 | 0 | 1 |
| Heli (He) | 2 | 2 | 2 |
| Liti (Li) | 3 | 4 | 3 (2 ở lớp trong, 1 ở lớp ngoài) |

- Proton và neutron kéo vào **hạt nhân** ở giữa; electron kéo ra **lớp vỏ**. Máy xác định chỗ thả theo khoảng cách tới tâm nguyên tử.
- Thả đúng chỗ: hạt dính vào mô hình, loa đọc “Đúng rồi! Ở trong hạt nhân.” hoặc “… Ở lớp vỏ.” Thả sai chỗ: loa nhắc, ví dụ “Chưa đúng. Electron ở lớp vỏ, bên ngoài.” Thả thừa: “Đủ hạt này rồi.”
- Bảng bên phải đếm từng loại hạt (ví dụ Proton 2 / 3). Đủ hạt: loa khen và đọc kết luận **“Số proton bằng số electron, nên nguyên tử không mang điện.”**
- Lớp vỏ thứ nhất chứa tối đa 2 electron, nên Liti cần lớp vỏ thứ hai.
- Chạm vào hạt mẫu để nghe tên và điện tích. Nút 🔊 đọc lại đề, **↺ Làm lại**, **Nguyên tử tiếp ▶**; các thẻ 1 · Hiđro, 2 · Heli, 3 · Liti để chọn thẳng.

![Hình 8. Lưu đồ bài Cấu tạo nguyên tử](so-do/hinh-8-luu-do-nguyen-tu.png)

*Hình 8. Lưu đồ bài Cấu tạo nguyên tử*

<!-- giai-thich:atom -->
**Giải thích cho học sinh.** Mỗi lần em thả một hạt vào mô hình, máy làm theo lưu đồ này.

1. Máy xem em thả hạt ở đâu: gần tâm là **hạt nhân**, xa hơn là **lớp vỏ**.
2. Proton, neutron phải ở hạt nhân; electron phải ở lớp vỏ. Thả sai chỗ: loa nhắc, hạt quay về.
3. Đủ loại hạt đó rồi mà vẫn thả thêm: loa nói “Đủ hạt này rồi”.
4. Thả đúng: hạt gắn vào mô hình. Đủ cả ba loại hạt: loa khen và đọc kết luận. Còn nguyên tử chưa xây thì sang nguyên tử tiếp theo (điểm nối B).

**Liên hệ Hóa học.** Proton mang điện dương, electron mang điện âm, neutron không mang điện. Nguyên tử có số proton bằng số electron nên **không mang điện**.

**Thử trả lời.** Nguyên tử Heli có 2 proton. Cần bao nhiêu electron?

<details><summary>Xem đáp án</summary>2 electron, vì số electron bằng số proton.</details>
<!-- /giai-thich -->

---

## 8. Khởi động và vận hành

![Hình 9. Lưu đồ khởi động ứng dụng và kết nối cảm biến](so-do/hinh-9-luu-do-khoi-dong-he-thong.png)

*Hình 9. Lưu đồ khởi động ứng dụng và kết nối cảm biến*

<!-- giai-thich:boot -->
**Giải thích cho học sinh.** Lưu đồ cho biết điều gì xảy ra từ lúc bật Pi đến khi ứng dụng chạy và cảm biến gửi số đo. Giao diện vẫn hoạt động nếu chưa cắm cảm biến.

1. Bật nguồn, Raspberry Pi OS khởi động và **tự đăng nhập**.
2. Ứng dụng tự chạy; trên Raspberry Pi tự bật chế độ đồ họa rút gọn.
3. Trang chủ và các bài học hiện ra. Nếu chưa có cảm biến, học sinh vẫn có thể dùng thanh trượt **Thử** trong Game 2.
4. Ứng dụng thử mở cổng cảm biến lực. Nếu chưa kết nối được, ứng dụng chờ 3 giây rồi thử lại; lỗi ngắt kết nối cũng được tự kết nối lại.
5. Khi đã kết nối, Pi nhận dữ liệu lực liên tục, khoảng 5 lần mỗi giây. Ứng dụng tiếp tục chạy cho tới khi được đóng.

**Thử trả lời.** Nếu cắm cảm biến lực sau khi ứng dụng đã mở 1 phút, ứng dụng có nhận được không?

<details><summary>Xem đáp án</summary>Có. Ứng dụng vẫn chạy và thử kết nối lại sau mỗi 3 giây.</details>
<!-- /giai-thich -->

Khi cấp nguồn:

1. Raspberry Pi OS khởi động vào chế độ đồ họa.
2. LightDM tự đăng nhập user `pap` vào phiên `labwc`.
3. `labwc` chạy các mục autostart, trong đó có `~/.config/autostart/vat-ly-tuong-tac.desktop` (lệnh `npm start --prefix /home/pap/Desktop/teach-physics`).
4. Ứng dụng mở toàn màn hình, bật chế độ nhẹ, tự kết nối cảm biến lực ở `/dev/ttyUSB0`.

Cấu hình đang áp dụng trên Pi:

| Mục | Trạng thái | Bật lại / tắt lại |
|---|---|---|
| Bluetooth | Tắt (dịch vụ tắt, sóng bị chặn) | Bật: `sudo rfkill unblock bluetooth && sudo systemctl enable --now bluetooth` |
| Raspberry Pi Connect (điều khiển từ xa) | Tắt | Bật, tắt và cách dùng: mục 9.5 |
| Tắt màn hình khi không chạm | Sau 10 phút (`swayidle` trong `~/.config/labwc/autostart`) | Xóa dòng `swayidle` để màn hình luôn sáng |
| SSH | Bật | Dùng để cập nhật mã nguồn từ máy tính |

Tắt hẳn ứng dụng: chạm biểu tượng thoát nếu có, hoặc qua SSH chạy `pkill -f teach-physics/node_modules/electron`. Khởi động lại Pi thì ứng dụng tự mở lại. Khi mở lại ứng dụng bằng tay qua SSH, kiểm tra không còn bản cũ chạy song song: `pgrep -fa 'dist/electron \.'` chỉ được ra một dòng.

Cách dùng hằng ngày không cần Wi-Fi hay Internet: cảm biến lực và micro cắm USB vào Pi, nhận dạng giọng nói chạy ngay trên Pi. Chỉ cần mạng khi cập nhật mã nguồn từ laptop (mục 9.3). Laptop có thể nối thẳng với Pi bằng dây LAN: hai máy tự nhận địa chỉ link-local, SSH vào Pi bằng tên `<tên-máy>.local` (xem bằng lệnh `hostname` trên Pi) hoặc địa chỉ IPv6 `fe80::…` của Pi.

Trình tự một buổi học:

1. Cắm cảm biến lực và micro vào Pi, bật Pi, chờ ứng dụng mở (khoảng 1 phút).
2. Trang chủ hiện ba môn. Nút **Cảm biến lực** ở góc trên chuyển sang “đã nối” khi Pi nhận được cảm biến.
3. Chọn bài, nghe hướng dẫn, bấm **Bắt đầu ▶**.

---

## 9. Cài đặt và triển khai

### 9.1. Chạy trên máy tính

Yêu cầu Node.js 22 trở lên.

```bash
npm install
npm start          # chạy ứng dụng
npm run dev        # chạy kèm DevTools
npm run check      # kiểm tra cú pháp
npm run smoke      # kiểm thử nhanh giao diện
```

### 9.2. Cài mới trên Raspberry Pi

Xem các bước chi tiết trong [README.md](../README.md#cài-trên-raspberry-pi-3b-hoặc-4): cài Node.js và thư viện hệ thống, chép mã nguồn, chạy `npm install` **trên Pi** (không chép `node_modules` từ Windows), rồi chép `deploy/vat-ly-tuong-tac.desktop` vào `~/.config/autostart/` và sửa đường dẫn.

### 9.2.1. Cài micro trả lời bằng giọng nói (Game 1)

Cắm micro USB vào Pi rồi chạy một lần (Pi cần có Internet):

```bash
cd /home/pap/Desktop/teach-physics
bash speech/setup-pi.sh     # cài arecord, vosk (trong speech/.venv) và tải mô hình vào speech/model
```

Script tự sửa `libvosk.so` bằng `fix_execstack.py`: Raspberry Pi OS Trixie từ chối nạp thư viện có cờ *executable stack*, báo lỗi `cannot enable executable stack`.

**Pi không có Internet.** Trên laptop tải sẵn gói cho Pi (Python 3.13, `armv7l`) rồi chép sang:

```bash
pip download vosk --dest pi-wheels --only-binary=:all: --platform linux_armv7l --python-version 3.13 --extra-index-url https://www.piwheels.org/simple
```

Chép thư mục `pi-wheels` và mô hình đã giải nén (`speech/model`) lên Pi, rồi chạy `WHEELS=/đường/dẫn/pi-wheels bash speech/setup-pi.sh`.

Micro được tự tìm (mục 3.3). Kiểm tra micro: `arecord -l` phải liệt kê card USB. Thư mục `speech/model` và `speech/.venv` không có trên GitHub, mỗi máy tự cài.

Thử nhanh không cần mở ứng dụng: chạy lệnh mà script in ra ở cuối, nói “đáp án bê”, màn hình sẽ in `{"type": "final", "text": "đáp án bê", ...}`.

### 9.3. Chuyển code từ laptop lên Raspberry Pi

Chọn cách theo vị trí của laptop:

| Cách | Khi nào dùng | Yêu cầu |
|---|---|---|
| WinSCP (mục 9.4) | Laptop và Pi cùng một mạng Wi-Fi/LAN. Chép vài file vừa sửa hoặc đồng bộ cả thư mục | SSH đang bật trên Pi (mặc định đã bật), biết địa chỉ IP của Pi |
| Raspberry Pi Connect (mục 9.5) | Laptop ở xa, khác mạng với Pi | Pi có Internet, đã bật Connect và liên kết tài khoản Raspberry Pi ID; code đã đẩy lên GitHub |
| PuTTY `pscp` | Chép nhanh một vài file bằng dòng lệnh | Như WinSCP |

Nguyên tắc chung cho mọi cách:

1. Kiểm tra trên laptop trước khi chép: `npm run check`.
2. Chỉ chép mã nguồn và tài nguyên: `src/`, `scripts/`, `speech/*.py`, `speech/*.sh`, `package.json`, `package-lock.json`. Thư mục dự án trên Pi là `/home/pap/Desktop/teach-physics`.
3. **Không chép `node_modules/`.** Thư mục này trên laptop chứa Electron bản Windows, chép sang Pi sẽ gây lỗi `EACCES` khi chạy. Không cần chép `.git/`, `arduino/`, `touch-esp32/` (firmware được nạp từ laptop qua cáp USB).
4. Giữ nguyên cấu trúc thư mục: `src/renderer/lessons/newton.js` trên laptop phải nằm đúng `/home/pap/Desktop/teach-physics/src/renderer/lessons/newton.js` trên Pi.
5. Sao lưu bản đang chạy trên Pi trước khi ghi đè.
6. Nếu phần `dependencies` trong `package.json` thay đổi, chạy `npm install` trên Pi (cần Internet, mất vài phút trên Pi 3).
7. Ứng dụng chỉ đọc file lúc khởi động. Sau khi chép, khởi động lại Pi (`sudo reboot`, nhập mật khẩu của user `pap`); ứng dụng tự mở lại sau khoảng 1 phút.

Cách nhanh bằng dòng lệnh, từ PowerShell trên laptop đã cài PuTTY:

```powershell
pscp src\renderer\lessons\newton.js pap@<ip-pi>:/home/pap/Desktop/teach-physics/src/renderer/lessons/
```

### 9.4. Chuyển code bằng WinSCP

WinSCP là phần mềm miễn phí trên Windows, chép file qua giao thức SFTP (chạy trên SSH). Tải tại https://winscp.net.

**Bước 1. Lấy địa chỉ IP của Pi.** Trên Pi mở Terminal và chạy `hostname -I`, hoặc xem danh sách thiết bị trong trang quản trị của router.

**Bước 2. Tạo kết nối.** Mở WinSCP, trong cửa sổ **Login** chọn **New Site** và điền:

| Trường | Giá trị |
|---|---|
| File protocol | SFTP |
| Host name | IP của Pi, hiện là `192.168.137.218` (mạng `iot`) |
| Port number | 22 |
| User name | `pap` |
| Password | Mật khẩu của user `pap` |

Nhấn **Save** để lưu kết nối (không tích lưu mật khẩu nếu laptop dùng chung), rồi nhấn **Login**.

**Bước 3. Xác nhận khóa của Pi (lần đầu).** WinSCP hỏi *Continue connecting to an unknown server and add its host key to a cache?* và hiện một mã `SHA256:...`. Trên Pi chạy:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Hai mã trùng nhau thì chọn **Accept**. Về sau, nếu WinSCP báo khóa thay đổi trong khi Pi không cài lại hệ điều hành, dừng lại và kiểm tra trước khi tiếp tục.

**Bước 4. Mở đúng thư mục.** Ở giao diện hai khung, khung trái là laptop, khung phải là Pi. Khung trái mở thư mục dự án trên laptop; khung phải mở `/home/pap/Desktop/teach-physics`.

**Bước 5. Sao lưu.** Kéo thư mục `src` từ khung phải sang một thư mục sao lưu trên laptop, ví dụ `backup-pi-2026-11-25`.

**Bước 6a. Chép vài file.** Mở cùng một thư mục con ở hai khung (ví dụ `src/renderer/lessons`), chọn file ở khung trái, nhấn **F5** (Copy) hoặc kéo sang khung phải, chọn ghi đè khi được hỏi.

**Bước 6b. Đồng bộ cả thư mục.** Chọn **Commands → Synchronize** và đặt:

| Mục | Chọn |
|---|---|
| Local directory | Thư mục dự án trên laptop |
| Remote directory | `/home/pap/Desktop/teach-physics` |
| Direction | **Remote** (chỉ chép từ laptop lên Pi) |
| Mode | Synchronize files |
| Synchronize options | Bật **Preview changes**; tắt **Delete files** |
| Comparison criteria | Modification time, File size |
| Transfer settings → File mask | `\| node_modules/; .git/; arduino/; touch-esp32/; speech/.venv/; speech/vosk*/` |

Mặt nạ `| ...` loại các thư mục đó khỏi việc đồng bộ. Xem danh sách file sẽ chép trong cửa sổ Preview, bỏ chọn file không muốn chép, rồi nhấn **OK**.

**Bước 7. Khởi động lại.** Chọn **Commands → Open in PuTTY** (Ctrl+P) để mở terminal SSH, chạy `sudo reboot`. Hoặc khởi động lại bằng menu trên màn hình Pi.

Muốn lấy file từ Pi về laptop, làm ngược lại: kéo từ khung phải sang khung trái.

### 9.5. Chuyển code qua Raspberry Pi Connect

Raspberry Pi Connect cho phép dùng Pi từ bất cứ đâu qua trình duyệt, với hai chế độ: **Screen sharing** (xem và điều khiển màn hình Pi) và **Remote shell** (cửa sổ dòng lệnh). Connect **không có chức năng gửi file**; chỉ sao chép, dán được chữ qua clipboard. Vì vậy cách chuyển code là: đẩy code từ laptop lên GitHub, rồi dùng Remote shell để Pi tải code về bằng Git.

**Bước 1. Bật lại Connect trên Pi (một lần).** Connect đang tắt để tiết kiệm tài nguyên. Trên Pi (Terminal trên màn hình, hoặc SSH trong cùng mạng) chạy:

```bash
systemctl --user enable rpi-connect rpi-connect-wayvnc rpi-connect-signin.path
rpi-connect on
rpi-connect status
```

Nếu `rpi-connect status` báo `Signed in: no`, chạy `rpi-connect signin`, mở đường link hiện ra trên laptop, đăng nhập Raspberry Pi ID và đặt tên cho thiết bị.

**Bước 2. Đẩy code lên GitHub từ laptop.**

```bash
npm run check
git add -A
git commit -m "Mô tả thay đổi"
git push
```

**Bước 3. Mở Remote shell.** Trên laptop vào https://connect.raspberrypi.com, đăng nhập, chọn tab **Devices**, bấm **Connect via** cạnh tên Pi, chọn **Remote shell**. Trình duyệt mở một cửa sổ dòng lệnh của Pi.

**Bước 4. Kiểm tra liên kết GitHub (lần đầu).**

```bash
cd ~/Desktop/teach-physics
git remote -v
```

Nếu chưa có `origin`, thêm bằng `git remote add origin https://github.com/tuantran0707/teach-physics.git`. Nếu `origin` trỏ chỗ khác, dùng `git remote set-url origin https://github.com/tuantran0707/teach-physics.git`. Repo công khai nên Pi tải về không cần đăng nhập GitHub.

**Bước 5. Sao lưu và cập nhật.**

```bash
cd ~/Desktop/teach-physics
tar --exclude=node_modules -czf ~/teach-physics-backup-$(date +%F).tgz -C ~/Desktop teach-physics
git fetch origin
git reset --hard origin/main
```

`git reset --hard` đưa mọi file thuộc Git về đúng bản trên GitHub, kể cả các file từng chép tay bằng WinSCP. Thư mục `node_modules` và các file không thuộc Git (như các bản `.bak`) được giữ nguyên. Từ các lần sau, nếu không sửa file trực tiếp trên Pi, chỉ cần chạy `git pull`.

**Bước 6. Cài lại thư viện nếu cần.** Kiểm tra lần cập nhật vừa rồi có đổi danh sách thư viện không:

```bash
git diff --stat HEAD@{1} HEAD -- package.json package-lock.json
```

Có dòng kết quả thì chạy `npm install`.

**Bước 7. Khởi động lại.** Chạy `sudo reboot` rồi nhập mật khẩu. Cửa sổ Remote shell sẽ ngắt kết nối. Sau khoảng 1 phút có thể mở **Screen sharing** để xem ứng dụng đã chạy bản mới.

**Bước 8. Tắt Connect khi không dùng (tùy chọn).** Mở lại Remote shell và chạy hai lệnh theo đúng thứ tự (lệnh thứ hai tắt Connect nên cửa sổ sẽ ngắt ngay):

```bash
systemctl --user disable rpi-connect rpi-connect-wayvnc rpi-connect-signin.path
rpi-connect off
```

Với sửa đổi nhỏ trong một file văn bản, có thể dùng **Screen sharing**: thoát ứng dụng toàn màn hình, mở file bằng trình soạn thảo trên Pi, rồi dùng nút **Paste to remote** để dán nội dung đã sao chép trên laptop. Cách này không dùng được cho file MP3 hay hình ảnh.

### 9.6. Nạp firmware cảm biến lực

1. Cài Arduino IDE và board **esp32 by Espressif Systems** (đã thử với bản 3.3.10).
2. Mở `touch-esp32/fsr402_uart/fsr402_uart.ino`, chọn board **ESP32 Dev Module**, chọn cổng COM của ESP32, nạp sketch.
3. Mở Serial Monitor 115200 baud: ESP32 in các dòng `value:...N`.

Nạp bằng dòng lệnh (arduino-cli đi kèm Arduino IDE), trong thư mục `touch-esp32/fsr402_uart`:

```bash
arduino-cli compile --fqbn esp32:esp32:esp32 .
arduino-cli upload  --fqbn esp32:esp32:esp32 -p COM17 .
```

Firmware xe đo vận tốc (không còn dùng): xem [arduino/esp32_line_robot/README.md](../arduino/esp32_line_robot/README.md).

---

## 10. Bảo trì và mở rộng

### 10.1. Thêm hoặc sửa câu hỏi Game 1

1. Sửa [src/renderer/lessons/questions.js](../src/renderer/lessons/questions.js). Mỗi câu gồm `id` (không dấu, dùng làm tên file âm thanh), `text`, `answers`, `correct` (chỉ số đáp án đúng, bắt đầu từ 0), `explain`. Khi chữ hiển thị có ký hiệu mà giọng đọc dễ đọc sai, thêm `sayText`, `sayAnswers`, `sayExplain` (ví dụ `v = s / t` đọc thành "vê bằng ét chia tê").
2. Trên máy tính có mạng, tạo giọng đọc:

   ```bash
   py -3 -m pip install --user edge-tts    # chỉ cần một lần
   npm run voice                           # tạo file còn thiếu
   npm run voice -- --force                # tạo lại tất cả
   ```

   Dịch vụ tạo giọng thỉnh thoảng từ chối ngẫu nhiên; script tự thử lại, nếu vẫn thiếu thì chạy lại lệnh. Đổi giọng nam: đặt biến môi trường `VOICE=vi-VN-NamMinhNeural`.
3. Chép `questions.js` và thư mục `assets/voice/` lên Pi (mục 9.3).

Nếu thiếu file MP3, ứng dụng thử giọng đọc của hệ điều hành; Raspberry Pi hiện không cài bộ đọc nào nên sẽ im lặng.

### 10.2. Sửa lời loa đọc

Mọi câu loa đọc nằm trong [src/renderer/voice-lines.js](../src/renderer/voice-lines.js), mỗi câu một mã:

```js
'g2-tot': 'Tốt lắm!',                                         // chữ hiển thị = lời đọc
'hoa-ten-proton': { text: 'Proton mang điện dương.',          // chữ hiển thị
                    say: 'Prô tôn. Mang điện dương.' },        // lời đọc
```

1. Sửa câu (giữ nguyên mã). Viết ngắn, mỗi câu một ý. Khi tên riêng hoặc ký hiệu đọc sai, thêm `say` viết theo cách đọc: “Hi đờ rô”, “niu tơn”, “e lếch trôn”.
2. Chạy `npm run voice -- --force` để tạo lại file MP3 (hoặc xóa đúng file `assets/voice/<mã>.mp3` rồi chạy `npm run voice`).
3. Chép `voice-lines.js` và các file MP3 mới lên Pi.

Mã bắt đầu bằng `chung-` dùng chung; `g1-`, `g2-`, `toan-`, `hoa-` thuộc từng bài; `so-0` … `so-60` là các con số.

### 10.3. Thêm bài học mới

1. Tạo `src/renderer/lessons/<ten-bai>.js` theo mẫu các bài hiện có: hàm `mount()` dựng giao diện bằng `window.ui.lessonShell(...)` và trả về `{ cleanup, start }`. Kéo thả dùng `window.DragKit.attach(phần-tử, { onTap, onDrop })`; giọng đọc dùng `window.Voice.play(['mã-1', 'mã-2'])`.
2. Thêm các câu loa đọc vào `voice-lines.js`, chạy `npm run voice`.
3. Thêm thẻ `<script>` vào `index.html` và lệnh `node --check` vào `npm run check` trong `package.json`.
4. Thêm bài vào `LESSONS` (tên, mô tả, biểu tượng, hướng dẫn gồm mã câu đọc) và vào danh sách `lessons` của môn tương ứng trong `SUBJECTS` ở `app.js`.
5. Thêm phần kiểm thử vào `scripts/smoke-electron.js`.
6. Nếu bài dùng thiết bị mới, thêm kênh IPC trong `main.js` và hàm tương ứng trong `preload.js`.

### 10.4. Kiểm thử nhanh

`npm run smoke` mở ứng dụng ẩn, giả lập cảm biến và micro, rồi chơi thử cả 4 bài: Game 1 (gieo, đi tới cây, trả lời đúng), Game 2 (kéo sai rồi kéo đúng cả hai phần, kiểm tra nhãn NHANH/CHẬM), Tập hợp (kéo sai một hình, xếp đủ 12 hình), Nguyên tử (thả sai chỗ, xây Hiđro và Liti). Kết quả in ra dạng JSON; mục `errors` phải rỗng. Đặt biến `SMOKE_SHOTS=<thư mục>` để lưu ảnh chụp màn hình từng bài, `SMOKE_WIDTH`, `SMOKE_HEIGHT` để đổi cỡ cửa sổ (mặc định 1024 × 600, đúng màn hình 7 inch).

### 10.5. Hình vẽ trong tài liệu

Cả 9 hình trong `docs/so-do/` được vẽ bằng [scripts/draw-diagrams.js](../scripts/draw-diagrams.js): mỗi hình khai báo các khối (bắt đầu/kết thúc, xử lý, nhập/xuất, rẽ nhánh, chương trình con, điểm nối) bằng tọa độ và các mũi tên nối giữa chúng. Quy ước: mũi tên đi thẳng hoặc gấp vuông góc, vào chính giữa cạnh của khối kế tiếp; Đ là nhánh đúng, S là nhánh sai. Khi giải thuật thay đổi, sửa hình tương ứng trong script rồi chạy:

```bash
npm run diagrams                  # vẽ lại cả 9 hình
npm run diagrams -- hinh-6        # chỉ vẽ lại Hình 6
```

---

## 11. Hiệu năng trên Raspberry Pi 3

Kết quả đo ngày 24/11/2026:

| Hạng mục | Kết quả | Ảnh hưởng |
|---|---|---|
| Nguồn điện | Thường xuyên báo **Undervoltage**, CPU bị hạ từ 1200 MHz xuống 600 MHz | Nguyên nhân lớn nhất gây giật |
| Đồ họa | Chromium vẽ hoàn toàn bằng CPU | Hiệu ứng blur, bóng đổ, animation rất tốn CPU |
| RAM | 920 MB, ứng dụng dùng khoảng 470 MB, còn trống khoảng 550 MB | Chưa thiếu |
| Nhiệt độ | 60–67 °C | Chấp nhận được, nên có tản nhiệt |

Đã làm để giảm tải:

- Chế độ nhẹ (mục 6.3).
- Game 1 chỉ cập nhật đúng con số thay đổi mỗi giây, không vẽ lại cả bảng.
- Game 2 di chuyển xe tải bằng `transform` thay vì thay đổi bố cục.
- Tắt Bluetooth và Raspberry Pi Connect.

Việc cần làm: **dùng nguồn 5 V – 2,5 A chính hãng và cáp micro-USB ngắn, lõi dày**. Kiểm tra bằng lệnh `vcgencmd get_throttled`: kết quả đúng phải là `throttled=0x0`.

Có thể giảm thêm khoảng 80 MB RAM bằng cách cho autostart chạy thẳng file Electron thay vì qua `npm start`.

Bộ nhận giọng nói (Vosk) dùng thêm khoảng 96 MB RAM khi đã nạp mô hình; chỉ chạy từ lúc vào Game 1.

---

## 12. Xử lý sự cố

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Biểu tượng tia sét vàng, cảnh báo "Low voltage" | Nguồn hoặc cáp yếu | Thay nguồn 5 V – 2,5 A và cáp tốt |
| Pi tự khởi động lại khi cắm thiết bị USB | Sụt áp khi thiết bị mới hút dòng | Dùng nguồn tốt; cắm micro, cảm biến trước khi bật Pi |
| Ứng dụng giật | Thiếu điện áp; nhiều chương trình chạy nền | Kiểm tra `vcgencmd get_throttled`; tắt chương trình thừa |
| Không có giọng đọc | Thiếu file MP3 hoặc loa sai ngõ ra | Kiểm tra `assets/voice/`; thử phát bài hát Game 1; chọn ngõ ra âm thanh trên thanh tác vụ (`wpctl status`, `wpctl set-default <số>`) |
| Loa đọc câu khác với chữ trên màn hình | Đã sửa `voice-lines.js` nhưng chưa tạo lại MP3 | `npm run voice -- --force`, chép MP3 mới lên Pi |
| Game 2 không nhận lực | Cổng không phải `/dev/ttyUSB0` hoặc cáp lỏng | Nút **Cảm biến lực** trên trang chủ để chọn cổng; kiểm tra `ls /dev/ttyUSB* /dev/ttyACM*`. Vẫn dạy được bằng thanh trượt **Thử** |
| Lực nhảy hoặc không về 0 | Cảm biến FSR lệch | Chỉnh `ADC_ZERO`, `ADC_SATURATION` trong firmware |
| Học sinh kéo mãi không được nhận | Kéo dưới 5 N, hoặc kéo nhẹ ở bước cần kéo mạnh | Xem số trên thanh **Cảm biến lực** khi kéo; vạch 30 N là ranh giới nhẹ/mạnh |
| Nút 🎤 báo "Micro chưa sẵn sàng" | Chưa chạy `setup-pi.sh`; thiếu mô hình; micro chưa cắm | Chạy `bash speech/setup-pi.sh`; kiểm tra `arecord -l`; vẫn trả lời được bằng cách chạm |
| `cannot enable executable stack` khi nạp Vosk | glibc của Trixie | `speech/.venv/bin/python speech/fix_execstack.py speech/.venv/lib/python3*/site-packages/vosk/libvosk.so` |
| Micro không nghe được gì | Thu nhầm card; âm lượng micro thấp | Thu thử 5 s: `arecord -D plughw:CARD=<tên>,DEV=0 -f S16_LE -r 16000 -c 1 -d 5 thu.wav`, phát lại bằng `aplay thu.wav`; chỉnh mức thu bằng `alsamixer` (F4); đặt `STT_DEVICE` |
| Máy tự chọn đáp án khi loa đang đọc | Tiếng loa lọt vào micro | Đặt micro xa loa, giảm âm lượng loa; máy đã tắt micro khi loa đọc (mục 3.3) |
| Máy hay báo "chưa rõ" | Học sinh nói quá ngắn ("a"), ồn | Nhắc nói "Đáp án A / Bê / Xê"; đưa micro gần học sinh |
| Trên Pi có hai bản ứng dụng chạy cùng lúc | Mở lại ứng dụng qua SSH khi bản cũ chưa thoát | `pgrep -fa 'dist/electron \.'`, tắt bản cũ, hoặc khởi động lại Pi |
| Ứng dụng không tự mở khi bật Pi | File autostart sai đường dẫn | Kiểm tra `~/.config/autostart/vat-ly-tuong-tac.desktop` |

---

## 13. Tình trạng hiện tại

Kết quả kiểm thử và trạng thái triển khai dưới đây được ghi nhận đến ngày 03/12/2026; việc cập nhật tài liệu/sơ đồ này không có nghĩa là phiên bản mới đã được cài lên Raspberry Pi:

| Hạng mục | Trạng thái |
|---|---|
| Trang chủ ba môn, hướng dẫn có giọng đọc ở mọi bài | Xong trên laptop, `npm run smoke` chạy qua cả 4 bài |
| Vật lý · Game 1 rút gọn (7 × 5 ô, 2 loại quả, bảng kết quả s, d, v) | Xong trên laptop |
| Vật lý · Game 2 Lực và gia tốc | Xong trên laptop, thử bằng thanh trượt; chưa thử với cảm biến lực thật |
| Toán · Tập hợp; Hóa · Cấu tạo nguyên tử | Xong trên laptop |
| Trả lời bằng micro (Vosk) | Đã chạy trên Pi với ReSpeaker Lite: nhận "đáp án bê" độ tin cậy 1,0, dùng khoảng 96 MB RAM. Chuyển sang micro USB thường: đã sửa cách tìm micro, chưa thử trên Pi |
| Nhận dạng/giọng nói AI | Vosk nhận dạng tiếng Việt offline trong Game 1; các tệp giọng đọc được tạo trước bằng Edge TTS. Không có Claude API, mô hình camera, dashboard phụ huynh hoặc AI hội thoại trong mã nguồn hiện tại |
| Bỏ Bài 3 (xe đo vận tốc) và Bài 2 cũ (lực ma sát) | Đã xóa khỏi ứng dụng |
| Chép bản mới lên Pi | Chưa chép |
| Nguồn điện Pi | Báo thiếu điện áp, Pi từng tự khởi động lại khi cắm thiết bị USB; nên dùng nguồn 5 V – 2,5 A chính hãng |

---

## 14. Phụ lục

### 14.1. Ký hiệu lưu đồ

| Ký hiệu | Ý nghĩa |
|---|---|
| Hình bầu dục | Bắt đầu, kết thúc |
| Hình chữ nhật | Khối xử lý |
| Hình bình hành | Nhập, xuất dữ liệu |
| Hình thoi | Rẽ nhánh theo điều kiện; Đ: đúng, S: sai |
| Hình chữ nhật có hai vạch đứng | Chương trình con |
| Vòng tròn có chữ | Điểm nối: luồng tiếp tục tại điểm nối cùng tên |

### 14.2. Ký hiệu trong công thức

| Ký hiệu | Ý nghĩa |
|---|---|
| s, d | Quãng đường, độ dịch chuyển (m) |
| t | Thời gian (s) |
| v | Vận tốc (m/s) |
| F, Fmax | Lực kéo, lực lớn nhất trong một lần kéo (N) |
| F₁, F₂ | Lực sau bộ lọc, lực gửi lên Pi (firmware cảm biến lực) |
| m | Khối lượng xe (kg) |
| a | Gia tốc (m/s²) |

### 14.3. Tài liệu liên quan

- [README.md](../README.md): giới thiệu và cài đặt.
- [phuluc7.md](phuluc7.md): phiếu kê khai sử dụng công nghệ số và trí tuệ nhân tạo cho dự án hiện tại.
- [docs/CAM-BIEN.md](CAM-BIEN.md): đấu nối, giao thức và cách quy đổi cảm biến lực hiện tại.
- [docs/TAI-SAN-HINH-ANH.md](TAI-SAN-HINH-ANH.md): nguồn và giấy phép hình nhân vật.
- [touch-esp32/README.md](../touch-esp32/README.md): firmware cảm biến lực.
- [arduino/esp32_line_robot/README.md](../arduino/esp32_line_robot/README.md): firmware xe đo vận tốc (không còn dùng).
