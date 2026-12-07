"""Chạy toàn bộ Vườn Xanh trên máy: MySQL (XAMPP) + BE (FastAPI :8000) + FE (Vite :5173).

Cách dùng:
    Bấm đúp run.bat (Windows)    hoặc   python run.py
        MySQL + BE + FE. Cửa hàng, giỏ, đặt hàng, tài khoản, đăng nhập gọi BE thật (MySQL); trang quản trị tạm dùng mock
    python run.py --real          mọi API gọi BE thật (khi BE đã làm xong)
    python run.py --fe            chỉ chạy FE với mock, không cần MySQL/BE

Lần đầu tự tạo BE/.venv, cài requirements, npm install, chạy migration và seed.
Biến môi trường: XAMPP_DIR (mặc định D:\\app\\xampp). Ctrl+C để dừng tất cả.
"""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import time
import webbrowser  
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BE = ROOT / "BE"
FE = ROOT / "FE"
WIN = os.name == "nt"
XAMPP = Path(os.environ.get("XAMPP_DIR", r"D:\app\xampp"))
VENV_PY = BE / ".venv" / ("Scripts/python.exe" if WIN else "bin/python")
FE_URL = "http://localhost:5173"

procs: list[subprocess.Popen] = []  # BE + FE, tắt khi thoát (MySQL để chạy tiếp)


def log(msg: str) -> None:
    print(f"[run] {msg}", flush=True)


def port_open(port: int) -> bool:
    # Vite nghe "localhost" có thể chỉ là ::1 (IPv6) → thử cả hai
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        with socket.socket(family) as s:
            s.settimeout(0.5)
            if s.connect_ex((host, port)) == 0:
                return True
    return False


def wait_port(port: int, seconds: int) -> bool:
    end = time.time() + seconds
    while time.time() < end:
        if port_open(port):
            return True
        time.sleep(0.5)
    return False


def run(cmd: list[str], cwd: Path) -> None:
    log(" ".join(str(c) for c in cmd))
    subprocess.run(cmd, cwd=cwd, check=True)


def spawn(cmd: list[str], cwd: Path, env: dict | None = None) -> subprocess.Popen:
    p = subprocess.Popen(cmd, cwd=cwd, env={**os.environ, **(env or {})})
    procs.append(p)
    return p


def npm() -> str:
    exe = shutil.which("npm.cmd" if WIN else "npm") or shutil.which("npm")
    if not exe and WIN and Path(r"C:\Program Files\nodejs\npm.cmd").exists():
        exe = r"C:\Program Files\nodejs\npm.cmd"
    if not exe:
        sys.exit("Không tìm thấy npm. Cài Node.js 24: https://nodejs.org")
    # npm.cmd gọi "node" theo PATH → bảo đảm thư mục Node có trong PATH
    os.environ["PATH"] = str(Path(exe).parent) + os.pathsep + os.environ.get("PATH", "")
    return exe


def ensure_mysql() -> None:
    if port_open(3306):
        log("MySQL đã chạy ở cổng 3306")
        return
    mysqld = XAMPP / "mysql" / "bin" / "mysqld.exe"
    if not mysqld.exists():
        sys.exit(f"MySQL chưa chạy và không thấy XAMPP ở {XAMPP}. Mở XAMPP Control Panel → Start MySQL, hoặc đặt XAMPP_DIR.")
    log("Khởi động MySQL của XAMPP (vẫn chạy sau khi tắt run.py)…")
    flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS if WIN else 0
    subprocess.Popen(
        [str(mysqld), f"--defaults-file={XAMPP / 'mysql' / 'bin' / 'my.ini'}", "--standalone"],
        cwd=XAMPP,
        creationflags=flags,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if not wait_port(3306, 30):
        sys.exit("MySQL không lên sau 30 giây. Mở XAMPP Control Panel để xem lỗi.")


def ensure_be() -> None:
    if not VENV_PY.exists():
        log("Tạo BE/.venv…")
        run([sys.executable, "-m", "venv", ".venv"], BE)
        run([str(VENV_PY), "-m", "pip", "install", "-r", "requirements-dev.txt"], BE)
    env_file = BE / ".env"
    if not env_file.exists():
        shutil.copy(BE / ".env.example", env_file)
        log("Đã tạo BE/.env từ .env.example")
    run([str(VENV_PY), "-m", "alembic", "upgrade", "head"], BE)
    # seed xoá sạch dữ liệu cũ → chỉ chạy khi DB còn trống
    count = (
        "from sqlalchemy import create_engine, text; from app.core.config import settings; "
        "print(create_engine(settings.database_url).connect().execute(text('select count(*) from users')).scalar())"
    )
    if subprocess.run([str(VENV_PY), "-c", count], cwd=BE, capture_output=True, text=True).stdout.strip() == "0":
        run([str(VENV_PY), "-m", "scripts.seed"], BE)


def ensure_fe() -> None:
    if not (FE / "node_modules").exists():
        run([npm(), "install"], FE)


def main() -> None:
    fe_only = "--fe" in sys.argv
    mock = "--real" not in sys.argv
    ensure_fe()
    if not fe_only:
        ensure_mysql()
        ensure_be()
        if port_open(8000):
            log("BE đã chạy sẵn ở cổng 8000, dùng lại")
        else:
            log("Khởi động BE http://127.0.0.1:8000 (tài liệu API: /docs)")
            spawn(
                [str(VENV_PY), "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload"],
                BE,
                {"PYTHONIOENCODING": "utf-8"},
            )
            if not wait_port(8000, 60):
                sys.exit("BE không lên sau 60 giây, xem lỗi phía trên.")
    if port_open(5173):
        log("FE đã chạy sẵn ở cổng 5173, dùng lại")
    else:
        mode = "chỉ mock" if fe_only else ("BE thật, trang quản trị mock" if mock else "BE thật toàn bộ")
        log(f"Khởi động FE {FE_URL} ({mode})")
        spawn(
            [npm(), "run", "dev", "--", "--port", "5173", "--strictPort"],
            FE,
            {
                "VITE_USE_MOCK": "true" if mock else "false",
                "VITE_REAL_API": "false" if fe_only else "true",
                "VITE_API_BASE_URL": "http://localhost:8000",
            },
        )
        if not wait_port(5173, 60):
            sys.exit("FE không lên sau 60 giây, xem lỗi phía trên.")
    webbrowser.open(FE_URL)
    log(f"Cửa hàng: {FE_URL}  (nhân viên đăng nhập cùng trang, tự vào /admin)")
    if not fe_only:
        log("API BE: http://127.0.0.1:8000/docs")
    log("Tài khoản mẫu, mật khẩu Demo@1234: khach (khách); admin, banhang, kho (nhân viên)")
    log("Nhấn Ctrl+C để dừng.")
    while all(p.poll() is None for p in procs):
        time.sleep(1)
    log("Một tiến trình đã dừng, tắt các tiến trình còn lại.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (subprocess.CalledProcessError, SystemExit) as e:
        print(e if isinstance(e, SystemExit) else f"Lệnh lỗi: {e}")
        if WIN:
            input("Nhấn Enter để đóng…")
    finally:
        for p in procs:
            if p.poll() is None:
                if WIN:  # npm.cmd/uvicorn --reload sinh tiến trình con → tắt cả cây
                    subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)
                else:
                    p.terminate()
