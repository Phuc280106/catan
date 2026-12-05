# 🏝️ Catan Online

Phiên bản board game **Catan** chơi Online qua mạng LAN hoặc Internet, xây dựng bằng **React + Vite** (Client) và **Node.js + Socket.IO** (Server), hỗ trợ thêm **Bot AI**.

---

## 1. Cài đặt lần đầu (nếu chưa cài `node_modules`)

Mở PowerShell tại `D:\catan` và chạy:

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

---

## 2. Khởi động Server & Client

### Cách 1: Chạy 1 lệnh (Khuyên dùng)
Tại `D:\catan`, chạy:

```powershell
npm run dev
```

Hoặc mở trực tiếp file `start.bat` trong thư mục `D:\catan`.

Sau khi chạy xong:
- **Client (Giao diện web):** `http://localhost:5173`
- **Server (Socket.IO):** `http://localhost:3001`

### Cách 2: Chạy riêng 2 cửa sổ terminal
- **Terminal 1 (Server):**
  ```powershell
  cd D:\catan\server
  npm run dev
  ```
- **Terminal 2 (Client):**
  ```powershell
  cd D:\catan\client
  npm run dev
  ```

---

## 3. Cho bạn bè vào chơi cùng

### A. Chơi chung Wi-Fi / mạng LAN
1. Chạy `npm run dev` tại `D:\catan`.
2. Xem dòng `Network: http://192.168.x.x:5173` hiện trên terminal.
3. Gửi link đó cho bạn bè (dùng chung Wi-Fi) → nhập tên → nhập **mã phòng 5 ký tự** để vào phòng.

### B. Chơi khác Wi-Fi (qua Internet bằng Cloudflare Tunnel)
1. Đảm bảo game đang chạy (`npm run dev` tại `D:\catan`).
2. Mở thêm **1 cửa sổ PowerShell mới** và chạy:
   ```powershell
   & "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:5173
   ```
   *(Hoặc nếu đã có `cloudflared` trong PATH thì chỉ cần `cloudflared tunnel --url http://localhost:5173`.)*
3. Copy đường link `https://xxxx.trycloudflare.com` hiện ra trên màn hình và gửi cho bạn bè ở bất kỳ đâu.
4. Giữ cả 2 cửa sổ (game + `cloudflared`) mở trong suốt lúc chơi. Khi chơi xong, bấm `Ctrl + C` để tắt.

---

## 4. Deploy lên mạng (Render / Railway — chạy 24/7 không cần bật máy)

Project đã được cấu hình chạy chung **1 service duy nhất** (Express phục vụ cả `client/dist` lẫn Socket.IO).

1. Đẩy thư mục `D:\catan` lên **GitHub** (đã có sẵn `.gitignore`).
2. Vào **[Render.com](https://render.com)** (miễn phí) → **New +** → **Web Service** → chọn repo GitHub của bạn:
   - **Environment:** `Node`
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
3. Bấm **Create Web Service** → đợi ~1–2 phút là có link `https://ten-app.onrender.com` dùng vĩnh viễn!

---

## 5. Cấu trúc thư mục

```text
D:\catan
├── server/          # Game server (Express + Socket.IO + AI Bot + Luật Catan)
├── client/          # Giao diện React + Vite (SVG HexBoard, âm thanh, mobile HUD)
├── start.bat        # Script bật nhanh cả Server & Client trên Windows
└── package.json     # Lệnh npm run dev chạy song song Server & Client
```
