# 🤸 Bé Vận Động Vui

Game vận động cho trẻ em chơi bằng **camera nhận dạng cơ thể**: không cần tay cầm, chỉ cần nhảy, vươn tay, chạy tại chỗ.
Chạy hoàn toàn trên trình duyệt. Hình ảnh camera **được xử lý ngay trên máy**, không gửi đi đâu cả. Nhận dạng tư thế dùng MediaPipe Pose Landmarker (33 điểm khớp).

## 8 trò chơi

| Trò | Vận động | 2 người |
|---|---|---|
| 🦊 **Cáo Nhỏ Phiêu Lưu** *(mới)* | Game đi cảnh 3 màn (Đồng Cỏ → Rừng Cổ Thụ → Núi Tuyết): **chạy tại chỗ** để Cáo chạy, **bật nhảy** (hoặc giơ 2 tay) qua hố, thùng gỗ, bụi gai, **ngồi xổm** né dơi, **vung tay** ném sao ✨ hạ ốc sên. Nhặt trái cây, cờ 🚩 lưu điểm | – |
| 🎈 **Bóng Bay Lung Linh** | Bóng hiện **quanh người chơi**, ở chỗ phải vươn tay mới tới. Bóng ⚽ sát đất phải **co chân đá** mới trúng. Tránh mây sấm ⛈️ | ✅ Thi đấu: mỗi bạn đập bóng có viền màu của mình |
| 🐸 **Nhảy Lò Cò** | Ô đơn nhảy 1 chân, ô đôi nhảy 2 chân, lên tới ô 10 rồi quay về | – |
| 🥏 **Ném Đĩa Bay** | Vung tay thật nhanh để ném đĩa trúng bia, chim, sao | – |
| 🚦 **Đèn Xanh – Đèn Đỏ** | Đèn xanh nhảy múa theo nhạc, đèn đỏ đứng im như tượng | ✅ Thi đấu: ai đứng im giỏi hơn |
| 🤖 **Bắt Chước Tư Thế** | 3 dáng khởi động, sau đó 5 **dáng khó** kết hợp tay và chân (máy bay một chân, chạm gối chéo, người máy dạng chân…) | ✅ **Tạo dáng đôi** (hợp tác): đập tay trên cao, nắm tay dang rộng, cầu vồng, bạn lên – mình xuống… |
| 🪵 **Vượt Chướng Ngại** | Khúc gỗ lăn tới thì nhảy, chim bay tới thì ngồi xổm | – |
| 🐰 **Chạy Đua Cùng Thỏ** | Chạy tại chỗ, nhấc gối cao để về đích trước Thỏ | ✅ Hai bạn đua nhau (và đua với Thỏ) |

Có thêm: **chọn trò bằng tay** (đưa tay vào ô và giữ yên, kiểu Kinect), đếm ngược, chấm ⭐ 1–3 sao, lưu kỷ lục riêng cho 1 người và 2 người, âm thanh, đọc hướng dẫn tiếng Việt (nếu máy có giọng đọc tiếng Việt).

### Nhiều bạn trong khung hình
- Máy nhận dạng tới 4 người cùng lúc.
- **Chế độ 1 người:** máy khoá vào bạn đang chơi (bạn đứng giữa, gần camera nhất). Bạn khác chạy ngang hay nhảy chen vào cũng không bị nhầm.
- **Chế độ 2 người** (bấm nút 👤/👥 ở menu): một bạn đứng nửa trái (🔵), một bạn đứng nửa phải (🟠). Hai bạn đổi chỗ cho nhau thì máy vẫn giữ đúng màu.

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
- Đứng cách máy khoảng **1,5–2 m**: chỉ cần camera thấy **từ đầu tới đầu gối**, không bắt buộc thấy bàn chân. Game hiện trọn khung hình camera, không cắt mép.
- Phòng đủ sáng, không đứng ngược sáng, dọn trống khu vực xung quanh.
- Các nút nhỏ ở menu (chế độ 1 người: giữa phía trên, ngay dưới tiêu đề; 2 người: giữa phía dưới): chọn 1/2 người, bật/tắt âm thanh 🔊, giọng đọc 🗣️, khung xương 🦴. `Esc` để về menu.

## Chế độ thử (không camera)

Bấm **⌨️ Chế độ thử** hoặc mở `?sim=1`: một "người que" được điều khiển bằng chuột và bàn phím để thử game và chỉnh luật chơi.

| Phím | Hành động |
|---|---|
| Chuột (Shift + chuột) | Tay phải (tay trái); vẩy nhanh để ném đĩa |
| Space / ↓ | Nhảy / ngồi xổm |
| Q / E | Co chân trái / phải |
| R / M | Bật/tắt chạy tại chỗ / nhảy múa |
| 1–9, 0, H, J | Tư thế tay: buông, giơ, chữ T, chữ Y, ngôi sao, ôm đầu, siêu nhân, người máy, đập tay, chạm gối, nắm tay bạn, cầu vồng |
| Z / X | Dạng chân / chạm gối chéo |
| I | Thêm/bớt một "bạn chen vào" để thử chế độ khoá người chơi |
| `?sim=1&p=2` | Thử chế độ 2 người (người thứ hai làm động tác đối xứng) |

## Cấu trúc mã

```
index.html, css/style.css
js/main.js        khung game: vòng lặp, menu, đếm ngược, kết quả, HUD
js/pose.js        nạp MediaPipe, làm mượt điểm khớp, quy đổi ra toạ độ màn hình
js/players.js     chọn người chơi khi nhiều người trong hình, chia trái/phải khi chơi 2 người
js/body.js        nhận dạng chuyển động: nhảy, cúi, co chân, mức vận động
js/sim.js         người que giả lập cho chế độ thử
js/audio.js       âm thanh tổng hợp (WebAudio) + giọng đọc
js/fx.js, ui.js   hiệu ứng, nút chọn bằng tay
js/games/*.js     mỗi trò là một module: { meta, players: [1, 2], create(n) → { update, draw, hud, stars } }
```

### Cáo Nhỏ Phiêu Lưu – thiết kế cho bé
- Cáo **tự dừng** trước hố, bụi gai và khi dơi bay tới, chờ bé làm đúng động tác (không bị rơi oan).
- Nhắc bằng chữ + giọng đọc: "Nhảy lên!", "Cúi xuống!", "Chạy tại chỗ để đi tiếp!".
- 3 tim ❤️; rơi hố thì quay lại cờ 🚩 gần nhất. Game vẽ toàn màn hình, có khung camera nhỏ ở góc để bé thấy mình.
- Nhân vật, màn chơi và hình vẽ là sáng tác riêng (không dùng nhân vật/hình ảnh của game khác).

Muốn thêm trò mới: tạo file trong `js/games/`, rồi khai báo trong `js/games/index.js`.
Các ngưỡng nhận dạng (độ cao nhảy, độ co chân, tốc độ ném…) là hằng số ở đầu `body.js` và từng file game. Có thể chỉnh lại sau khi cho bé chơi thử.
