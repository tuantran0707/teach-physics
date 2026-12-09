# Giao thức và hiệu chuẩn cảm biến lực

Tài liệu này mô tả đúng cảm biến đang được ứng dụng sử dụng: FSR402 đọc bởi ESP32, gửi lực sang Raspberry Pi qua USB. Xe đo vận tốc, HX711 và cảm biến Hall không được ứng dụng hiện tại sử dụng.

## 1. Đấu nối

Mã firmware: [touch-esp32/fsr402_uart/fsr402_uart.ino](../touch-esp32/fsr402_uart/fsr402_uart.ino).

```text
3V3 ── FSR402 ──┬── GPIO34 (ADC)
                 │
                10 kΩ
                 │
                GND
```

Kết nối ESP32 với Pi bằng cáp USB. Cáp cấp nguồn cho board và tạo cổng nối tiếp để truyền dữ liệu.

## 2. Đọc và quy đổi lực

- ADC 12 bit đọc giá trị từ 0 đến 4095; firmware lấy trung bình 16 lần đọc.
- `ADC_ZERO = 20`: ADC ≤ 20 được quy đổi thành 0 N.
- `ADC_SATURATION = 4090`: ADC ≥ 4090 được quy đổi thành 60 N.
- Trong khoảng giữa, firmware tính:

```text
F (N) = (ADC − 20) / (4090 − 20) × 60
```

Đây là phép nội suy tuyến tính để cung cấp thang 0–60 N cho bài học. FSR402 không có quan hệ lực–điện trở tuyến tính; vì vậy con số Newton chỉ là giá trị ước lượng theo thang đã đặt, không phải kết quả hiệu chuẩn lực chuẩn. Muốn đo lực thực nghiệm, cần hiệu chuẩn riêng bằng các lực chuẩn và điều chỉnh cách quy đổi trong firmware.

Sau khi quy đổi, firmware làm mượt bằng EMA (`FILTER_ALPHA = 0,30`), đưa nhanh số đo về 0 khi thả cảm biến, chỉ cập nhật giá trị gửi khi chênh ít nhất 3 N và làm tròn theo bước 0,5 N.

## 3. Giao thức Raspberry Pi

ESP32 gửi mỗi 200 ms, 115200 baud, mỗi dòng một giá trị theo định dạng:

```text
value:30.00N
```

Ứng dụng cũng chấp nhận JSON `{"type":"force","value":30}` hoặc một dòng chỉ có số. Dữ liệu sai định dạng được báo cảnh báo, không làm dừng ứng dụng. Trên Pi, cổng mặc định là `/dev/ttyUSB0`; nếu cổng chưa mở được hoặc bị ngắt, ứng dụng thử kết nối lại sau 3 giây.

Game 2 đọc dữ liệu lực để ghi nhận đỉnh của mỗi lần kéo. Lực đạt 3 N bắt đầu một lượt kéo; khi lực xuống dưới 2 N hoặc lượt kéo kéo dài hơn 3,5 giây thì chốt đỉnh. Đỉnh dưới 5 N bị bỏ qua. Không có cảm biến thì thanh trượt **Thử** trong bài học mô phỏng cùng dữ liệu đầu vào.

## 4. Kiểm tra nhanh

1. Nạp firmware trong thư mục `touch-esp32/fsr402_uart/`.
2. Kết nối ESP32 bằng USB và mở Serial Monitor ở 115200 baud. Khi thay đổi lực, cần thấy từng dòng `value:...N`.
3. Trên Pi, kiểm tra cổng bằng `ls /dev/ttyUSB* /dev/ttyACM*`; trong ứng dụng, trạng thái cảm biến trên trang chủ sẽ đổi khi kết nối.
4. Nếu chưa lắp cảm biến, chạy Game 2 và dùng thanh trượt **Thử** để kiểm tra bài học.

Xem sơ đồ và mô tả đầy đủ trong [TAI-LIEU-HE-THONG.md](TAI-LIEU-HE-THONG.md), mục 3, 4 và 7.2.
