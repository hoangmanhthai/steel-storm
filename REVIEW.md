# Code Review — STEEL STORM

- **Ngày review:** 2026-12-13
- **Phạm vi:** toàn bộ mã nguồn game 3D xe tăng (`index.html`, `style.css`, `js/*.js`)
- **Trạng thái:** bản demo chạy ổn định, đã kiểm thử trên trình duyệt thật

---

## 1. Phương pháp review

1. Đọc toàn bộ mã nguồn theo từng module và lần theo luồng dữ liệu input → cập nhật → va chạm → hiệu ứng → HUD.
2. Chạy game qua HTTP server, chơi thử bằng trình duyệt tự động 3 vòng (menu → chơi → bắn → game over → tái xuất).
3. Theo dõi console, network và các thông số runtime (số mesh, ma trận xích, tốc độ bánh xe).
4. Đối chiếu với mục tiêu: game bắn xe tăng 3D chơi đơn, đồ họa thực tế, ổn định.

---

## 2. Kiến trúc tổng quan

```text
index.html ── style.css            (khung UI, HUD, overlay, import map)
     │
     └── js/main.js                (orchestrator)
            ├── state máy trạng thái: menu / playing / paused / gameover
            ├── input: bàn phím, chuột, raycast mặt đất để ngắm
            ├── camera: bám tháp pháo, damping, shake
            ├── wave + spawn quái
            └── callback va chạm đạn → effects/audio/score/HUD
     ├── js/tank.js                (mô hình + vật lý + AI)
     ├── js/world.js               (IBL, ánh sáng, địa hình, vật cản, cảnh nền)
     ├── js/bullets.js             (pool đạn + va chạm)
     ├── js/effects.js             (particle pool + sóng xung kích + đèn flash)
     └── js/audio.js               (tổng hợp âm thanh Web Audio)
```

**Đánh giá:** phân tách trách nhiệm rõ ràng, `main.js` chỉ điều phối, các module còn lại gần như độc lập. Đây là cấu trúc phù hợp cho một game nhỏ, dễ mở rộng.

### Điểm mạnh

- **Không phụ thuộc asset:** texture sơn camo, đất, khói, đạn đều sinh bằng canvas/shader; âm thanh tổng hợp bằng Web Audio.
- **Tối ưu hợp lý:** pool đạn (`js/bullets.js`), pool particle 900 phần tử (`js/effects.js:3`), InstancedMesh cho mắt xích, geometry/material dùng chung, texture sơn cache theo màu.
- **Vòng lặp game an toàn:** `dt` bị giới hạn 0.05 giây (`js/main.js:608`), camera damping theo hàm mũ, raycast chỉ trên mặt phẳng đất.
- **Gameplay đầy đủ:** máy trạng thái menu/pause/game over, wave tăng dần, hồi giáp, điểm số, hitmarker, shake camera, mute, pause bằng bàn phím.
- **Đồ họa nâng cao:** IBL sinh từ env scene procedural (`js/world.js:137-162`), PBR + bump/roughness map, mô hình bo góc, xích chuyển động thật, bóng tiếp xúc dưới gầm.
- **Không lỗi console:** đã kiểm tra cả khi menu, vào trận, bắn, trúng đạn, game over và tái xuất.
- **UI/CSS chỉn chu:** HUD quân sự, responsive cơ bản, crosshair tùy biến, banner, vignette đỏ khi trúng đạn.

---

## 3. Phát hiện theo mức ưu tiên

### Bảng tóm tắt

| ID | Mức | Vị trí | Mô tả ngắn |
| --- | --- | --- | --- |
| P1-1 | Cao | `js/main.js:252-259`, `js/main.js:431` | Tái xuất nhanh bằng Enter có thể làm xe người chơi tàng hình |
| P1-2 | Cao | `js/main.js:555-568` | Không có va chạm giữa xe người chơi và xe địch |
| P1-3 | Cao | `js/bullets.js:129-144` | Va chạm đạn – chướng ngại vật chỉ test điểm cuối, có thể xuyên vật cản |
| P2-1 | Trung bình | `js/tank.js:505`, `js/tank.js:612-624`, `js/tank.js:764-769` | Rò rỉ geometry/material riêng của mỗi xe địch sau khi chết |
| P2-2 | Trung bình | `js/tank.js:879`, `js/tank.js:885` | Thanh máu địch xuyên qua đá/tường do `depthTest: false` |
| P2-3 | Trung bình | `js/tank.js:955-971` | Đẩy tách xe địch sau khi resolve vật cản → có thể bị đẩy vào vật cản |
| P2-4 | Trung bình | `js/tank.js:316-652` | ~130 mesh/xe, tổng draw call lớn khi đông địch |
| P2-5 | Trung bình | `js/main.js:510-523` | Tạm dừng làm HUD biến mất hoàn toàn |
| P2-6 | Thấp | `js/main.js:117-124`, `style.css` | Banner "âm thanh bật/tắt" bị overlay menu che |
| P3 | Thấp | nhiều nơi | Thiếu touch/gamepad, high score, test tự động, fallback WebGL |

---

### P1-1 — Xe người chơi có thể tàng hình khi tái xuất quá nhanh

**Bằng chứng:** `js/main.js:252-259`

```js
window.setTimeout(() => {
  player.group.visible = false;
  if (state.mode === 'gameover') { ... }
}, 900);
```

Trong khi đó, `Enter` ở trạng thái `gameover` gọi `restartGame()` ngay lập tức (`js/main.js:431`). Nếu người chơi bấm Enter trong khoảng 900 ms sau khi chết, `startGame()` đã đưa về trạng thái chơi và bật lại xe, nhưng timeout cũ vẫn chạy và đặt `visible = false`.

**Ảnh hưởng:** xe tàng hình nhưng vẫn bắn/di chuyển được — lỗi khó hiểu với người chơi.

**Đề xuất:** chỉ ẩn xe nếu vẫn đang ở gameover, hoặc lưu timeout ID và `clearTimeout` trong `startGame()`:

```js
window.setTimeout(() => {
  if (state.mode !== 'gameover') return;
  player.group.visible = false;
  finalScore.textContent = String(state.score);
  finalWave.textContent = String(state.wave);
  gameoverScreen.classList.remove('hidden');
}, 900);
```

---

### P1-2 — Thiếu va chạm giữa xe người chơi và xe địch

**Bằng chứng:** trong `update()` (`js/main.js:555-568`), `player.update()` chỉ xử lý vật cản tĩnh và biên sân; vòng lặp địch chỉ gọi `enemy.update()` với `allEnemies` (không truyền player vào logic tách xe).

**Ảnh hưởng:** người chơi có thể lái xuyên qua xe địch, và ngược lại khi địch áp sát. Điều này phá cảm giác "xe tăng nặng" và có thể gây khó hiểu khi bắn ở cự ly gần.

**Đề xuất:** sau khi cập nhật vị trí, tách cặp người chơi – địch theo hình tròn (bán kính cộng), sau đó gọi lại `resolveCollisions`. Có thể tái sử dụng logic tách xe địch đã có ở `js/tank.js:956-967`.

---

### P1-3 — Đạn có thể xuyên chướng ngại vật khi FPS thấp

**Bằng chứng:** `js/bullets.js:129-144` chỉ kiểm tra vị trí **cuối** của đạn so với hình tròn chướng ngại vật. Trong khi va chạm với xe tăng đã dùng kiểm tra đoạn thẳng (`_segmentHitsTank`, `js/bullets.js:167-177`).

`dt` bị giới hạn 0.05 giây, đạn người chơi bay 90 đơn vị/giây → mỗi bước tối đa 4.5 đơn vị. Thùng phuy có bán kính hiệu dụng ~0.95, nên ở 20–30 FPS đạn có thể "nhảy" qua thùng hoặc sượt mép đá mà không va chạm.

**Đề xuất:** dùng chính `distSqPointSegment` (đã có trong file) cho vật cản:

```js
const d2 = distSqPointSegment(
  o.x, Math.min(bullet.pos.y, o.height), o.z,
  this.prevPos.x, this.prevPos.y, this.prevPos.z,
  bullet.pos.x, bullet.pos.y, bullet.pos.z
);
if (d2 < (o.radius + 0.15) ** 2) { /* impact */ }
```

---

### P2-1 — Rò rỉ tài nguyên GPU của xe địch

**Bằng chứng:**

- Cáp kéo tạo geometry riêng cho từng xe: `js/tank.js:505` (`new THREE.TubeGeometry(...)`).
- Bóng tiếp xúc dùng geometry và material riêng: `js/tank.js:612-624` (`CircleGeometry`, `MeshBasicMaterial`).
- Trong khi `dispose()` chỉ hủy các material trong danh sách: `js/tank.js:764-769`.

**Ảnh hưởng:** mỗi xe địch chết đi để lại geometry + material trên GPU (không còn trong scene nhưng chưa bị `dispose`). Qua nhiều wave, bộ nhớ GPU tăng dần.

**Đề xuất:** đưa cable geometry và blob (geometry + material) ra khỏi hàm build để dùng chung, hoặc lưu các tài nguyên riêng vào `this.ownGeometries` và dispose khi xe chết.

---

### P2-2 — Thanh máu địch xuyên vật thể

**Bằng chứng:** `js/tank.js:879` và `js/tank.js:885` đặt `depthTest: false` cho sprite nền và sprite máu.

**Ảnh hưởng:** thanh máu luôn nổi lên trên đá, thùng hàng, thậm chí xuyên qua địa hình khi xe bị che khuất. Với game arcade có thể chấp nhận, nhưng không nhất quán với phần đồ họa thực tế.

**Đề xuất:** bật `depthTest` (mặc định) hoặc chỉ hiển thị thanh máu khi có line-of-sight.

---

### P2-3 — Tách xe địch sau khi đã resolve vật cản

**Bằng chứng:** `js/tank.js:955-971`: `resolveCollisions()` chạy trước, sau đó vòng lặp tách xe mới cộng dồn vị trí.

**Ảnh hưởng:** trong tình huống đông xe cạnh mỏm đá, lực tách có thể đẩy xe vào vật cản và gây rung/nhấp nhô.

**Đề xuất:** chạy `resolveCollisions()` thêm một lần sau vòng tách xe, hoặc gộp cả hai lực rồi resolve một lần.

---

### P2-4 — Chi phí render khá cao

**Đo trên trình duyệt:** mỗi xe tăng khoảng **129 mesh**, cộng 2 InstancedMesh xích (26 mắt xích/bên). Với 8 xe địch, tổng mesh có thể vượt 1.000, mỗi mesh còn được render thêm một lần cho shadow map.

**Ảnh hưởng:** máy yếu hoặc GPU tích hợp có thể tụt FPS ở wave cao.

**Đề xuất (theo thứ tự hiệu quả/chi phí):**

1. Merge các chi tiết tĩnh cùng material (thân, chi tiết nhỏ, ống xả, hộp đồ) thành ít mesh hơn bằng `BufferGeometryUtils.mergeGeometries`.
2. Lược bớt chi tiết cho địch ở xa (LOD): bản đầy đủ khi gần, bản đơn giản khi xa.
3. Chỉ cho thân/tháp/bánh/xích đổ bóng; tắt `castShadow` cho bu lông, cáp, kính tiềm vọng.
4. Hạ shadow map từ 2048 xuống 1024 trên thiết bị yếu.

---

### P2-5 — Tạm dừng làm mất toàn bộ HUD

**Bằng chứng:** `togglePause()` xóa class `playing` trên `body` (`js/main.js:510-523`); CSS chỉ hiện HUD khi `body.playing`.

**Ảnh hưởng:** khi mở bảng tạm dừng, người chơi không còn thấy giáp/làn sóng/điểm phía sau overlay. Không phải lỗi, nhưng giảm tính liên tục của UI.

**Đề xuất:** giữ HUD hiển thị (có thể giảm opacity) khi pause, hoặc dùng class riêng `paused` thay vì gỡ `playing`.

---

### P2-6 — Banner âm thanh bị overlay che

**Bằng chứng:** banner có `z-index: 15`, overlay menu có `z-index: 40`; `M` gọi `showBanner()` dù đang ở menu.

**Ảnh hưởng:** nhấn M ở menu không thấy phản hồi (dù âm thanh thực sự đổi trạng thái).

**Đề xuất:** khi ở menu, hiển thị trạng thái mute trong chính overlay hoặc bỏ qua phím M.

---

### P3 — Các cải thiện nhỏ

1. **Không hỗ trợ touch/gamepad** — game chỉ dùng bàn phím + chuột; trên tablet không chơi được.
2. **Không lưu high score** — nên thêm `localStorage` cho điểm cao nhất và làn sóng cao nhất.
3. **Không có test tự động** — nên thêm smoke test (Playwright/Puppeteer): mở trang, đợi canvas, bấm start, kiểm tra HUD, theo dõi lỗi console.
4. **Phụ thuộc CDN** — `three` và font tải từ internet; nên vendor thư viện về `libs/` khi phát hành.
5. **Không có fallback WebGL** — nếu trình duyệt không hỗ trợ, người dùng chỉ thấy màn hình đen; nên bắt lỗi khởi tạo renderer và hiển thị thông báo.
6. **`innerHTML` trong banner** — hiện chỉ dùng chuỗi nội bộ nên an toàn; nếu sau này nhận dữ liệu ngoài, hãy chuyển sang `textContent` + tạo phần tử.
7. **Ghi DOM mỗi frame** — `updateHUD()` cập nhật `style.background`, `textContent` liên tục; có thể cache giá trị trước khi ghi.
8. **Đạn bay phẳng, nòng không nâng/hạ** — đúng hướng arcade, nhưng nếu muốn "real" hơn có thể cho nòng cao/thấp theo khoảng cách ngắm và thêm đạn rơi nhẹ.
9. **AI địch chưa có trạng thái** — hiện chỉ truy đuổi + tránh vật cản; có thể thêm mai phục, bắn tỉa, lùi khi hết giáp.
10. **Không có `.gitignore` / `package.json`** — nếu public repo, nên thêm để chuẩn hóa môi trường và script chạy.

---

## 4. Kết quả kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Tải trang bằng HTTP server | PASS |
| Menu → bắt đầu trận | PASS |
| WebGL2 canvas render | PASS |
| Di chuyển WASD, xích và bánh quay | PASS (xác minh cả ma trận xích lẫn `wheelSpin`) |
| Bắn, trúng địch, điểm tăng | PASS |
| Địch bắn trả, giáp giảm, hiệu ứng trúng đạn | PASS |
| Game over + tái xuất | PASS |
| Console lỗi JavaScript | 0 lỗi qua các phiên kiểm thử |
| Độ khó khi đứng yên | 100 → 93 sau ~6 giây; 100 → 51 sau ~12 giây; chết nếu đứng yên 20–25 giây |

---

## 5. Đánh giá tổng hợp

| Tiêu chí | Điểm | Ghi chú |
| --- | --- | --- |
| Kiến trúc | 8.5/10 | Module hóa rõ, luồng dữ liệu dễ theo dõi |
| Chất lượng mã | 8/10 | Đặt tên tốt, chú thích vừa đủ; còn magic number rải rác |
| Hiệu năng | 6.5/10 | Pool/instancing tốt, nhưng mesh/xe nhiều, chưa có LOD/merge |
| Độ ổn định | 8/10 | Không crash, console sạch; còn bug tái xuất nhanh (P1-1) |
| UI/UX | 8.5/10 | HUD đẹp, phản hồi tốt; pause làm mất HUD |
| Kiểm thử | 5/10 | Chỉ kiểm thử thủ công/tự động qua trình duyệt, chưa có test trong repo |

**Tổng: ~7.5/10** — chất lượng tốt cho một demo/portfolio. Cần xử lý 3 lỗi P1 trước khi phát hành rộng rãi.

---

## 6. Việc nên làm tiếp (theo thứ tự)

- [ ] Sửa P1-1: chặn timeout ẩn xe khi đã tái xuất.
- [ ] Sửa P1-2: thêm va chạm người chơi ↔ xe địch.
- [ ] Sửa P1-3: kiểm tra va chạm đạn – vật cản bằng đoạn thẳng.
- [ ] Dispose tài nguyên riêng của xe (cable, blob) — P2-1.
- [ ] Cân nhắc bật `depthTest` cho thanh máu hoặc chỉ hiện khi thấy địch — P2-2.
- [ ] Merge geometry/LOD cho xe địch — P2-4.
- [ ] Thêm `.gitignore`, `LICENSE`, high-score, smoke test.
- [ ] Vendor Three.js để chạy offline.

---

## 7. Kết luận

Đây là một game 3D hoàn chỉnh về mặt trải nghiệm: có vòng lặp chơi rõ ràng, đồ họa procedural ấn tượng, âm thanh và hiệu ứng đầy đủ, không lỗi runtime trong các bài kiểm thử. Các vấn đề còn lại chủ yếu là edge case và tối ưu hiệu năng, không chặn việc demo. Nếu sửa 3 lỗi P1 và bổ sung test smoke, dự án đủ điều kiện để đưa vào portfolio hoặc phát hành bản chơi thử.
