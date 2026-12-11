# Đặc tả Recipe (Recipe Specification)

Mỗi môi trường lập trình trong thư mục `recipes/` được mô tả bằng một file JSON/YAML với cấu trúc thống nhất để `core/engine.rs` thực thi.

## Cấu trúc mẫu (`python.json`)

```json
{
  "id": "python",
  "name": "Python",
  "description": "Ngôn ngữ lập trình Python kèm trình quản lý gói",
  "detect": {
    "commands": ["python3 --version", "python --version"]
  },
  "prerequisites": [],
  "install": {
    "windows": {
      "method": "winget",
      "package": "Python.Python.3.12",
      "requires_admin": false
    },
    "linux": {
      "apt": "sudo apt-get update && sudo apt-get install -y python3 python3-pip python3-venv",
      "dnf": "sudo dnf install -y python3 python3-pip",
      "pacman": "sudo pacman -S --noconfirm python python-pip"
    }
  },
  "optional_packages": [
    {
      "id": "numpy",
      "name": "NumPy",
      "description": "Thư viện tính toán mảng số học",
      "default_selected": true,
      "install_command": "uv pip install --system numpy"
    },
    {
      "id": "fastapi",
      "name": "FastAPI",
      "description": "Web framework hiệu năng cao",
      "default_selected": false,
      "install_command": "uv pip install --system fastapi uvicorn"
    }
  ],
  "post_install": {
    "add_to_path": [],
    "verify_command": "python3 --version"
  }
}
```

## Giải thích các trường
- **`detect.commands`**: Danh sách lệnh kiểm tra xem công cụ đã tồn tại trên máy chưa.
- **`prerequisites`**: Danh sách `id` của các môi trường/điều kiện bắt buộc phải có trước (vd: `wsl2` cho `docker` trên Windows).
- **`install`**: Lệnh hoặc phương thức cài đặt tách riêng cho `windows` và các nhánh package manager trên `linux`.
- **`post_install`**: Đường dẫn cần bổ sung vào `PATH` (nếu có) và lệnh kiểm tra cuối cùng để xác nhận cài thành công.
