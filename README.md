# STEEL STORM

Game bắn xe tăng 3D góc nhìn thứ ba, chơi đơn, sinh tồn qua từng làn sóng địch. Toàn bộ mô hình, texture và âm thanh đều được sinh procedural — không cần file asset, không cần bước build.

- Engine: **Three.js r160** (ES Modules + import map)
- Ngôn ngữ: JavaScript thuần, HTML, CSS
- Đồ họa: PBR, IBL, bóng đổ, mô hình xe tăng bo góc, xích mắt xích chuyển động
- Âm thanh: Web Audio API tổng hợp (không dùng file mp3/wav)

---

## 1. Yêu cầu

| Thành phần | Yêu cầu |
| --- | --- |
| Trình duyệt | Chrome / Edge / Firefox bản mới, hỗ trợ **WebGL2** |
| Mạng | Có internet khi chạy (Three.js lấy từ unpkg, font từ Google Fonts) |
| Server tĩnh | Python 3 hoặc Node.js (không mở trực tiếp `index.html`) |

> Không mở file bằng `file:///...` — ES Modules và import map sẽ bị trình duyệt chặn vì CORS.

---

## 2. Chạy game

### Cách 1 — Python (khuyến nghị)

```powershell
cd c:\Users\PC\Documents\trae_projects\TestTH
python -m http.server 5173
```

Mở trình duyệt: **http://localhost:5173**

### Cách 2 — Node.js

```powershell
npx serve . -l 5173
```

### Cách 3 — VS Code Live Server

Chuột phải `index.html` → **Open with Live Server**.

---

## 3. Điều khiển

| Phím | Chức năng |
| --- | --- |
| `W` `A` `S` `D` / phím mũi tên | Di chuyển thân xe (A/D xoay thân) |
| Chuột | Xoay tháp pháo và ngắm theo con trỏ |
| Chuột trái / `Space` | Khai hỏa (giữ để bắn liên tục) |
| `P` / `Esc` | Tạm dừng / tiếp tục |
| `M` | Bật / tắt âm thanh |
| `Enter` | Bắt đầu ở menu, tái xuất khi thua |

---

## 4. Luật chơi

- Làn sóng 1 có **2 xe địch**, mỗi làn tăng thêm 1, tối đa **8 xe/làn** (`js/main.js:197-202`).
- Hạ 1 xe địch: **+100 điểm**; không có điểm theo thời gian.
- Hết địch: hồi **+15 giáp**, chờ 2,8 giây rồi sang làn mới (`js/main.js:204-215`).
- Xe địch có 60 máu; đạn người chơi gây 34 sát thương (2 phát hạ 1 xe).
- Người chơi có 100 giáp; đạn địch gây 7 sát thương, có tản mát nên có thể né.
- Bị hạ giáp → màn hình thất bại, hiển thị điểm và làn sóng đạt được, có thể tái xuất.

---

## 5. Cấu trúc dự án

```text
TestTH/
├── index.html          # Khung trang, HUD, các overlay menu/pause/game over, import map
├── style.css           # Toàn bộ giao diện HUD, crosshair, banner, overlay
└── js/
    ├── main.js         # Vòng lặp game, state, input, camera, wave, callback va chạm
    ├── tank.js         # Mô hình xe tăng, texture sơn, vật lý, AI địch
    ├── world.js        # Môi trường IBL, bầu trời, mặt đất, chướng ngại vật, núi, cỏ
    ├── bullets.js      # Pool đạn, di chuyển, phát hiện va chạm đạn – xe/địa hình
    ├── effects.js      # Particle pool: nổ, khói, sóng xung kích, muzzle flash, đèn flash
    └── audio.js        # Tổng hợp âm thanh bắn / nổ / trúng đạn bằng Web Audio
```

### Luồng dữ liệu chính

```text
Input (chuột/phím)
   → main.js (aim point, controls)
   → PlayerTank.update() / EnemyTank.update()   (tank.js)
   → BulletSystem.spawn()                        (main.js gọi)
   → BulletSystem.update()                       (bullets.js)
   → callbacks onHitTank / onImpact              (main.js)
   → Effects + Audio + HUD + điểm số
```

---

## 6. Tùy chỉnh nhanh

| Nội dung | File | Vị trí / cách sửa |
| --- | --- | --- |
| Tốc độ, tăng tốc, tốc độ xoay xe người chơi | `js/tank.js` | Constructor `PlayerTank`, `maxSpeed`, `turnRate`, `accel` |
| Máu / sát thương / nhịp bắn khi khai hỏa | `js/tank.js` | `PlayerTank`: `maxHealth`, `damage`, `fireDelay` |
| Máu / sát thương / nhịp bắn / tầm bắn địch | `js/tank.js` | Constructor `EnemyTank` |
| Số địch mỗi làn | `js/main.js` | `nextWave()` |
| Hồi máu giữa các làn | `js/main.js` | `updateWaves()` |
| Bảng màu xe địch | `js/main.js` | `ENEMY_PALETTES` |
| Màu xe người chơi | `js/tank.js` | `PlayerTank` → `hullColor`, `turretColor` |
| FOV, phơi sáng, tone mapping | `js/main.js` | `PerspectiveCamera`, `toneMappingExposure` |
| Vị trí camera sau xe | `js/main.js` | `resetCamera()` và `updateCamera()` (offset `0, 8.2, -13.2`) |
| Số particle tối đa | `js/effects.js` | `MAX_PARTICLES` |
| Sương mù, hướng nắng, mật độ chướng ngại vật | `js/world.js` | `createWorld()` |

> Nếu giảm sát thương địch, nên giữ `fireDelay` ≥ 2,5 giây để người chơi mới có thời gian phản ứng.

---

## 7. Hiệu năng

Thiết kế hiện tại tối ưu ở mức vừa phải:

- Đạn và particle dùng **pool**, không cấp phát mỗi phát bắn.
- Xích dùng **InstancedMesh** (26 mắt xích/bên), cập nhật ma trận khi xe di chuyển.
- Geometry và material dùng chung giữa các xe; texture sơn cache theo mã màu.
- `devicePixelRatio` giới hạn 2, shadow map 2048, `dt` giới hạn 0.05 giây.

Lưu ý: mỗi xe tăng có khoảng **130 mesh** (đo trên trình duyệt). Khi có 8 xe địch, tổng mesh + shadow pass khá lớn. Nếu FPS thấp:

1. Giảm `renderer.setPixelRatio(...)` xuống 1–1.5 trong `js/main.js`.
2. Tắt `castShadow` cho các chi tiết nhỏ trong `js/tank.js`.
3. Giảm số địch tối đa trong `nextWave()`.
4. Giảm `MAX_PARTICLES` trong `js/effects.js`.

---

## 8. Kiểm thử đã thực hiện

- Chạy trên Chrome/Edge với WebGL2, canvas ~1774×1248.
- Kiểm tra bằng trình duyệt tự động: menu → bắt đầu → di chuyển → bắn → trúng đạn → game over → tái xuất.
- Console **0 lỗi JavaScript** trong toàn bộ phiên.
- Xác nhận logic: `wheelSpin` tăng đúng `speed * dt / 0.33`; ma trận mắt xích cập nhật khi di chuyển.
- Đo độ khó khi đứng yên: giáp 100 → 93 sau ~6 giây, 100 → 51 sau ~12 giây; đứng yên hoàn toàn 20–25 giây sẽ bị hạ.

Muốn test lại nhanh, mở DevTools → Console và chơi thử một làn sóng.

---

## 9. Xử lý sự cố

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
| --- | --- | --- |
| Màn hình đen, HUD vẫn hiện | Không tải được Three.js từ CDN | Kiểm tra mạng, mở DevTools → Network xem `three.module.js` |
| `Failed to resolve module specifier "three"` | Mở file trực tiếp hoặc import map bị lỗi | Chạy qua HTTP server, kiểm tra import map trong `index.html` |
| `Failed to fetch RoundedBoxGeometry` | Không tải được addon từ unpkg | Kiểm tra mạng; hoặc chuyển sang dùng `BoxGeometry` |
| Không có tiếng | Trình duyệt chặn AudioContext trước khi có tương tác | Click vào trang hoặc bấm nút bắt đầu; nhấn `M` để kiểm tra mute |
| Font hiển thị mặc định | Google Fonts bị chặn | Không ảnh hưởng gameplay, chỉ ảnh hưởng thẩm mỹ |
| Port 5173 đã dùng | Server khác đang chạy | Đổi sang `python -m http.server 5174` |
| FPS thấp | Nhiều xe tăng + bóng đổ | Xem mục 7 (hiệu năng) |

---

## 10. Triển khai

Đây là site tĩnh, có thể deploy trực tiếp lên GitHub Pages / Netlify / Vercel / Cloudflare Pages:

1. Push toàn bộ thư mục lên repo.
2. Chọn chế độ **static site**, không cần build command.
3. Root là thư mục chứa `index.html`.

Khuyến nghị khi phát hành thật:

- Vendor Three.js về thư mục `libs/` và đổi import map sang đường dẫn nội bộ để chạy offline.
- Ghim version Three.js (đang là `0.160.0`).
- Thêm file `LICENSE` và `.gitignore` nếu repo công khai.

---

## 11. Hướng phát triển

- Thêm high-score lưu bằng `localStorage`.
- Thêm nhiều loại xe địch (xe nhẹ nhanh, pháo tự hành, xe bọc thép hạng nặng).
- Nâng/hạ nòng pháo theo khoảng cách ngắm, đạn có đường đạn cong nhẹ.
- Hỗ trợ touch và gamepad.
- Mini-map, kill feed, âm thanh động cơ.
- Tách cấu hình gameplay ra file `config.js` để tinh chỉnh không cần sửa logic.

---

## 12. Giấy phép

Repo hiện **chưa có giấy phép**. Nếu muốn công khai, cân nhắc thêm MIT License và ghi công các thư viện bên thứ ba (Three.js — MIT).
