# Cầu Vàng · Bà Nà Hills · Phiên bản 3

[**Mở Cầu Vàng 3D trên GitHub Pages**](https://severlukacu-dotcom.github.io/Cau-Vang-Ba-Na/) · [Tải HTML ngoại tuyến](https://github.com/severlukacu-dotcom/Cau-Vang-Ba-Na/raw/refs/heads/gh-pages/index.html)

![Góc nhìn người đi bộ và joystick](qa/frames/walk-landscape.jpg)

[Ảnh dọc trên điện thoại](qa/frames/walk-portrait.jpg) · [Xem 16 phối cảnh](qa/overview.jpg)

## Đi bộ trên iPhone

Chạm **Đi bộ** ở cuối màn hình. Kéo cần tròn bên trái để di chuyển và vuốt trên cảnh bằng tay phải để nhìn quanh. Hai ngón có thể thao tác cùng lúc. Đẩy cần thẳng lên khi nhìn dọc cầu để tự men theo đường cong. Thả cần để dừng.

- **Mũi tên la bàn** chỉnh hướng nhìn về phía đầu cầu gần hướng bạn đang nhìn nhất. Vuốt quay lại rồi chạm la bàn để đi theo chiều ngược lại.
- **Dấu »** chuyển giữa 1,68 m/s và 3,35 m/s. Đẩy cần nhẹ để đi chậm hơn.
- **Thoát** quay về góc xem trước đó. Chọn **Trên cầu** khi muốn quan sát từ cao hơn và chụm hai ngón để thu phóng.
- Trên máy tính nhấn **5** để vào hoặc thoát, dùng **WASD** hoặc các phím mũi tên để đi. Giữ **Shift** để đi nhanh. Kéo chuột để nhìn, nhấn **R** để về vị trí ban đầu hoặc **Esc** để thoát.

## Mô hình

Mô hình Three.js tương tác của Cầu Vàng ở Đà Nẵng. Một đơn vị trong cảnh bằng một mét. Theo [thông số Sun World công bố](https://sunworld.vn/banahills/tin-tuc-sunworld/cau-vang-xay-dung-nam-naohtml), chiều dài dọc tim cầu là 150 m, tổng bề rộng 5 m với lối đi 3 m và hai dải hoa rộng 1 m mỗi bên. Cầu có 8 nhịp, 7 trụ và 2 mố. Tỷ lệ 1:1 ở đây áp dụng cho các kích thước chính. Độ cong, hình dáng hai bàn tay, vị trí từng trụ, địa hình, công trình và đường cáp được ước lượng theo hình ảnh. Bản dựng không dùng số liệu khảo sát hoặc quét 3D.

## Điểm mới

- Mặt cầu gồm 960 tấm ván, lan can vàng, bồn hoa và hai bàn tay với bề mặt đá loang rêu. Mỗi bàn tay có 59.000 tam giác khi xem gần, 12.600 khi ở xa. Các khớp ngón tay, hình dáng ngón cái, nếp gấp, vân đá và nứt bề mặt được tạo bằng mã.
- 54 du khách đi theo hai chiều, quay đầu ở cuối cầu, có chuyển động tay chân và các kiểu trang phục, mũ, nón lá, ba lô. Khách chuyển hướng đầu, xoay vai và dịch sang bên khi đến gần bạn. Các nhân vật là mô hình cách điệu.
- 6.737 cây với nhiều dạng tán, màu lá và độ cao. Cây xa dùng hình tán lá ghép lớp, cây gần có thêm cành dạng khối.
- Khi kéo xoay hay thu phóng bằng tay trên điện thoại, cảnh dùng ít điểm ảnh hơn, đơn giản hóa mây và giảm hiệu ứng hậu kỳ. Độ nét phục hồi sau khi ngừng thao tác. Bộ dựng cũng giảm chi tiết ở xa và gộp các đối tượng lặp lại như chim và cabin.

## Cách mở

Mở **dist-wall/index.html** bằng trình duyệt có WebGL 2 và hỗ trợ render vào texture half-float. Toàn bộ mô hình, chương trình, font và âm thanh đều nằm trong tệp. Không cần cài Node.js để xem. Tệp index.html ở thư mục gốc là đầu vào của Vite dành cho người sửa mã.

Trên iPhone, hãy dùng trình duyệt hoặc ứng dụng có chế độ chạy HTML và JavaScript. Nếu ứng dụng Tệp chỉ hiện bản xem trước, bạn có thể dùng chức năng Preview của trình soạn thảo web hoặc đặt **dist-wall/index.html** lên một máy chủ tĩnh của mình. Không cần gửi thêm các thư mục khác khi dùng bản dựng.

## Điều khiển khi xem toàn cảnh

| Thao tác | Kết quả |
| --- | --- |
| Kéo một ngón trên phong cảnh hoặc rê chuột khi giữ nút trái | Xoay ngang và đổi độ cao |
| Chụm hai ngón hoặc kéo thanh bên phải xuống | Lùi xa dần về phía toàn cảnh |
| Mở hai ngón hoặc kéo thanh bên phải lên | Tiến gần |
| Nút cộng, trừ hoặc con lăn | Thu phóng theo từng bước |
| Chạm hai lần, nhấn nút mũi tên cong hoặc phím R | Khôi phục góc đã chọn |
| Chạm một lần vào cảnh hoặc nhấn H | Ẩn hoặc hiện giao diện |
| 1, 2, 3, 4 | Toàn cảnh, Trên cầu, Bàn tay, Trên cao |
| M, Shift + 3 hoặc nhấn 3 lần nữa khi đang ở Bàn tay | Đổi giữa Hoàng hôn, Nắng mai, Đêm sao, Sương núi |
| T | Bay tự động qua bốn góc. Xoay hoặc thu phóng để dừng |
| A hoặc nút loa | Bật hoặc tắt nhạc và gió |
| Space hoặc Thả đèn trời | Đèn bay lên trong chín giây, có tiếng chuông nếu âm thanh đang bật |
| Nút máy ảnh | Lưu ảnh JPEG của khung hình 3D, không kèm giao diện |
| F hoặc nút bốn góc | Toàn màn hình. Nếu trình duyệt không hỗ trợ, ẩn giao diện |
| Esc | Hiện giao diện và dừng bay |

Thanh thu phóng dùng thang logarit. Khoảng lùi tối đa là 320 m. Điểm gần nhất tùy theo góc nhìn. Khi lùi xa, camera nâng dần để ngọn đồi không che mất cầu. Chọn Trên cầu nếu muốn xem gần mặt gỗ và hoa. Ở màn hình dọc, bố cục và vị trí camera được chọn riêng.

## GitHub Pages

Nhánh `main` chứa dự án và bản đã đóng gói ở `dist-wall/index.html`. Nhánh `gh-pages` chứa bản xuất bản ở đường dẫn gốc. Khi cập nhật, dựng lại dự án và chép bản HTML mới sang gốc nhánh `gh-pages`. Hai nhánh không tự đồng bộ.

## Sửa mã và đóng gói

Cài Node.js 22 trở lên và npm, rồi chạy trong thư mục dự án.

```sh
npm ci
npm run dev
npm run build:wall
```

Bước cài thư viện cần quyền truy cập kho npm hoặc cache phù hợp. Bản HTML đã đóng gói chạy ngoại tuyến.

- `src/entry.ts` kiểm tra WebGL 2. Nếu không hỗ trợ, trang hiển thị ảnh xem trước và nút thử lại.
- `src/walk.ts` xử lý cần điều khiển, vuốt nhìn, hành lang di chuyển theo cung cầu và đầu vào bàn phím.
- `src/main.ts` xử lý camera, thao tác đa điểm, chuyển cảnh, tự động hạ số điểm ảnh khi thiết bị chậm và các hàm kiểm thử.
- `src/visitors.ts` điều khiển quỹ đạo, tư thế, hoạt ảnh và mức chi tiết của khách tham quan.
- `tools/forest.py` tạo bảng hình tán cây `src/assets/canopy.webp` có sẵn. Chạy `python -m pip install -r tools/requirements.txt` rồi `python tools/forest.py` nếu muốn tạo lại.
- `src/bridge.ts` tạo mặt cầu theo cung tròn, lan can, trụ, hoa và ghép hai bản đối xứng của mô hình bàn tay.
- `tools/sculpt.py` tạo lòng bàn tay, các đốt ngón, khối cổ tay và màu loang bằng trường khoảng cách, marching cubes và giản lược lưới. `src/assets/sculpture.bin` được tạo sẵn. Chỉ cần cài các gói trong `tools/requirements.txt` và chạy `python tools/sculpt.py` nếu chỉnh hình dáng tay.
- `src/valley.ts`, `src/village.ts`, `src/life.ts` dựng rừng, núi, công trình, cáp treo, 22 chim và các hạt sáng gồm 140 đèn trời.
- `src/art.ts` tạo bản đồ vật liệu bằng Canvas2D. `src/atmosphere.ts` xử lý màu trời, sao, mặt trời, mây thể tích theo chiều sâu, ACES, FXAA và bloom. PCFShadowMap dùng bóng tĩnh cho công trình. Các render target của EffectComposer không bật MSAA.
- `src/audio.ts` dùng Web Audio để trộn hai đoạn âm thanh gốc nhúng sẵn, gió tổng hợp từ nhiễu lọc, hiệu ứng chuông và giới hạn đỉnh. Nhạc và chuông kế thừa từ dự án trước. Âm thanh mặc định tắt.
- Font Cormorant Garamond, DM Sans và Three.js có giấy phép tương ứng trong `licenses/`.

## Kiểm thử

```sh
npm run qa
npm run qa:touch
npm run qa:walk
node qa/fallback.mjs
```

Đặt biến môi trường CHROME_PATH nếu Chromium dùng đường dẫn khác. Trên macOS, dùng `npm run qa:metal` để chọn Google Chrome ở /Applications và kiểm tra chuỗi nhận diện GPU Metal. Trên Linux, bài thử dùng ANGLE SwiftShader. Chế độ mô phỏng cảm ứng trong Chromium không xác nhận tốc độ hay khả năng tương thích của phần cứng iPhone.

[Báo cáo đồ họa](qa/report.json) · [Cảm ứng](qa/touch.json) · [Đi bộ](qa/walk.json)

Ảnh tổng hợp **qa/overview.jpg** gồm bốn hàng ánh sáng và bốn cột góc nhìn. Báo cáo **qa/walk.json** ghi kết quả điều khiển đa điểm khi đi bộ và xoay màn hình. Báo cáo **qa/report.json** ghi thông số trình duyệt, kích thước, âm thanh, yêu cầu mạng và lỗi. **qa/touch.json** ghi khoảng cách sau cử chỉ, kiểm tra giao diện dọc 390 × 844 và tải ảnh.

Thêm `?qa` vào URL để bắt đầu ở trạng thái dừng. Các hàm dưới đây chạy trong console của trang.

```js
window.__setDioramaState({camera: 'hero', atmosphere: 'sunset', paused: true, time: 0, hud: true})
window.__setDioramaState({camera: 'hands', atmosphere: 'night', zoom: 1.15, ritual: true})
window.__setDioramaState({walk:{s:-33, v:0, yaw:0, pitch:-0.065}, atmosphere:'day'})
window.__advanceSimulation(1.5)
window.__setCameraPose({position: [-53,13,42], target: [-10,1.5,2], fov: 42})
window.__getDioramaMetrics()
window.__setDioramaState({camera: 'walk', atmosphere: 'day', paused: false, ritual: false})
```

Các góc nhìn nhận `hero`, `walk`, `hands`, `aerial`, `firstPerson`. Trong chế độ đi bộ, s là số mét theo tim cầu tính từ giữa cầu, v là độ lệch ngang theo mét, yaw và pitch tính theo radian. Bầu trời nhận `sunset`, `day`, `night`, `mist`. Thời gian tính theo giây.

Đã kiểm tra trực tiếp từ tệp HTML bằng Chromium trên Linux với ANGLE SwiftShader, ở 1440 × 810 và mô phỏng cảm ứng 390 × 844 và 844 × 390 với DPR 3. Chưa đo trên iPhone thật hoặc Chrome Metal của macOS.
