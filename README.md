# 🤸 Bé Vận Động Vui

Game vận động cho trẻ em chơi bằng **camera nhận dạng cơ thể**: không cần tay cầm, chỉ cần nhảy, vươn tay, chạy tại chỗ.
Chạy hoàn toàn trên trình duyệt. Hình ảnh camera **được xử lý ngay trên máy**, không gửi đi đâu cả. Nhận dạng tư thế dùng MediaPipe Pose Landmarker (33 điểm khớp).

## 7 trò chơi

| Trò | Vận động | Cách nhận dạng |
|---|---|---|
| 🎈 **Bóng Bay Lung Linh** | Vươn tay, giơ chân chạm vỡ bóng; tránh mây sấm ⛈️ | Va chạm giữa ngón tay/bàn chân và quả bóng |
| 🐸 **Nhảy Lò Cò** | Ô đơn: lò cò 1 chân, ô đôi: nhảy 2 chân, lên ô 10 rồi về | Hông bật lên/hạ xuống so với mốc đứng + chênh lệch độ cao 2 cổ chân |
| 🥏 **Ném Đĩa Bay** | Vung tay thật nhanh để ném đĩa trúng bia, chim, sao | Tốc độ cổ tay vượt ngưỡng, hướng ném = hướng vung tay |
| 🚦 **Đèn Xanh – Đèn Đỏ** | Đèn xanh nhảy múa theo nhạc, đèn đỏ đứng im như tượng | "Mức vận động" = tốc độ trung bình các khớp |
| 🤖 **Bắt Chước Tư Thế** | 8 dáng: giơ tay, chữ T, chữ Y, ngôi sao, hạc 1 chân, ngồi xổm, siêu nhân, ôm đầu | So vị trí/góc khớp, giữ đúng dáng 1 giây |
| 🪵 **Vượt Chướng Ngại** | Khúc gỗ lăn tới thì nhảy, chim bay tới thì ngồi xổm | Phát hiện nhảy/cúi đúng lúc vật cản đi qua người |
| 🐰 **Chạy Đua Cùng Thỏ** | Chạy tại chỗ, nhấc gối cao để về đích trước Thỏ | Đếm bước khi chân co đổi bên |

Có thêm: **chọn trò bằng tay** (đưa tay vào ô và giữ yên, kiểu Kinect), đếm ngược, chấm ⭐ 1–3 sao, lưu kỷ lục, âm thanh, đọc hướng dẫn tiếng Việt (nếu máy có giọng đọc tiếng Việt).

## Chạy game

Camera chỉ hoạt động trên `localhost` hoặc `https`, nên cần chạy một web server tĩnh:

```bash
python3 -m http.server 8000
# hoặc: npx serve .
```

Mở `http://localhost:8000`, bấm **📷 Bắt đầu chơi** và cho phép dùng camera.

- **Chạy offline (khuyến nghị cho lớp học):** chạy `./scripts/vendor.sh` một lần (cần `npm` và `curl`) để tải bộ nhận dạng về thư mục `vendor/`. Nếu không có `vendor/`, game tự tải từ CDN.
- **Chơi qua link (GitHub Pages):** https://hungpq01063ios.github.io/testproject/ — bật trong *Settings → Pages → Deploy from a branch*. Trên Pages, bộ nhận dạng được tải từ CDN (cần Internet).

### Mẹo đặt máy
- Đặt laptop/TV cách bé **2–3 m** để camera thấy cả người (các trò nhảy cần thấy cả cổ chân).
- Phòng đủ sáng, không đứng ngược sáng, dọn trống khu vực xung quanh.
- Các nút nhỏ ở góc phải dưới màn hình menu: bật/tắt âm thanh 🔊, giọng đọc 🗣️, khung xương 🦴. `Esc` để về menu.

## Chế độ thử (không camera)

Bấm **⌨️ Chế độ thử** hoặc mở `?sim=1`: một "người que" được điều khiển bằng chuột và bàn phím để thử game và chỉnh luật chơi.

| Phím | Hành động |
|---|---|
| Chuột (Shift + chuột) | Tay phải (tay trái); vẩy nhanh để ném đĩa |
| Space / ↓ | Nhảy / ngồi xổm |
| Q / E | Co chân trái / phải |
| R / M | Bật/tắt chạy tại chỗ / nhảy múa |
| 1–7 | Tư thế tay: buông, giơ, chữ T, chữ Y, ngôi sao, ôm đầu, siêu nhân |

## Cấu trúc mã

```
index.html, css/style.css
js/main.js        khung game: vòng lặp, menu, đếm ngược, kết quả, HUD
js/pose.js        nạp MediaPipe, làm mượt điểm khớp, quy đổi ra toạ độ màn hình
js/body.js        nhận dạng chuyển động: nhảy, cúi, co chân, mức vận động
js/sim.js         người que giả lập cho chế độ thử
js/audio.js       âm thanh tổng hợp (WebAudio) + giọng đọc
js/fx.js, ui.js   hiệu ứng, nút chọn bằng tay
js/games/*.js     mỗi trò là một module: { meta, create() → { update, draw, hud, stars } }
```

Muốn thêm trò mới: tạo file trong `js/games/`, rồi khai báo trong `js/games/index.js`.
Các ngưỡng nhận dạng (độ cao nhảy, độ co chân, tốc độ ném…) là hằng số ở đầu `body.js` và từng file game. Có thể chỉnh lại sau khi cho bé chơi thử.
