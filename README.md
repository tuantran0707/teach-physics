# Phòng thí nghiệm Vật lý tương tác

Ứng dụng Electron dành cho Raspberry Pi 3B+/4 và màn hình cảm ứng 7 inch (khuyến nghị độ phân giải 1024×600). Hệ thống có bốn bài học:

- **Vật lý · Khu vườn trên mây:** trò chơi trên bản đồ 7 × 5; trả lời câu hỏi để hái hai loại quả, sau đó xem quãng đường, độ dịch chuyển và vận tốc.
- **Vật lý · Lực và gia tốc:** minh họa định luật II Newton `a = F / m` bằng cảm biến lực FSR402 hoặc thanh trượt mô phỏng.
- **Toán · Tập hợp:** kéo thả 12 hình vào bốn tập hợp.
- **Hóa · Cấu tạo nguyên tử:** xây mô hình Hiđro, Heli và Liti bằng proton, neutron, electron.

Giao diện có hướng dẫn và giọng đọc tiếng Việt. Game 1 có thể nhận câu trả lời bằng micro với Vosk chạy ngoại tuyến. Khi chưa kết nối cảm biến lực, Game 2 vẫn dùng được với thanh trượt mô phỏng.

## Chạy thử trên máy tính

Yêu cầu Node.js 22 trở lên.

```bash
npm install
npm start
```

Chế độ phát triển có DevTools:

```bash
npm run dev
```

## Cài trên Raspberry Pi 3B+ hoặc 4

Cấu hình được ghi nhận trong tài liệu hệ thống là Raspberry Pi 3 Model B Rev 1.2, Raspberry Pi OS 13 32-bit (`armv7l`). Hướng dẫn cũng áp dụng cho Pi 3B+ hoặc Pi 4. Với hệ điều hành 32-bit, dự án dùng Electron 39.8.10 để tương thích với gói Node.js 20 và bản Electron Linux ARM 32-bit. Electron 39 đã cũ, không còn được cập nhật bảo mật; đây là phương án tương thích cho thiết bị thử nghiệm, không phù hợp để phơi ứng dụng ra Internet. Pi 3 có 1 GB RAM; nên đóng ứng dụng khác trong lúc cài và kiểm tra trên màn hình thực tế.

### 1. Kiểm tra Raspberry Pi qua SSH

Từ PowerShell trên máy Windows, thay `<user>` và `<pi-ip>` bằng tài khoản và địa chỉ của Pi (SSH sẽ hỏi mật khẩu):

```powershell
ssh <user>@<pi-ip>
```

Sau khi đăng nhập, kiểm tra kiến trúc, phiên bản hệ điều hành và bộ nhớ:

```bash
uname -m
cat /etc/os-release
free -h
```

`uname -m` trả về `aarch64` cho OS 64-bit hoặc `armv7l` cho OS 32-bit.

### 2. Cài Node.js và thư viện hệ thống

Cài Node.js và npm từ kho Raspberry Pi OS:

```bash
sudo apt update
sudo apt install -y nodejs npm libgtk-3-0 libnss3 libgbm1 libasound2t64 \
  fonts-noto-color-emoji libudev-dev build-essential python3
node --version
npm --version
```

Node.js 20 có sẵn trong Raspberry Pi OS 13 (Trixie) armhf đáp ứng yêu cầu của Electron 39.8.10. Nếu tên gói `libasound2t64` không tồn tại trên phiên bản Raspberry Pi OS đang dùng, thay bằng `libasound2`.

Trên Raspberry Pi OS Desktop, cài `fonts-noto-color-emoji` để hiển thị các biểu tượng emoji trái cây và chướng ngại vật trong trò chơi; sau khi cài font, thoát hẳn và mở lại ứng dụng.

### 3. Chép mã nguồn và chạy ứng dụng

Đưa mã nguồn dự án lên Pi (ví dụ clone repository của bạn vào `/home/<user>/teach-physics`), sau đó cài và chạy trên Pi:

```bash
cd /home/<user>/teach-physics
npm install
```

`npm install` tải bản Electron phù hợp với kiến trúc Pi (`armv7l` hoặc `arm64`) và cài các gói tùy chọn như `serialport`. Hãy chạy lệnh này trên Pi, không sao chép `node_modules` đã cài trên Windows. Cần kết nối Internet trong lần cài đầu tiên.

Nếu `npm start` báo `spawn .../electron.exe EACCES`, thư mục `node_modules` đang chứa Electron bản Windows. Cài lại đúng binary Linux ngay trên Pi, không xóa `package-lock.json`:

```bash
rm -rf node_modules
npm install
npm start
```

Để thử chạy, mở Terminal trên desktop của Pi, vào thư mục dự án rồi chạy `npm start`. Ứng dụng cần phiên desktop đồ họa; chạy từ SSH thông thường sẽ không có màn hình để hiển thị. Ứng dụng tự toàn màn hình khi phát hiện Linux ARM/ARM64. Để tự khởi động sau khi đăng nhập desktop:

```bash
mkdir -p ~/.config/autostart
cp deploy/vat-ly-tuong-tac.desktop ~/.config/autostart/
nano ~/.config/autostart/vat-ly-tuong-tac.desktop
```

Sửa đường dẫn `/home/pi/teach-physics` trong các dòng `Exec` và `Path` thành thư mục cài thực tế (ví dụ `/home/<user>/teach-physics`). Tự khởi động yêu cầu đăng nhập vào desktop; có thể tắt screen blanking trong phần cấu hình Raspberry Pi để thiết bị luôn hiển thị.

## Kết nối phần cứng

Phần cứng đang được ứng dụng sử dụng là cảm biến lực FSR402 nối ESP32; ESP32 gửi dữ liệu tới Raspberry Pi qua USB ở `115200 baud`, mỗi 200 ms. Firmware gửi:

```text
value:30.00N
```

- ADC được quy đổi theo thang 0–60 N trong firmware. Chi tiết đấu nối, giới hạn và giao thức xem tại [docs/CAM-BIEN.md](docs/CAM-BIEN.md).
- Ứng dụng vẫn chạy khi chưa có cảm biến; trong Game 2 dùng thanh trượt **Thử** để mô phỏng lực.

## Kiến trúc hệ thống

- `src/main.js`: tiến trình chính, tạo cửa sổ, kết nối cảm biến và chạy dịch vụ nhận dạng giọng nói.
- `src/preload.js`: cầu nối IPC giới hạn giữa tiến trình chính và giao diện.
- `src/renderer/lessons/`: bốn mô-đun bài học độc lập.
- `speech/stt_server.py`: nhận dạng tiếng Việt bằng mô hình Vosk có sẵn; xử lý trên thiết bị, không cần Internet khi học.
- `src/renderer/assets/voice/`: các tệp giọng đọc tạo sẵn; việc tạo/cập nhật tệp cần Internet.

Sơ đồ, lưu đồ và hướng dẫn vận hành nằm trong [docs/TAI-LIEU-HE-THONG.md](docs/TAI-LIEU-HE-THONG.md). Phiếu kê khai công nghệ số và AI của đúng dự án này nằm trong [docs/phuluc7.md](docs/phuluc7.md).

## Tài sản nhân vật

Bài Khu vườn trên mây sử dụng hình Sóc Nâu và Robot từ OpenMoji theo giấy phép CC BY-SA 4.0. Nguồn và thông tin ghi công được lưu tại [docs/TAI-SAN-HINH-ANH.md](docs/TAI-SAN-HINH-ANH.md).

## Kiểm tra mã

```bash
npm run check
```
