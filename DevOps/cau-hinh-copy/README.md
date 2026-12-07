# Bản sao cấu hình .github và .vscode

Công cụ chép file lên máy không được phép ghi vào thư mục `.github` và `.vscode`, nên hai thư mục đó nằm ở đây.
Chạy một lần ở thư mục gốc dự án (PowerShell):

```powershell
Copy-Item -Recurse DevOps\cau-hinh-copy\github .github
Copy-Item -Recurse DevOps\cau-hinh-copy\vscode .vscode
Copy-Item FE\.env.example FE\.env
```

(Không có `FE/.env` FE vẫn chạy mock — mặc định `VITE_USE_MOCK=true`.)
