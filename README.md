# Vương Quốc Phiêu Lưu — Multiplayer board game

## Chạy ứng dụng
- Node.js 18+
- `npm install`
- `npm start`
- Mở `http://localhost:3000`

## Chơi cùng nhau
Một người tạo phòng, gửi mã 6 ký tự cho 1–3 người còn lại. Khi có ít nhất 2 người, bắt đầu ván. Mỗi lượt người chơi gieo xúc xắc; máy chủ xử lý di chuyển và sự kiện, rồi đồng bộ trạng thái qua Socket.IO.

## Deploy
Build: `npm install`
Start: `npm start`
Port: `process.env.PORT` (mặc định 3000).

## Giới hạn bản thử nghiệm
Phòng và trạng thái ván lưu trong RAM; restart sẽ xóa phòng. Chưa có tài khoản, lưu ván, reconnect hoặc chat. Không dùng cho môi trường production có yêu cầu bảo mật cao.
