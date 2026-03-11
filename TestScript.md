# ============================================================
# KỊCH BẢN KIỂM THỬ FRONTEND - MÔ ĐUN QUẢN LÝ DỰ ÁN
# FRONTEND TEST SCENARIOS - PROJECT MANAGEMENT MODULE
# ============================================================
# Phiên bản: 1.0
# Ngày tạo: 27/02/2026
# Tác giả: Nguyễn Võ Hoàng Khang
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT (PREREQUISITES)

### Môi trường (Environment)
- Backend Java Spring Boot đang chạy tại: http://localhost:8098
- Frontend React đang chạy tại: http://localhost:5173
- Database đã có dữ liệu seed (users, organizations, permissions)

### Tài khoản test (Test Accounts)
| Vai trò | Email | Mật khẩu | Mô tả |
|---------|-------|-----------|--------|
| Org Manager | `hieutruong@genifast.edu.vn` | `123456` | Quản lý tổ chức - quyền cao nhất |
| Normal User 1 | `truongkhoa.cntt@genifast.edu.vn` | `123456` | Thành viên tổ chức - dùng làm Leader |
| Normal User 2 | `chuyenvien.dtao@genifast.edu.vn` | `123456` | Thành viên tổ chức - dùng làm Member |
| Normal User 3 | `phophong.dtao@genifast.edu.vn` | `123456` | Thành viên tổ chức -  dùng làm Member|

> **Lưu ý**: Điều chỉnh email/password theo dữ liệu seed thực tế của bạn.

---

## PHẦN A: ĐĂNG NHẬP & XÁC THỰC (LOGIN & AUTHENTICATION)

### TC-A01: Đăng nhập thành công với Org Manager
**Mục đích**: Kiểm tra luồng đăng nhập chính
**Preconditions**: Chưa đăng nhập, đang ở trang /login
**Steps**:
1. Mở trình duyệt, truy cập `http://localhost:5173/login`
2. Nhập email: `hieutruong@genifast.edu.vn`
3. Nhập mật khẩu: `123456`
4. Click nút "Đăng nhập"
**Expected Results**:
- ✅ Hiển thị loading spinner trong nút đăng nhập
- ✅ Sau 1-2 giây, chuyển hướng về `/projects`
- ✅ Header hiển thị tên người dùng và avatar
- ✅ Trang danh sách dự án được hiển thị
- ✅ `localStorage` có key `access_token` và `current_user`

### TC-A02: Đăng nhập thất bại - sai mật khẩu
**Steps**:
1. Truy cập `/login`
2. Nhập email: `hieutruong@genifast.edu.vn`
3. Nhập mật khẩu: `WrongPassword`
4. Click "Đăng nhập"
**Expected Results**:
- ✅ Hiển thị thông báo lỗi (message.error) "Sai thông tin đăng nhập"
- ✅ Vẫn ở trang `/login`
- ✅ `localStorage` KHÔNG có `access_token`

### TC-A03: Đăng nhập thất bại - email không tồn tại
**Steps**:
1. Nhập email: `notexist@genifast.vn`
2. Nhập mật khẩu: `Any@123`
3. Click "Đăng nhập"
**Expected Results**:
- ✅ Hiển thị thông báo lỗi
- ✅ Vẫn ở trang `/login`

### TC-A04: Validation form đăng nhập
**Steps**:
1. Không nhập gì, click "Đăng nhập"
**Expected Results**:
- ✅ Hiển thị lỗi "Vui lòng nhập email" và "Vui lòng nhập mật khẩu"
- ✅ Không gọi API

### TC-A05: Truy cập trang được bảo vệ khi chưa đăng nhập
**Steps**:
1. Clear `localStorage` (xóa token)
2. Truy cập `http://localhost:5173/projects`
**Expected Results**:
- ✅ Tự động redirect về `/login`
- ✅ Sau khi đăng nhập thành công → redirect lại `/projects` (from state)

### TC-A06: Đăng xuất
**Preconditions**: Đã đăng nhập thành công
**Steps**:
1. Click vào avatar/tên user ở header
2. Chọn "Đăng xuất" từ dropdown menu
**Expected Results**:
- ✅ `localStorage` bị xóa (`access_token`, `current_user`)
- ✅ Redirect về `/login`
- ✅ Truy cập `/projects` → redirect về `/login`

---

## PHẦN B: QUẢN LÝ DỰ ÁN - DANH SÁCH (PROJECT LIST)

### TC-B01: Hiển thị danh sách dự án (Org Manager)
**Preconditions**: Đăng nhập bằng Org Manager
**Steps**:
1. Truy cập `/projects`
**Expected Results**:
- ✅ Hiển thị bảng danh sách dự án
- ✅ Thống kê tổng quan hiển thị: Tổng dự án, Đang hoạt động, Hoàn thành, Hết hạn
- ✅ Nút "Tạo dự án mới" hiển thị (chỉ Org Manager)
- ✅ Bảng có các cột: STT, Tên dự án, Trạng thái, Ngày bắt đầu, Ngày kết thúc, Thành viên, Thao tác
- ✅ Phân trang hoạt động (default: 10 rows/page)
- ✅ Mỗi dự án có nút: Xem chi tiết, Xóa

### TC-B02: Tìm kiếm dự án theo tên
**Steps**:
1. Ở ProjectSearchBar, nhập tên dự án vào ô "Tên dự án" (ví dụ: "Dự án A")
2. Click "Tìm kiếm"
**Expected Results**:
- ✅ Bảng chỉ hiển thị các dự án có tên chứa "Dự án A"
- ✅ Thống kê cập nhật theo kết quả lọc
**Backend mapping**: `GET /api/v1/projects?name=Dự án A&page=0&size=10`

### TC-B03: Lọc dự án theo trạng thái
**Steps**:
1. Chọn trạng thái "Đang hoạt động" trong dropdown
2. Click "Tìm kiếm"
**Expected Results**:
- ✅ Chỉ hiển thị dự án có trạng thái ACTIVE (1)
- ✅ Tag trạng thái hiển thị màu xanh (green)
**Backend mapping**: `GET /api/v1/projects?status=1&page=0&size=10`

### TC-B04: Lọc dự án theo khoảng thời gian
**Steps**:
1. Chọn khoảng thời gian: 01/01/2026 - 31/12/2026
2. Click "Tìm kiếm"
**Expected Results**:
- ✅ Dự án nằm trong khoảng thời gian được hiển thị
**Backend mapping**: `GET /api/v1/projects?fromDate=2026-01-01T00:00:00&toDate=2026-12-31T23:59:59`

### TC-B05: Reset bộ lọc
**Steps**:
1. Đã nhập các filter ở TC-B02, B03, B04
2. Click "Đặt lại"
**Expected Results**:
- ✅ Tất cả filter bị xóa
- ✅ Bảng hiển thị lại toàn bộ dự án
- ✅ Quay về trang đầu tiên

### TC-B06: Phân trang
**Steps**:
1. Bảng có > 10 dự án
2. Click sang trang 2
3. Thay đổi page size thành 20
**Expected Results**:
- ✅ Bảng load dữ liệu trang 2
- ✅ Khi đổi page size, quay về trang 1 và load lại

---

## PHẦN C: TẠO DỰ ÁN MỚI (CREATE PROJECT)

### TC-C01: Tạo dự án thành công
**Preconditions**: Đăng nhập Org Manager, ở trang `/projects`
**Steps**:
1. Click "Tạo dự án mới"
2. Điền thông tin:
   - Tên dự án: `Dự án Kiểm thử FE 001`
   - Mô tả: `Dự án để kiểm thử Frontend`
   - Thời gian: 01/03/2026 - 31/12/2026
   - Trưởng dự án: Chọn `truongkhoa.cntt@genifast.edu.vn`
3. Click "Tạo dự án"
**Expected Results**:
- ✅ Modal hiển thị loading spinner
- ✅ Thông báo thành công "Tạo dự án thành công"
- ✅ Modal đóng lại
- ✅ Danh sách dự án tự động refresh
- ✅ Dự án mới hiển thị trong bảng với trạng thái ACTIVE
- ✅ memberCount = 1 (Leader đã được gán tự động)
**Backend mapping**: 
- `POST /api/v1/projects` body: `{ name, description, startDate, endDate, leaderId }`
- Backend tự tạo 2 roles mặc định: "Trưởng dự án" + "Thành viên"
- Backend tự gán leaderId vào role "Trưởng dự án"

### TC-C02: Tạo dự án thất bại - trùng tên
**Steps**:
1. Click "Tạo dự án mới"
2. Nhập tên dự án giống TC-C01: `Dự án Kiểm thử FE 001`
3. Điền đầy đủ thông tin khác
4. Click "Tạo dự án"
**Expected Results**:
- ✅ Backend trả lỗi 400
- ✅ Hiển thị thông báo lỗi "Tên dự án đã tồn tại" (PROJECT_ALREADY_EXISTS)
- ✅ Modal vẫn mở, user có thể sửa tên

### TC-C03: Tạo dự án - validation ngày tháng
**Steps**:
1. Chọn ngày bắt đầu: 31/12/2026
2. Chọn ngày kết thúc: 01/01/2026 (trước ngày bắt đầu)
3. Submit
**Expected Results**:
- ✅ Backend trả lỗi "Ngày bắt đầu không được sau ngày kết thúc"
- ✅ Hoặc FE validation chặn trước khi gọi API

### TC-C04: Tạo dự án - normal user không có quyền
**Preconditions**: Đăng nhập bằng `truongkhoa.cntt@genifast.edu.vn` (không phải Org Manager)
**Steps**:
1. Truy cập `/projects`
**Expected Results**:
- ✅ Nút "Tạo dự án mới" KHÔNG hiển thị (hoặc ẩn đi)
- ✅ Nếu gọi API trực tiếp → Backend trả 403

---

## PHẦN D: CHI TIẾT DỰ ÁN & CẬP NHẬT (PROJECT DETAIL & UPDATE)

### TC-D01: Xem chi tiết dự án
**Preconditions**: Dự án `Dự án Kiểm thử FE 001` đã tạo ở TC-C01
**Steps**:
1. Từ danh sách dự án, click vào tên dự án hoặc nút "Xem chi tiết"
**Expected Results**:
- ✅ Chuyển đến `/projects/{projectId}`
- ✅ Breadcrumb hiển thị: Danh sách dự án > Dự án Kiểm thử FE 001
- ✅ ProjectInfoCard hiển thị:
  - Tên, mô tả, trạng thái (ACTIVE - tag xanh)
  - Ngày bắt đầu, kết thúc
  - Số thành viên: 1
  - Nút "Chỉnh sửa" (nếu có quyền)
  - Nút "Đổi trạng thái" (chỉ Org Manager)
- ✅ 6 Tabs hiển thị: Thành viên, Vai trò, Công việc, Tài liệu, Thảo luận, Thông báo
- ✅ Tab "Thành viên" được chọn mặc định
**Backend mapping**: `GET /api/v1/projects/{projectId}`

### TC-D02: Cập nhật thông tin dự án (Leader)
**Preconditions**: Đăng nhập bằng Leader (`truongkhoa.cntt@genifast.edu.vn`)
**Steps**:
1. Ở trang chi tiết dự án, click "Chỉnh sửa"
2. Sửa tên: `Dự án Kiểm thử FE 001 - Updated`
3. Sửa mô tả: `Đã cập nhật`
4. Click "Lưu"
**Expected Results**:
- ✅ Thông báo "Cập nhật dự án thành công"
- ✅ ProjectInfoCard hiển thị tên và mô tả mới
**Backend mapping**: `PUT /api/v1/projects/{projectId}`

### TC-D03: Đổi trạng thái dự án (Org Manager)
**Preconditions**: Đăng nhập Org Manager
**Steps**:
1. Click "Đổi trạng thái"
2. Chọn "Hoàn thành" (COMPLETED = 2)
3. Confirm
**Expected Results**:
- ✅ Thông báo thành công
- ✅ Trạng thái dự án chuyển sang COMPLETED (tag màu blue)
- ✅ Các nút thêm/sửa ở các tab bị disabled
**Backend mapping**: `PATCH /api/v1/projects/{projectId}/status?status=2`

### TC-D04: Đổi trạng thái về ACTIVE (Org Manager)
**Steps**:
1. Click "Đổi trạng thái"
2. Chọn "Đang hoạt động" (ACTIVE = 1)
3. Confirm
**Expected Results**:
- ✅ Trạng thái chuyển về ACTIVE
- ✅ Các nút thêm/sửa ở các tab hoạt động trở lại

### TC-D05: Deep-linking tab qua URL hash
**Steps**:
1. Truy cập trực tiếp: `/projects/{id}#tasks`
**Expected Results**:
- ✅ Trang chi tiết dự án mở ra
- ✅ Tab "Công việc" được chọn tự động (không phải tab "Thành viên")

### TC-D06: Xóa dự án (Org Manager)
**Steps**:
1. Từ danh sách dự án, click nút "Xóa" bên cạnh một dự án test
2. Confirm xóa trong Popconfirm
**Expected Results**:
- ✅ Thông báo "Xóa dự án thành công"
- ✅ Dự án biến mất khỏi danh sách (soft delete → status=DELETED)
- ✅ Danh sách tự động refresh
**Backend mapping**: `DELETE /api/v1/projects/{projectId}`

---

# ============================================================
# PHẦN D-EXTENDED: KHÔI PHỤC & TÁI KÍCH HOẠT DỰ ÁN
# RESTORE & REACTIVATE PROJECT
# ============================================================
#
# Tính năng mới được bổ sung để Org Manager có thể:
# 1. Khôi phục dự án đã xóa (DELETED → ACTIVE): restoreProject
# 2. Tái kích hoạt dự án đã hoàn thành/hết hạn (COMPLETED/EXPIRED → ACTIVE): reactivateProject
#
# Frontend: ProjectListPage.jsx, ProjectTable.jsx, StatusUpdateModal.jsx, ProjectInfoCard.jsx
#
# Backend APIs (ProjectController.java → ProjectService.java):
# - PATCH /api/v1/projects/{projectId}/restore     → restoreProject()
# - PATCH /api/v1/projects/{projectId}/reactivate  → reactivateProject(newEndDate)
#
# Business Rules:
# - Chỉ Org Manager cùng tổ chức mới được thực hiện
# - Restore: Chỉ áp dụng cho DELETED
# - Reactivate EXPIRED: BẮT BUỘC có newEndDate (trong tương lai)
# - Reactivate COMPLETED: newEndDate là optional
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN D-EXTENDED

- Đã có dự án với các trạng thái khác nhau (COMPLETED, EXPIRED, DELETED)
- Đăng nhập bằng **Org Manager** (`hieutruong@genifast.edu.vn`)

---

### TC-DX01: Hiển thị toggle "Hiển thị dự án đã xóa" (Org Manager)
**Preconditions**: Đăng nhập Org Manager, ở trang `/projects`
**Steps**:
1. Quan sát thanh ProjectSearchBar
**Expected Results**:
- ✅ Toggle/Switch "Hiển thị dự án đã xóa" xuất hiện (chỉ Org Manager)
- ✅ Mặc định OFF (không hiển thị dự án DELETED)
- ✅ Khi toggle ON:
  - Tag đỏ "Đang hiển thị dự án đã xóa" xuất hiện ở tiêu đề Card
  - Thống kê thêm cột "Đã xóa" (màu đỏ)
  - Dropdown lọc trạng thái có thêm option "Đã xóa"
**Backend mapping**: `GET /api/v1/projects?includeDeleted=true`

### TC-DX02: Khôi phục dự án đã xóa từ danh sách (Org Manager)
**Preconditions**: 
- Toggle "Hiển thị dự án đã xóa" = ON
- Có ít nhất 1 dự án ở trạng thái DELETED
**Steps**:
1. Tìm dự án có trạng thái "Đã xóa" (tag đỏ) trong bảng
2. Quan sát cột "Hành động" → có nút "Khôi phục" (icon UndoOutlined, màu xanh lá)
3. Click nút "Khôi phục"
4. Popconfirm hiển thị: "Khôi phục dự án? Dự án sẽ được chuyển về trạng thái Đang hoạt động"
5. Click "Khôi phục"
**Expected Results**:
- ✅ Thông báo "Đã khôi phục dự án [Tên dự án] về trạng thái Đang hoạt động!"
- ✅ Bảng refresh → dự án chuyển trạng thái sang "Đang hoạt động" (tag xanh)
- ✅ Row không còn style màu đỏ nhạt (deleted-project-row)
- ✅ Cột Hành động hiện lại các nút: Xem, Sửa, Xóa (thay vì chỉ có Khôi phục)
**Backend mapping**: `PATCH /api/v1/projects/{projectId}/restore`
  → `ProjectService.restoreProject(projectId)`

### TC-DX03: Khôi phục dự án không phải DELETED (Negative)
**Steps**:
1. Gọi API trực tiếp: `PATCH /api/v1/projects/{projectId}/restore` với project ACTIVE
**Expected Results**:
- ✅ Backend trả lỗi 400: "Chỉ có thể khôi phục dự án đã xóa. Trạng thái hiện tại: ACTIVE"
**Backend mapping**: `ProjectService.restoreProject()` → status check

### TC-DX04: Tái kích hoạt dự án COMPLETED từ danh sách (Org Manager)
**Preconditions**: Dự án có trạng thái COMPLETED
**Steps**:
1. Tìm dự án "Đã hoàn thành" (tag xanh dương) trong bảng
2. Quan sát cột "Hành động" → có nút "Tái kích hoạt" (icon PlayCircleOutlined, màu xanh)
3. Click nút "Tái kích hoạt"
4. Modal "Tái kích hoạt dự án" mở ra:
   - Hiển thị tên dự án, trạng thái hiện tại
   - DatePicker "Ngày kết thúc mới" (optional cho COMPLETED)
   - Alert info: "Sau khi tái kích hoạt..."
5. Để trống DatePicker (không gia hạn)
6. Click "Tái kích hoạt"
**Expected Results**:
- ✅ Thông báo "Đã tái kích hoạt dự án [Tên] thành công!"
- ✅ Modal đóng
- ✅ Bảng refresh → dự án chuyển sang "Đang hoạt động"
- ✅ Ngày kết thúc KHÔNG thay đổi (giữ nguyên end_date cũ)
**Backend mapping**: `PATCH /api/v1/projects/{projectId}/reactivate`
  Body: `{}` (không có newEndDate)
  → `ProjectService.reactivateProject(projectId, null)`

### TC-DX05: Tái kích hoạt dự án COMPLETED với gia hạn ngày
**Steps**:
1. Tìm dự án COMPLETED, click "Tái kích hoạt"
2. Trong modal, chọn ngày kết thúc mới: +30 ngày từ hôm nay
3. Click "Tái kích hoạt"
**Expected Results**:
- ✅ Tái kích hoạt thành công
- ✅ Ngày kết thúc dự án được cập nhật thành ngày mới
**Backend mapping**: Body: `{ newEndDate: "2026-04-01T23:59:59" }`

### TC-DX06: Tái kích hoạt dự án EXPIRED từ danh sách (Org Manager)
**Preconditions**: Dự án có trạng thái EXPIRED
**Steps**:
1. Tìm dự án "Hết hạn" (tag cam) trong bảng
2. Click "Tái kích hoạt"
3. Modal mở ra:
   - Alert warning: "Dự án đã hết hạn - Bạn cần chọn ngày kết thúc mới..."
   - DatePicker có label "Ngày kết thúc mới" với tooltip "Bắt buộc cho dự án hết hạn"
4. KHÔNG nhập ngày, click "Tái kích hoạt"
**Expected Results**:
- ✅ Form validation lỗi: "Vui lòng chọn ngày kết thúc mới"
- ✅ Không gọi API

### TC-DX07: Tái kích hoạt dự án EXPIRED với ngày hợp lệ
**Steps**:
1. Trong modal (từ TC-DX06), chọn ngày: 30/06/2026 (trong tương lai)
2. Click "Tái kích hoạt"
**Expected Results**:
- ✅ Thông báo thành công
- ✅ Dự án chuyển sang ACTIVE
- ✅ end_date được cập nhật thành 30/06/2026
**Backend mapping**: `PATCH /api/v1/projects/{projectId}/reactivate`
  Body: `{ newEndDate: "2026-06-30T23:59:59" }`

### TC-DX08: Tái kích hoạt EXPIRED với ngày trong quá khứ (Negative)
**Steps**:
1. Trong modal, chọn ngày: 01/01/2025 (quá khứ)
2. Click "Tái kích hoạt"
**Expected Results**:
- ✅ DatePicker chặn không cho chọn ngày quá khứ (disabledDate)
- ✅ Hoặc Form validation: "Ngày kết thúc phải sau ngày hôm nay"
- ✅ Backend (nếu bypass FE): lỗi 400 "Ngày kết thúc mới phải sau thời điểm hiện tại"

### TC-DX09: Tái kích hoạt từ trang chi tiết - StatusUpdateModal (COMPLETED)
**Preconditions**: Dự án COMPLETED, Org Manager ở trang chi tiết dự án
**Steps**:
1. Quan sát ProjectInfoCard:
   - Alert info: "Dự án đã hoàn thành - ... Bạn có thể tái kích hoạt..."
   - Nút "Tái kích hoạt" xuất hiện (cả trong Alert và card extra)
2. Click nút "Tái kích hoạt" (ở bất kỳ đâu)
3. StatusUpdateModal mở ra:
   - Trạng thái hiện tại: "Đã hoàn thành" (tag xanh dương)
   - Radio "Đang hoạt động" có thêm badge "Tái kích hoạt" (màu xanh)
4. Chọn "Đang hoạt động"
5. Form hiện thêm:
   - Alert info: "Gia hạn dự án (tùy chọn)..."
   - DatePicker "Ngày kết thúc mới" (optional)
6. Để trống DatePicker, click "Tái kích hoạt"
**Expected Results**:
- ✅ Thông báo thành công
- ✅ Modal đóng
- ✅ ProjectInfoCard refresh → trạng thái ACTIVE, Alert biến mất
- ✅ Nút "Sửa" + "Đổi trạng thái" xuất hiện lại

### TC-DX10: Tái kích hoạt từ trang chi tiết - StatusUpdateModal (EXPIRED)
**Preconditions**: Dự án EXPIRED, Org Manager ở trang chi tiết
**Steps**:
1. ProjectInfoCard hiện Alert warning: "Dự án đã hết hạn..."
2. Click "Tái kích hoạt"
3. StatusUpdateModal mở ra:
   - Trạng thái hiện tại: "Hết hạn" (tag cam)
4. Chọn "Đang hoạt động"
5. Form hiện:
   - Alert warning: "Dự án đã hết hạn - Bạn cần chọn ngày kết thúc mới..."
   - DatePicker với label required
6. Chọn ngày hợp lệ, click "Tái kích hoạt"
**Expected Results**:
- ✅ Tái kích hoạt thành công
- ✅ end_date được cập nhật

### TC-DX11: Tái kích hoạt từ chi tiết - chọn trạng thái khác (không phải ACTIVE)
**Preconditions**: Dự án COMPLETED, Org Manager
**Steps**:
1. Mở StatusUpdateModal
2. Chọn "Đã xóa" (DELETED) thay vì "Đang hoạt động"
3. Click "Xác nhận"
**Expected Results**:
- ✅ Gọi API `updateProjectStatus` (không phải reactivate)
- ✅ Dự án chuyển sang DELETED
- ✅ Đây là flow update status thông thường, không phải reactivate

### TC-DX12: Normal User không thấy nút Restore/Reactivate
**Preconditions**: Đăng nhập Normal User (`truongkhoa.cntt@genifast.edu.vn`)
**Steps**:
1. Truy cập `/projects`
2. Quan sát bảng với dự án COMPLETED/EXPIRED/DELETED
**Expected Results**:
- ✅ Toggle "Hiển thị dự án đã xóa" KHÔNG hiển thị
- ✅ Nút "Khôi phục" KHÔNG hiển thị cho dự án DELETED
- ✅ Nút "Tái kích hoạt" KHÔNG hiển thị cho dự án COMPLETED/EXPIRED
- ✅ Nếu gọi API trực tiếp → Backend 403: "Chỉ Quản lý tổ chức mới được..."

### TC-DX13: Khôi phục dự án của tổ chức khác (Negative)
**Mô tả**: Edge case - Org Manager cố restore dự án thuộc tổ chức khác
**Steps**:
1. Gọi API: `PATCH /api/v1/projects/{projectId_org_khac}/restore`
**Expected Results**:
- ✅ Backend 403: "Bạn không có quyền khôi phục dự án của tổ chức khác."
**Backend mapping**: `ProjectService.restoreProject()` → organization check

### TC-DX14: Row styling cho dự án không ACTIVE
**Steps**:
1. Toggle "Hiển thị dự án đã xóa" = ON
2. Quan sát bảng
**Expected Results**:
- ✅ Row dự án DELETED: background màu đỏ nhạt (#fff2f0), class `deleted-project-row`
- ✅ Row dự án COMPLETED/EXPIRED: background màu xám nhạt (#fafafa), class `inactive-project-row`
- ✅ Row dự án ACTIVE: background trắng bình thường
- ✅ Hover effect khác nhau cho từng loại row

---

# ============================================================
# PHẦN E: QUẢN LÝ THÀNH VIÊN (MEMBER MANAGEMENT)
# ============================================================
#
# Frontend: MemberListTab.jsx, AddMemberModal.jsx, ChangeMemberRoleModal.jsx,
#           TransferLeaderModal.jsx, MemberDetailDrawer.jsx
#
# Backend APIs (ProjectController.java → ProjectService.java):
# - GET    /api/v1/projects/{projectId}/members
# - GET    /api/v1/projects/{projectId}/members/{memberId}
# - POST   /api/v1/projects/{projectId}/members
# - DELETE /api/v1/projects/{projectId}/members/{userId}
# - PUT    /api/v1/projects/{projectId}/members/{userId}/role/{newRoleId}
# - POST   /api/v1/projects/{projectId}/transfer-leader
#
# RBAC Permissions:
# - projects:member:read     → Liệt kê thành viên
# - projects:member:detail   → Xem chi tiết thành viên
# - projects:member:add      → Thêm thành viên
# - projects:member:remove   → Xóa thành viên
# - projects:member:update-role → Đổi vai trò / chuyển quyền Leader
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN E

- Dự án **"Dự án Kiểm thử FE 001 - Updated"** đã tạo ở TC-C01, TC-D02
- Trạng thái dự án: **ACTIVE** (đã chuyển lại ở TC-D04)
- Leader hiện tại: `truongkhoa.cntt@genifast.edu.vn`
- Đang ở trang chi tiết dự án → Tab **"Thành viên"**

---

### TC-E01: Hiển thị danh sách thành viên (Leader xem)
**Preconditions**: Đăng nhập bằng Leader (`truongkhoa.cntt@genifast.edu.vn`), mở chi tiết dự án
**Steps**:
1. Click tab "Thành viên" (hoặc truy cập `/projects/{id}#members`)
**Expected Results**:
- ✅ Bảng thành viên hiển thị với các cột: STT, Họ tên, Email, Vai trò, Thao tác
- ✅ Leader (`truongkhoa.cntt@genifast.edu.vn`) hiển thị ở đầu bảng
- ✅ Vai trò "Trưởng dự án" hiển thị tag **đỏ** với icon Crown
- ✅ Có nút "Thêm thành viên" (vì dự án ACTIVE và user là Leader có quyền `projects:member:add`)
- ✅ Có nút "Chuyển quyền trưởng dự án" (vì user là Leader)
- ✅ Hiện tại chỉ có 1 thành viên (Leader)
- ✅ Ô tìm kiếm hoạt động (filter client-side theo tên/email)
**Backend mapping**: `GET /api/v1/projects/{projectId}/members`
  → `ProjectService.getProjectMembers(projectId)`
  → `projectRepository.findByIdWithDetails(projectId)`
  → `projectMemberMapper.toProjectMemberResponseList()`

### TC-E02: Thêm thành viên thành công
**Preconditions**: Đăng nhập Leader, tab "Thành viên", dự án ACTIVE
**Steps**:
1. Click nút "Thêm thành viên"
2. Modal hiển thị với 2 dropdown:
   - **Chọn người dùng**: Dropdown danh sách users trong tổ chức
   - **Chọn vai trò**: Dropdown danh sách vai trò trong dự án
3. Chọn người dùng: `chuyenvien.dtao@genifast.edu.vn`
4. Chọn vai trò: "Thành viên" (ROLE_MEMBER)
5. Click "Thêm"
**Expected Results**:
- ✅ Thông báo "Thêm thành viên thành công"
- ✅ Modal đóng lại
- ✅ Bảng thành viên refresh → hiển thị 2 thành viên:
  - `truongkhoa.cntt@genifast.edu.vn` (Trưởng dự án - tag đỏ)
  - `chuyenvien.dtao@genifast.edu.vn` (Thành viên - tag xanh)
- ✅ ProjectInfoCard cập nhật memberCount = 2
- ✅ Dropdown "Chọn người dùng" đã loại `truongkhoa.cntt@genifast.edu.vn` (đã là thành viên)
**Backend mapping**: `POST /api/v1/projects/{projectId}/members`
  Body: `{ userId: <user2_id>, projectRoleId: <member_role_id> }`
  → `ProjectService.addMemberToProject(projectId, addDto)`

### TC-E03: Thêm thành viên thứ 2 (user3)
**Steps**:
1. Click "Thêm thành viên"
2. Chọn `phophong.dtao@genifast.edu.vn`, vai trò: "Thành viên"
3. Click "Thêm"
**Expected Results**:
- ✅ Thành công → bảng hiện 3 thành viên
- ✅ memberCount = 3

### TC-E04: Thêm thành viên trùng lặp (Negative)
**Steps**:
1. Click "Thêm thành viên"
2. Chọn `chuyenvien.dtao@genifast.edu.vn` (đã là thành viên)
3. Click "Thêm"
**Expected Results**:
- ✅ Backend trả lỗi 400: "Người dùng đã là thành viên của dự án"
- ✅ Hiển thị message.error với nội dung từ server
- ✅ Modal vẫn mở, user có thể chọn lại
**Backend mapping**: `ProjectService.addMemberToProject()` → `isAlreadyMember` check

### TC-E05: Thêm thành viên khác tổ chức (Negative - Edge case)
**Mô tả**: Test case này xảy ra khi DB có user thuộc tổ chức khác
**Steps**:
1. Click "Thêm thành viên"
2. Chọn user thuộc tổ chức khác (nếu có trong DB)
3. Click "Thêm"
**Expected Results**:
- ✅ Backend trả lỗi 400: "Thành viên phải thuộc cùng tổ chức"
**Backend mapping**: `ProjectService.addMemberToProject()` → organization check

### TC-E06: Xem chi tiết thành viên (Drawer)
**Preconditions**: Đã có 3 thành viên
**Steps**:
1. Click vào tên `chuyenvien.dtao@genifast.edu.vn` trong bảng (hoặc nút "Xem chi tiết")
**Expected Results**:
- ✅ MemberDetailDrawer mở ra từ bên phải (width 480px)
- ✅ Hiển thị:
  - **Thông tin cá nhân**: Tên, Email, Avatar (chữ cái đầu)
  - **Vai trò trong dự án**: "Thành viên" (tag xanh)
  - **ID bản ghi**: ID ProjectMember entity
  - **Danh sách quyền (Permissions)**: Liệt kê tất cả permissions của vai trò "Thành viên"
    → documents:read, documents:upload, documents:comment,
      projects:task:read, projects:task:detail, projects:detail,
      projects:member:read, projects:member:detail,
      projects:role:read, projects:role:detail
- ✅ Permissions được nhóm theo PERMISSION_GROUPS (Documents, Tasks, Members, Roles)
**Backend mapping**: `GET /api/v1/projects/{projectId}/members/{memberId}`
  → `ProjectService.getProjectMember(projectId, memberId)`
  → `projectMemberMapper.toProjectMemberResponse(member)`

### TC-E07: Đổi vai trò thành viên thành công
**Preconditions**: Đã có custom role (sẽ tạo ở PHẦN F - Roles). Nếu chưa có,
bạn có thể test với vai trò hệ thống "Thành viên" → custom role.

**Lưu ý**: Test case này giả sử đã tạo vai trò custom "Reviewer" ở phần F.
Nếu chưa có, hãy quay lại test sau khi hoàn thành phần F.

**Steps**:
1. Ở bảng thành viên, tìm `phophong.dtao@genifast.edu.vn` (vai trò: "Thành viên")
2. Click nút "Đổi vai trò" (icon SwapOutlined) ở cột Thao tác
3. ChangeMemberRoleModal mở ra:
   - Hiển thị thông tin thành viên hiện tại (tên, email, vai trò cũ)
   - Dropdown chọn vai trò mới
4. Chọn vai trò mới: "Reviewer" (custom role)
5. Click "Đổi vai trò"
**Expected Results**:
- ✅ Thông báo "Đổi vai trò thành công"
- ✅ Bảng refresh → `phophong.dtao@genifast.edu.vn` có vai trò "Reviewer"
**Backend mapping**: `PUT /api/v1/projects/{projectId}/members/{userId}/role/{newRoleId}`
  → `ProjectService.changeMemberRole(projectId, userId, newRoleId)`

### TC-E08: Đổi vai trò Leader bằng API changeMemberRole (Negative)
**Mô tả**: Không cho phép hạ vai trò Trưởng dự án bằng API changeMemberRole
**Steps**:
1. Ở bảng thành viên, tìm `truongkhoa.cntt@genifast.edu.vn` (vai trò: "Trưởng dự án")
2. Click "Đổi vai trò"
3. Chọn vai trò: "Thành viên"
4. Click "Đổi vai trò"
**Expected Results**:
- ✅ Backend trả lỗi 400: "Không thể đổi vai trò Trưởng dự án bằng API này.
  Hãy sử dụng chức năng chuyển quyền Trưởng dự án."
- ✅ Hiển thị message.error
- ✅ **HOẶC**: FE ẩn nút "Đổi vai trò" cho Leader (kiểm tra
  `member.projectRoleName === SYSTEM_ROLES.LEADER`)
**Backend mapping**: `ProjectService.changeMemberRole()` →
  `ROLE_LEADER.equals(oldRoleName)` check

### TC-E09: Chuyển quyền Trưởng dự án thành công
**Preconditions**: Đăng nhập Leader (`truongkhoa.cntt@genifast.edu.vn`), có ≥ 2 thành viên
**Steps**:
1. Click nút "Chuyển quyền trưởng dự án" (ở phía trên bảng thành viên)
2. TransferLeaderModal mở ra:
   - Hiển thị cảnh báo (Alert.warning): "Bạn sẽ bị hạ xuống vai trò Thành viên"
   - Dropdown danh sách thành viên (trừ Leader hiện tại)
3. Chọn `chuyenvien.dtao@genifast.edu.vn`
4. Click "Xác nhận chuyển quyền"
**Expected Results**:
- ✅ Thông báo "Chuyển quyền trưởng dự án thành công"
- ✅ Bảng refresh:
  - `truongkhoa.cntt@genifast.edu.vn` → vai trò "Thành viên" (tag xanh)
  - `chuyenvien.dtao@genifast.edu.vn` → vai trò "Trưởng dự án" (tag đỏ + icon Crown)
- ✅ **Quan trọng**: Sau khi chuyển, `truongkhoa.cntt@genifast.edu.vn` mất quyền Leader
  → Nút "Thêm thành viên" ẩn đi (vì `projects:member:add` thuộc role Leader)
  → Nút "Chuyển quyền" ẩn đi
  → Nút "Đổi vai trò" và "Xóa" cho các thành viên khác cũng ẩn
  → Chỉ còn thao tác "Xem chi tiết"
**Backend mapping**: `POST /api/v1/projects/{projectId}/transfer-leader`
  Body: `{ newLeaderUserId: <user2_id> }`
  → `ProjectService.transferProjectLeadership(projectId, newLeaderUserId)`
  → Leader cũ → ROLE_MEMBER, Leader mới → ROLE_LEADER

### TC-E10: Chuyển quyền bởi Org Manager
**Preconditions**: Đăng nhập Org Manager (`hieutruong@genifast.edu.vn`)
**Steps**:
1. Mở chi tiết dự án → tab "Thành viên"
2. Click "Chuyển quyền trưởng dự án"
3. Chọn `truongkhoa.cntt@genifast.edu.vn` (đưa lại quyền Leader)
4. Click "Xác nhận chuyển quyền"
**Expected Results**:
- ✅ Chuyển thành công (Org Manager luôn có quyền)
- ✅ `truongkhoa.cntt@genifast.edu.vn` → "Trưởng dự án", `chuyenvien.dtao@genifast.edu.vn` → "Thành viên"
**Backend mapping**: `ProjectService.transferProjectLeadership()` →
  `isOrgManager || isCurrentLeader` check

### TC-E11: Xóa thành viên thành công
**Preconditions**: Đăng nhập Leader (`truongkhoa.cntt@genifast.edu.vn` - đã lấy lại quyền ở TC-E10)
**Steps**:
1. Tìm `phophong.dtao@genifast.edu.vn` trong bảng thành viên
2. Click nút "Xóa" (icon DeleteOutlined)
3. Popconfirm hiển thị: "Bạn có chắc chắn muốn xóa thành viên này?"
4. Click "Đồng ý"
**Expected Results**:
- ✅ Thông báo "Xóa thành viên thành công"
- ✅ Bảng refresh → `phophong.dtao@genifast.edu.vn` biến mất
- ✅ memberCount = 2
**Backend mapping**: `DELETE /api/v1/projects/{projectId}/members/{userId}`
  → `ProjectService.removeMemberFromProject(projectId, userId)`
  → `projectMemberRepository.deleteById(memberToRemove.getId())`

### TC-E12: Leader tự xóa chính mình (Negative)
**Preconditions**: Đăng nhập Leader (`truongkhoa.cntt@genifast.edu.vn`)
**Steps**:
1. Tìm chính mình trong bảng (nếu FE hiển thị nút Xóa cho chính mình)
2. Click "Xóa" → Confirm
**Expected Results**:
- ✅ Backend trả lỗi 400: "Trưởng dự án không thể tự rời nhóm. Hãy chuyển quyền trước."
- ✅ Hiển thị message.error
- ✅ **HOẶC**: FE ẩn nút "Xóa" cho chính Leader (tốt hơn vì giảm gọi API)
**Backend mapping**: `ProjectService.removeMemberFromProject()` →
  `isLeaderRole && userIdToRemove.equals(currentUser.getId())` check

### TC-E13: Xóa Leader cuối cùng (Negative - chỉ khi >1 Leader)
**Mô tả**: Test case đặc biệt khi AI/Org Manager cố xóa Leader duy nhất
**Steps**:
1. Đăng nhập Org Manager
2. Thử xóa `truongkhoa.cntt@genifast.edu.vn` (Leader duy nhất)
**Expected Results**:
- ✅ Backend trả lỗi 400: "Không thể xóa Trưởng dự án cuối cùng.
  Hãy chuyển quyền Trưởng dự án cho thành viên khác trước."
**Backend mapping**: `ProjectService.removeMemberFromProject()` →
  `activeLeaders <= 1` check

### TC-E14: Tìm kiếm thành viên (Client-side filter)
**Steps**:
1. Nhập "user2" vào ô tìm kiếm
**Expected Results**:
- ✅ Bảng chỉ hiển thị `chuyenvien.dtao@genifast.edu.vn`
- ✅ Clear ô tìm kiếm → hiển thị lại tất cả
**Note**: Filter hoàn toàn client-side (không gọi API), filter theo fullName và email

### TC-E15: Thao tác thành viên khi dự án KHÔNG ACTIVE
**Preconditions**: 
1. Đăng nhập Org Manager → đổi trạng thái dự án sang COMPLETED
2. Quay lại tab "Thành viên"
**Steps**:
1. Quan sát giao diện
**Expected Results**:
- ✅ Nút "Thêm thành viên" **ẩn** hoặc **disabled** (isProjectActive = false)
- ✅ Nút "Chuyển quyền" **ẩn** hoặc **disabled**
- ✅ Cột "Thao tác" không hiển thị nút "Xóa", "Đổi vai trò"
- ✅ Nút "Xem chi tiết" vẫn hoạt động (đọc không bị chặn)
**Sau test**: Đổi trạng thái dự án về ACTIVE

---

# ============================================================
# PHẦN F: QUẢN LÝ VAI TRÒ (ROLE MANAGEMENT)
# ============================================================
#
# Frontend: RoleListTab.jsx, CreateRoleModal.jsx, UpdateRoleModal.jsx,
#           RoleDetailDrawer.jsx
#
# Backend APIs (ProjectController.java → ProjectService.java):
# - GET    /api/v1/projects/{projectId}/roles
# - GET    /api/v1/projects/{projectId}/roles/{roleId}
# - POST   /api/v1/projects/{projectId}/roles
# - PUT    /api/v1/projects/{projectId}/roles/{roleId}
# - DELETE /api/v1/projects/{projectId}/roles/{roleId}
#
# RBAC Permissions:
# - projects:role:read    → Liệt kê vai trò
# - projects:role:detail  → Xem chi tiết vai trò
# - projects:role:create  → Tạo vai trò
# - projects:role:update  → Sửa vai trò
# - projects:role:delete  → Xóa vai trò
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN F

- Dự án ACTIVE
- Leader: `truongkhoa.cntt@genifast.edu.vn` (đã đăng nhập)
- Ở trang chi tiết dự án → Tab **"Vai trò"**

---

### TC-F01: Hiển thị danh sách vai trò
**Steps**:
1. Click tab "Vai trò" (hoặc truy cập `/projects/{id}#roles`)
**Expected Results**:
- ✅ Bảng hiển thị 2 vai trò mặc định (được tạo tự động khi tạo dự án):
  | # | Tên vai trò | Mô tả | Số quyền | Hệ thống | Thao tác |
  |---|-------------|--------|----------|----------|----------|
  | 1 | Trưởng dự án | Điều hành dự án. | ~20+ | ✅ Lock icon | Xem chi tiết (KHÔNG có Sửa/Xóa) |
  | 2 | Thành viên | Thực hiện công việc. | ~10 | ✅ Lock icon | Xem chi tiết (KHÔNG có Sửa/Xóa) |
- ✅ Vai trò hệ thống (Leader/Member) có icon LockOutlined
- ✅ Vai trò hệ thống KHÔNG có nút "Sửa" và "Xóa" (bị ẩn)
- ✅ Nút "Tạo vai trò mới" hiển thị (Leader có quyền `projects:role:create`)
**Backend mapping**: `GET /api/v1/projects/{projectId}/roles`
  → `ProjectService.getProjectRoles(projectId)`
  → `projectRoleMapper.toProjectRoleResponseList()`

### TC-F02: Xem chi tiết vai trò "Trưởng dự án"
**Steps**:
1. Click tên vai trò "Trưởng dự án" trong bảng
**Expected Results**:
- ✅ RoleDetailDrawer mở ra
- ✅ Hiển thị:
  - Tên: "Trưởng dự án"
  - Mô tả: "Điều hành dự án."
  - Loại: "Vai trò hệ thống" (tag đặc biệt)
  - **Danh sách quyền** (nhóm theo PERMISSION_GROUPS):
    - **Documents**: documents:read, documents:create, documents:update,
      documents:delete, documents:approve, documents:upload, documents:download,
      documents:comment
    - **Tasks**: projects:task:create, projects:task:update,
      projects:task:update-status, projects:task:delete,
      projects:task:read, projects:task:detail
    - **Members**: projects:member:add, projects:member:remove,
      projects:member:update-role, projects:member:read, projects:member:detail
    - **Roles**: projects:role:create, projects:role:update,
      projects:role:delete, projects:role:read, projects:role:detail
    - **Project**: projects:update, projects:detail
- ✅ Mỗi nhóm quyền có Badge count và color riêng (theo PERMISSION_GROUP_COLOR)
**Backend mapping**: `GET /api/v1/projects/{projectId}/roles/{roleId}`
  → `ProjectService.getProjectRole(projectId, roleId)`

### TC-F03: Tạo vai trò custom thành công
**Steps**:
1. Click "Tạo vai trò mới"
2. CreateRoleModal mở ra:
   - Tên vai trò: `Reviewer`
   - Mô tả: `Người đánh giá và phê duyệt tài liệu`
   - Chọn quyền (Permissions):
     - ☑ documents:read
     - ☑ documents:approve
     - ☑ documents:comment
     - ☑ projects:task:read
     - ☑ projects:task:detail
     - ☑ projects:detail
     - ☑ projects:member:read
     - ☑ projects:role:read
3. Click "Tạo vai trò"
**Expected Results**:
- ✅ Thông báo "Tạo vai trò thành công"
- ✅ Modal đóng
- ✅ Bảng refresh → hiển thị 3 vai trò:
  - Trưởng dự án (hệ thống)
  - Thành viên (hệ thống)
  - Reviewer (custom) → KHÔNG có Lock icon → CÓ nút "Sửa" và "Xóa"
- ✅ Cột "Số quyền" hiển thị 8
**Backend mapping**: `POST /api/v1/projects/{projectId}/roles`
  Body: `{ name: "Reviewer", description: "...", permissionIds: [1,2,...] }`
  → `ProjectService.createProjectRole(projectId, roleDto)`
  → `permissionRepository.findAllById(roleDto.getPermissionIds())`

> **Lưu ý**: Permissions hiển thị trong modal được load từ
> `GET /api/v1/permissions` (toàn bộ permissions trong hệ thống).
> Permissions nhóm theo PERMISSION_GROUPS constant ở FE.

### TC-F04: Tạo vai trò trùng tên (Negative)
**Steps**:
1. Click "Tạo vai trò mới"
2. Nhập tên: `Reviewer` (đã tồn tại)
3. Chọn một vài permissions
4. Click "Tạo vai trò"
**Expected Results**:
- ✅ Backend lỗi 400: "Tên vai trò đã tồn tại trong dự án."
- ✅ message.error hiển thị
**Backend mapping**: `ProjectService.createProjectRole()` →
  `role.getName().equalsIgnoreCase(roleDto.getName())` check

### TC-F05: Cập nhật vai trò custom thành công
**Steps**:
1. Tìm vai trò "Reviewer" trong bảng
2. Click nút "Sửa" (icon EditOutlined)
3. UpdateRoleModal mở ra:
   - Tên hiện tại: "Reviewer" → Sửa thành: `QA Reviewer`
   - Mô tả: Sửa thành: `Người đánh giá chất lượng`
   - Thêm permissions:
     - ☑ documents:download (thêm mới)
   - Bỏ permissions:
     - ☐ documents:approve (bỏ đi)
4. Click "Cập nhật vai trò"
**Expected Results**:
- ✅ Thông báo "Cập nhật vai trò thành công"
- ✅ Bảng refresh → vai trò hiện tên "QA Reviewer"
- ✅ Số quyền cập nhật (8 - 1 + 1 = 8)
**Backend mapping**: `PUT /api/v1/projects/{projectId}/roles/{roleId}`
  Body: `{ name: "QA Reviewer", description: "...", permissionIds: [...] }`
  → `ProjectService.updateProjectRole(projectId, roleId, roleDto)`

### TC-F06: Cố sửa vai trò hệ thống (Negative)
**Mô tả**: UI đã ẩn nút "Sửa" cho vai trò hệ thống, nhưng test để đảm bảo
**Steps**:
1. Kiểm tra vai trò "Trưởng dự án" / "Thành viên" trong bảng
**Expected Results**:
- ✅ Nút "Sửa" **KHÔNG** hiển thị cho vai trò hệ thống
- ✅ Nếu gọi API trực tiếp: Backend trả 403:
  "Không được phép chỉnh sửa vai trò hệ thống của dự án (Trưởng dự án / Thành viên)."
**Backend mapping**: `ProjectService.updateProjectRole()` →
  `ROLE_LEADER.equals(roleToUpdate.getName()) || ROLE_MEMBER.equals(roleToUpdate.getName())`

### TC-F07: Xóa vai trò custom thành công
**Preconditions**: Vai trò "QA Reviewer" **KHÔNG** đang được sử dụng bởi thành viên nào.
Nếu `user3` đã được gán "Reviewer" ở TC-E07, hãy đổi lại vai trò của user3 trước.
**Steps**:
1. Tìm vai trò "QA Reviewer" trong bảng
2. Click nút "Xóa"
3. Popconfirm: "Bạn có chắc chắn muốn xóa vai trò này?"
4. Click "Đồng ý"
**Expected Results**:
- ✅ Thông báo "Xóa vai trò thành công"
- ✅ Bảng refresh → còn 2 vai trò (hệ thống)
**Backend mapping**: `DELETE /api/v1/projects/{projectId}/roles/{roleId}`
  → `ProjectService.deleteProjectRole(projectId, roleId)`

### TC-F08: Xóa vai trò đang được sử dụng (Negative)
**Preconditions**: Tạo lại vai trò "Reviewer", gán cho `phophong.dtao@genifast.edu.vn`
**Steps**:
1. Tìm vai trò "Reviewer"
2. Click "Xóa" → Confirm
**Expected Results**:
- ✅ Backend lỗi 400: "Không thể xóa vai trò đang được sử dụng bởi thành viên."
- ✅ message.error hiển thị
**Backend mapping**: `ProjectService.deleteProjectRole()` →
  `isRoleInUse` check

### TC-F09: Xóa vai trò hệ thống (Negative)
**Steps**:
1. Kiểm tra vai trò "Trưởng dự án" / "Thành viên"
**Expected Results**:
- ✅ Nút "Xóa" **KHÔNG** hiển thị cho vai trò hệ thống
- ✅ Nếu gọi API trực tiếp: Backend trả 403:
  "Không được phép xóa vai trò hệ thống của dự án (Trưởng dự án / Thành viên)."

---

# ============================================================
# PHẦN G: QUẢN LÝ CÔNG VIỆC (TASK MANAGEMENT)
# ============================================================
#
# Frontend: TaskListTab.jsx, CreateTaskModal.jsx, UpdateTaskModal.jsx,
#           TaskStatusSelect.jsx, TaskDetailDrawer.jsx, AttachDocumentModal.jsx
#
# Backend APIs (ProjectController.java → ProjectService.java):
# - POST   /api/v1/projects/tasks                     → createTask()
# - GET    /api/v1/projects/{projectId}/tasks          → getTasks()
# - GET    /api/v1/projects/tasks/{taskId}             → getTaskDetail()
# - PATCH  /api/v1/projects/tasks/{taskId}             → updateTaskDetails()
# - PATCH  /api/v1/projects/tasks/{taskId}/status      → updateTaskStatus()
#
# RBAC Permissions:
# - projects:task:create        → Tạo task
# - projects:task:read          → Xem danh sách task
# - projects:task:detail        → Xem chi tiết task
# - projects:task:update        → Sửa nội dung task
# - projects:task:update-status → Đổi trạng thái task
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN G

- Dự án ACTIVE
- Leader: `truongkhoa.cntt@genifast.edu.vn` (đã đăng nhập)
- Thành viên: `chuyenvien.dtao@genifast.edu.vn`, `phophong.dtao@genifast.edu.vn`
- Ở trang chi tiết dự án → Tab **"Công việc"**

---

### TC-G01: Hiển thị danh sách task (rỗng)
**Steps**:
1. Click tab "Công việc" (hoặc `/projects/{id}#tasks`)
**Expected Results**:
- ✅ Bảng hiển thị Empty state: "Chưa có công việc nào"
- ✅ Nút "Tạo công việc" hiển thị (Leader có `projects:task:create`)
- ✅ Dropdown lọc trạng thái task hiển thị (Tất cả, Cần làm, Đang làm, Đang review, Hoàn thành)
- ✅ Phân trang hiển thị: Tổng: 0

### TC-G02: Tạo task thành công (có giao cho assignee)
**Steps**:
1. Click "Tạo công việc"
2. CreateTaskModal mở ra:
   - Tiêu đề: `Thiết kế giao diện login`
   - Mô tả: `Thiết kế mockup cho trang đăng nhập hệ thống`
   - Hạn hoàn thành: 15/06/2026 (trong khoảng dự án)
   - Người thực hiện: Chọn `chuyenvien.dtao@genifast.edu.vn` (dropdown thành viên active)
3. Click "Tạo công việc"
**Expected Results**:
- ✅ Thông báo "Tạo công việc thành công"
- ✅ Modal đóng
- ✅ Bảng refresh → hiện 1 task:
  | # | Tiêu đề | Trạng thái | Người thực hiện | Hạn hoàn thành | Thao tác |
  |---|---------|-----------|-----------------|----------------|----------|
  | 1 | Thiết kế giao diện login | Cần làm (tag default) | chuyenvien.dtao@genifast.edu.vn | 15/06/2026 | Chi tiết, Sửa, Đổi TT |
- ✅ Trạng thái mặc định: **TODO** (Cần làm)
**Backend mapping**: `POST /api/v1/projects/tasks`
  Body: `{ projectId, title, description, dueDate, assigneeId }`
  → `ProjectService.createTask(request)`
  → `TaskStatus.TODO.getValue()` là trạng thái khởi tạo

### TC-G03: Tạo task không giao cho ai
**Steps**:
1. Click "Tạo công việc"
2. Tiêu đề: `Họp kick-off dự án`
3. Mô tả: `Cuộc họp khởi động dự án với toàn bộ thành viên`
4. Hạn hoàn thành: 01/04/2026
5. Người thực hiện: **Bỏ trống** (không chọn)
6. Click "Tạo"
**Expected Results**:
- ✅ Tạo thành công → assignee hiển thị "Chưa giao"
- ✅ Backend cho phép assigneeId = null

### TC-G04: Tạo task với hạn ngoài khoảng dự án (Negative)
**Steps**:
1. Click "Tạo công việc"
2. Hạn hoàn thành: 01/01/2030 (sau end_date dự án)
3. Click "Tạo"
**Expected Results**:
- ✅ Backend lỗi 400: "Hạn hoàn thành của task không được sau ngày kết thúc dự án."
**Backend mapping**: `ProjectService.createTask()` → `dueDate.isAfter(project.getEndDate())`

### TC-G05: Tạo task với assignee không phải member (Negative)
**Mô tả**: Nếu AI/script gọi API trực tiếp với userId không phải member
**Expected Results**:
- ✅ Backend lỗi 400: "Người được giao việc phải là thành viên active trong dự án."
**Backend mapping**: `ProjectService.createTask()` →
  `projectMemberRepository.existsByUserIdAndProjectIdAndStatus()`

### TC-G06: Đổi trạng thái task (TODO → IN_PROGRESS)
**Preconditions**: Task "Thiết kế giao diện login" ở trạng thái TODO
**Steps**:
1. Ở bảng task hoặc trong TaskDetailDrawer
2. Tìm TaskStatusSelect component (dropdown đổi trạng thái)
3. Chọn "Đang làm" (IN_PROGRESS = 2)
**Expected Results**:
- ✅ Dropdown loading spinner ngắn
- ✅ Tag trạng thái chuyển thành "Đang làm" (màu processing/blue)
- ✅ Gọi callback `onSuccess` → refresh danh sách
**Backend mapping**: `PATCH /api/v1/projects/tasks/{taskId}/status`
  Body: `{ status: 2 }`
  → `ProjectService.updateTaskStatus(taskId, request)`
  → TaskStatus.IN_PROGRESS

### TC-G07: Đổi trạng thái (IN_PROGRESS → IN_REVIEW → COMPLETED)
**Steps**:
1. Đổi sang "Đang review" (IN_REVIEW = 3)
2. Verify: tag chuyển sang "Đang review" (màu warning/orange)
3. Đổi sang "Hoàn thành" (COMPLETED = 4)
4. Verify: tag chuyển sang "Hoàn thành" (màu success/green)
**Expected Results cho mỗi bước**:
- ✅ Trạng thái cập nhật thành công
- ✅ Tag hiển thị đúng màu và label theo TASK_STATUS_COLOR, TASK_STATUS_LABEL

### TC-G08: Đổi trạng thái task trùng (Edge case)
**Steps**:
1. Task đang ở COMPLETED
2. Chọn lại COMPLETED trong dropdown
**Expected Results**:
- ✅ Backend trả về dữ liệu cũ (không thay đổi gì)
- ✅ Không có lỗi
**Backend mapping**: `ProjectService.updateTaskStatus()` →
  `Objects.equals(task.getStatus(), newStatusEnum.getValue())` → return current

### TC-G09: Sửa nội dung task (Leader)
**Steps**:
1. Tìm task "Thiết kế giao diện login" trong bảng
2. Click nút "Sửa" (icon EditOutlined)
3. UpdateTaskModal mở ra:
   - Sửa tiêu đề: `Thiết kế giao diện login v2`
   - Sửa mô tả: `Thiết kế mockup phiên bản 2`
   - Đổi assignee: `phophong.dtao@genifast.edu.vn`
   - Đổi hạn: 30/06/2026
4. Click "Cập nhật"
**Expected Results**:
- ✅ Thông báo "Cập nhật công việc thành công"
- ✅ Bảng refresh → tiêu đề, assignee, hạn đã cập nhật
**Backend mapping**: `PATCH /api/v1/projects/tasks/{taskId}`
  Body: `{ title, description, dueDate, assigneeId }`
  → `ProjectService.updateTaskDetails(taskId, request)`

### TC-G10: Lọc task theo trạng thái
**Preconditions**: Có ≥ 2 task với trạng thái khác nhau
**Steps**:
1. Chọn filter "Cần làm" (TODO = 1) ở dropdown lọc trạng thái
**Expected Results**:
- ✅ Bảng chỉ hiển thị task có trạng thái TODO
- ✅ Chọn "Tất cả" → hiện lại toàn bộ
**Backend mapping**: `GET /api/v1/projects/{projectId}/tasks?status=1&page=0&size=10`
  → `ProjectService.getTasksByProject(projectId, status, pageable)`
  → `projectTaskRepository.findByProjectIdAndStatus()`

### TC-G11: Xem chi tiết task (Drawer)
**Steps**:
1. Click vào tiêu đề task "Thiết kế giao diện login v2"
**Expected Results**:
- ✅ TaskDetailDrawer mở ra (width 680px)
- ✅ Có 2 tab: **"Thông tin"** và **"Bình luận"**
- ✅ Tab "Thông tin" hiển thị:
  - Descriptions bảng:
    | Field | Value |
    |-------|-------|
    | Tiêu đề | Thiết kế giao diện login v2 |
    | Trạng thái | Tag + TaskStatusSelect (đổi trạng thái ngay) |
    | Mô tả | Thiết kế mockup phiên bản 2 |
    | Người thực hiện | phophong.dtao@genifast.edu.vn |
    | Hạn hoàn thành | 30/06/2026 (kèm icon Calendar) |
    | Dự án | Tên dự án |
    | Người tạo | truongkhoa.cntt@genifast.edu.vn |
    | Ngày tạo | <datetime> |
  - **Tài liệu đính kèm** (Attachments):
    → Empty state: "Chưa có tài liệu đính kèm"
    → Nút "Đính kèm tài liệu" (dashed button)
- ✅ Nút "Tải lại" ở góc phải drawer
**Backend mapping**: `GET /api/v1/projects/tasks/{taskId}`
  → `ProjectService.getTaskDetail(taskId)`
  → `ProjectTaskMapper.toResponse(task)` (includes attachments)

### TC-G12: Đính kèm tài liệu vào task
**Preconditions**: Dự án đã có ≥ 1 tài liệu (upload ở phần H - Documents)
Nếu chưa có, quay lại test sau khi hoàn thành phần H.
**Steps**:
1. Trong TaskDetailDrawer → tab "Thông tin"
2. Click "Đính kèm tài liệu"
3. AttachDocumentModal mở ra:
   - Hiển thị danh sách tài liệu thuộc dự án
   - Chọn 1 tài liệu
4. Click "Đính kèm"
**Expected Results**:
- ✅ Thông báo "Đính kèm tài liệu thành công"
- ✅ Danh sách attachments trong drawer refresh → hiển thị tài liệu đã đính kèm
  - Hiện: icon file, title, type (tag), storage unit, người upload, ngày
**Backend mapping**: `POST /api/v1/projects/tasks/{taskId}/documents/{documentId}`
  → `ProjectInteractionService.attachDocumentToTask(taskId, documentId)`

### TC-G13: Đính kèm trùng tài liệu (Negative)
**Steps**:
1. Thử đính kèm cùng tài liệu đã đính kèm ở TC-G12
**Expected Results**:
- ✅ Backend lỗi 400: "Tài liệu đã được đính kèm vào task này rồi."
**Backend mapping**: `ProjectInteractionService.attachDocumentToTask()` →
  `alreadyAttached` check

### TC-G14: Gỡ tài liệu khỏi task
**Preconditions**: Task có ≥ 1 attachment (từ TC-G12)
**Steps**:
1. Trong danh sách attachments, tìm tài liệu cần gỡ
2. Click nút "Gỡ" (icon DeleteOutlined - đỏ)
3. Popconfirm: "Gỡ tài liệu? Tài liệu sẽ bị gỡ khỏi công việc này
   (không bị xóa khỏi hệ thống)."
4. Click "Gỡ"
**Expected Results**:
- ✅ Thông báo "Đã gỡ tài liệu khỏi công việc"
- ✅ Danh sách attachments refresh → tài liệu biến mất
- ✅ Tài liệu vẫn tồn tại trong tab "Tài liệu" của dự án
**Backend mapping**: `DELETE /api/v1/projects/tasks/{taskId}/documents/{documentId}`
  → `ProjectInteractionService.detachDocumentFromTask(taskId, documentId)`

### TC-G15: Task quá hạn (Overdue indicator)
**Preconditions**: Tạo 1 task với dueDate trong quá khứ (hoặc chỉnh DB)
**Steps**:
1. Mở TaskDetailDrawer cho task quá hạn
**Expected Results**:
- ✅ Hạn hoàn thành hiển thị text **đỏ** (type="danger")
- ✅ Tag "Quá hạn" (red) hiển thị bên cạnh ngày
- ✅ Chỉ hiện khi task CHƯA COMPLETED (statusCode !== 3)

### TC-G16: Phân trang danh sách task
**Preconditions**: Tạo > 10 task (để test phân trang)
**Steps**:
1. Bảng hiện default 10 rows/page
2. Navigate trang 2
3. Thay đổi page size thành 20
**Expected Results**:
- ✅ Phân trang hoạt động đúng
- ✅ Đổi page size → quay về trang 1
**Backend mapping**: `GET /api/v1/projects/{projectId}/tasks?page=1&size=10`

### TC-G17: Tab "Bình luận" trong TaskDetailDrawer
**Steps**:
1. Mở TaskDetailDrawer
2. Click tab "Bình luận"
**Expected Results**:
- ✅ CommentSection hiển thị (sẽ test chi tiết ở PHẦN H.2)
- ✅ Khu vực nhập comment hiển thị
- ✅ Nếu chưa có comment → Empty state
- ✅ Nếu dự án KHÔNG ACTIVE → input bị disabled, nút gửi disabled

---

# ============================================================
# PHẦN H: QUẢN LÝ TÀI LIỆU DỰ ÁN (PROJECT DOCUMENTS)
# ============================================================
#
# Frontend: ProjectDocumentTab.jsx, UploadDocumentModal.jsx
#
# Backend APIs:
# - GET    /api/v1/projects/{projectId}/documents
#     → ProjectController.getProjectDocuments(projectId, status, keyword, pageable)
#     → ProjectService.getProjectDocuments(projectId, status, keyword, pageable)
#     → documentRepository.findAll(spec, pageable)
#     → documentMapper.toDocumentResponse()
#     → Response: Page<DocumentResponse>
#
# - POST   /api/v1/documents (multipart/form-data)
#     → DocumentController.createDocument(metadata, file)
#     → DocumentService.createDocument(metadataJson, file)
#     → Body: metadata (JSON string) + file (MultipartFile)
#     → Metadata: { title, description, categoryId, documentType, accessType, projectId }
#
# RBAC Permissions:
# - projects:task:read        → Xem danh sách tài liệu dự án (tái sử dụng)
# - documents:create + upload → Upload tài liệu vào dự án
#
# DocumentResponse fields quan trọng:
# - id, title, description, status (Integer: 1=DRAFT, 2=PENDING, 3=APPROVED)
# - type (file extension), documentType (1-6 từ DocumentType enum)
# - originalFilename, storageUnit, filePath
# - createdBy (email), createdAt, updatedAt
# - projectId (Long), categoryId, organizationId
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN H

- Dự án **"Dự án Kiểm thử FE 001 - Updated"** đang ở trạng thái **ACTIVE**
- Đăng nhập bằng Leader (`truongkhoa.cntt@genifast.edu.vn`) hoặc Org Manager
- Ở trang chi tiết dự án → Tab **"Tài liệu"**
- Đã có ít nhất 1 danh mục (Category) trong hệ thống
  (DatabaseInitializer đã tạo sẵn: "Kế hoạch đào tạo", "Báo cáo tài chính", "Hợp đồng", ...)

---

### TC-H01: Hiển thị danh sách tài liệu dự án (ban đầu rỗng)
**Preconditions**: Dự án mới tạo, chưa có tài liệu
**Steps**:
1. Mở chi tiết dự án → Click tab "Tài liệu"
2. Hoặc truy cập `/projects/{id}#documents`
**Expected Results**:
- ✅ Tab "Tài liệu" được chọn, badge count hiển thị "0" hoặc không hiện badge
- ✅ Thanh công cụ hiển thị:
  - Ô tìm kiếm (Input.Search) với placeholder "Tìm theo tên tài liệu..."
  - Dropdown lọc trạng thái (Tất cả / Bản nháp / Chờ duyệt / Đã duyệt)
  - Nút "Upload tài liệu" (chỉ hiện khi dự án ACTIVE)
  - Nút "Tải lại" (ReloadOutlined)
- ✅ Bảng hiển thị Empty: "Dự án chưa có tài liệu nào"
- ✅ Phân trang: mặc định page=0, size=10
**Backend mapping**: `GET /api/v1/projects/{projectId}/documents?page=0&size=10`
  → `ProjectService.getProjectDocuments(projectId, null, null, pageable)`
  → `documentRepository.findAll(spec, pageable)` với spec filter `project_id = projectId`

### TC-H02: Upload tài liệu vào dự án thành công
**Preconditions**: Leader đã đăng nhập, dự án ACTIVE, tab "Tài liệu"
**Steps**:
1. Click nút "Upload tài liệu"
2. UploadDocumentModal mở ra với các trường:
   - **Tiêu đề tài liệu** (bắt buộc): Nhập `Kế hoạch triển khai GĐ2`
   - **Mô tả**: Nhập `Kế hoạch chi tiết cho giai đoạn 2`
   - **Danh mục** (bắt buộc): Dropdown load từ `GET /api/v1/categories`
     → Chọn danh mục "Kế hoạch đào tạo"
   - **Loại tài liệu** (bắt buộc): Dropdown (DocumentType enum)
     → Chọn "Tài liệu đào tạo" (code = "5")
   - **Mức truy cập**: Dropdown (1=PUBLIC, 2=INTERNAL, 3=PRIVATE)
     → Chọn "Nội bộ" (2)
   - **File đính kèm** (bắt buộc): Kéo thả hoặc chọn file PDF < 2MB
3. Click "Upload"
**Expected Results**:
- ✅ Modal hiển thị loading (Spin)
- ✅ Gọi API: `POST /api/v1/documents` với `multipart/form-data`:
  - Part "metadata": JSON string `{ title, description, categoryId, documentType: "5",
    accessType: 2, projectId: <projectId> }`
  - Part "file": file binary
- ✅ Backend `DocumentService.createDocument()`:
  - Tạo `DocumentEntity` với `status = DRAFT (1)`, liên kết `project = project`
  - Tạo `DocumentVersionEntity` phiên bản 1
  - Lưu file vào storage
- ✅ Thông báo "Upload tài liệu thành công"
- ✅ Modal đóng
- ✅ Bảng tài liệu refresh → hiển thị 1 tài liệu:
  | # | Tiêu đề | Trạng thái | Loại file | Dung lượng | Người tạo | Ngày tạo |
  | 1 | Kế hoạch triển khai GĐ2 | Bản nháp (vàng) | PDF | 1.2 MB | user1@... | 27/02/2026 |
- ✅ Badge count trên tab "Tài liệu" cập nhật = 1
- ✅ ProjectInfoCard `document_count` = 1

### TC-H03: Upload tài liệu - file quá lớn (Negative)
**Steps**:
1. Click "Upload tài liệu"
2. Chọn file > 2MB
**Expected Results**:
- ✅ FE validation chặn: "Dung lượng file không được vượt quá 2MB"
  (Antd Upload `beforeUpload` check `file.size / 1024 / 1024 < 2`)
- ✅ File không được chọn, không gọi API
**Backend reference**: `spring.servlet.multipart.max-file-size: 2MB`
  trong [application.yaml](src/main/resources/application.yaml)

### TC-H04: Upload tài liệu - thiếu trường bắt buộc (Negative)
**Steps**:
1. Click "Upload tài liệu"
2. Không nhập tiêu đề, không chọn danh mục, không chọn file
3. Click "Upload"
**Expected Results**:
- ✅ Form validation hiển thị lỗi:
  - "Vui lòng nhập tiêu đề tài liệu"
  - "Vui lòng chọn danh mục"
  - "Vui lòng chọn file đính kèm"
- ✅ Không gọi API

### TC-H05: Tìm kiếm tài liệu theo từ khóa
**Preconditions**: Đã upload ≥ 2 tài liệu (ví dụ: "Kế hoạch triển khai GĐ2", "Báo cáo tiến độ")
**Steps**:
1. Ở thanh tìm kiếm, nhập "Kế hoạch"
2. Nhấn Enter hoặc click icon Search
**Expected Results**:
- ✅ Bảng chỉ hiển thị tài liệu có title chứa "Kế hoạch"
- ✅ "Báo cáo tiến độ" bị ẩn khỏi kết quả
**Backend mapping**: `GET /api/v1/projects/{projectId}/documents?keyword=Kế hoạch&page=0&size=10`
  → `ProjectService.getProjectDocuments()` → Specification: `title LIKE %Kế hoạch%`

### TC-H06: Lọc tài liệu theo trạng thái
**Steps**:
1. Chọn dropdown trạng thái: "Bản nháp" (DRAFT = 1)
**Expected Results**:
- ✅ Chỉ hiển thị tài liệu có status = 1
- ✅ Tài liệu đã duyệt (status=3) bị ẩn
**Backend mapping**: `GET /api/v1/projects/{projectId}/documents?status=1&page=0&size=10`

### TC-H07: Kết hợp tìm kiếm + lọc trạng thái
**Steps**:
1. Nhập keyword "Kế hoạch" + chọn trạng thái "Đã duyệt" (3)
**Expected Results**:
- ✅ Chỉ hiển thị tài liệu có title chứa "Kế hoạch" VÀ status = 3
- ✅ Nếu không có kết quả → hiển thị Empty
**Backend mapping**:
  `GET /api/v1/projects/{projectId}/documents?keyword=Kế hoạch&status=3&page=0&size=10`

### TC-H08: Phân trang tài liệu
**Preconditions**: Upload > 10 tài liệu (hoặc dùng DatabaseInitializer seed data)
**Steps**:
1. Bảng hiện page 1 (10 rows)
2. Click sang page 2
3. Đổi page size thành 20
**Expected Results**:
- ✅ Page 2 load tài liệu tiếp theo
- ✅ Khi đổi size → quay về page 1 + load lại
- ✅ Total hiển thị đúng tổng số tài liệu trong dự án

### TC-H09: Upload tài liệu khi dự án KHÔNG ACTIVE (Negative)
**Preconditions**: Org Manager đổi dự án sang COMPLETED
**Steps**:
1. Mở tab "Tài liệu"
**Expected Results**:
- ✅ Nút "Upload tài liệu" **ẨN** hoặc **DISABLED**
  (kiểm tra `isProjectActive` trong ProjectDocumentTab)
- ✅ Bảng tài liệu vẫn hiển thị (chỉ đọc)
- ✅ Tìm kiếm và lọc vẫn hoạt động
**Sau test**: Đổi dự án về ACTIVE

### TC-H10: Nút "Tải lại" danh sách tài liệu
**Steps**:
1. Click nút "Tải lại" (ReloadOutlined)
**Expected Results**:
- ✅ Bảng hiển thị loading
- ✅ Gọi lại API `GET /api/v1/projects/{projectId}/documents`
- ✅ Dữ liệu được refresh

---

# ============================================================
# PHẦN I: BÌNH LUẬN - THẢO LUẬN (COMMENTS)
# ============================================================
#
# Frontend: CommentSection.jsx
#   → Dùng trong 2 context:
#     1. Tab "Thảo luận" trong ProjectDetailPage (project-level comments)
#     2. Tab "Bình luận" trong TaskDetailDrawer (task-level comments)
#
# Backend APIs (ProjectInteractionController.java):
# - GET    /api/v1/projects/{projectId}/comments
#     → CommentService.getProjectComments(projectId, pageable)
#     → CommentRepository.findByProjectIdOrderByCreatedAtDesc()
#     → Response: Page<CommentPageResponse>
#
# - POST   /api/v1/projects/{projectId}/comments
#     → CommentService.addComment(request) [CASE 3: PROJECT]
#     → Body: { content: String, parentCommentId: Long (optional) }
#     → Validates: project ACTIVE, user là member active hoặc OrgManager
#     → Notify: notifyProjectMembersWithSettings() theo NotificationType
#
# - GET    /api/v1/projects/tasks/{taskId}/comments
#     → CommentService.getTaskComments(taskId, pageable)
#     → CommentRepository.findByTaskIdOrderByCreatedAtDesc()
#     → Response: Page<CommentPageResponse>
#
# - POST   /api/v1/projects/tasks/{taskId}/comments
#     → CommentService.addComment(request) [CASE 2: TASK]
#     → Body: { content: String, parentCommentId: Long (optional) }
#     → Validates: project ACTIVE, user là member active
#     → Notify: notifyTaskAssignee() → assignee nhận thông báo
#
# - DELETE /api/v1/projects/comments/{commentId}
#     → CommentService.deleteComment(commentId)
#     → Soft delete: status = DELETED (3)
#     → Chỉ chủ comment hoặc Leader được xóa
#
# CommentPageResponse fields:
# - id, content, status (1=POSTED, 2=UPDATED, 3=DELETED)
# - is_deleted (boolean), parent_comment_id, task_id, project_id, doc_id
# - user_id, user_email, user_full_name
# - created_at, updated_at
#
# CommentStatus enum (CommentStatus.java):
# - POSTED (1): Vừa đăng
# - UPDATED (2): Đã sửa
# - DELETED (3): Đã xóa (soft delete)
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN I

- Dự án ACTIVE
- Có ≥ 2 thành viên: Leader (`truongkhoa.cntt@genifast.edu.vn`), Member (`chuyenvien.dtao@genifast.edu.vn`)
- Có ≥ 1 task với assignee = `chuyenvien.dtao@genifast.edu.vn`
- Đăng nhập với tài khoản Leader

---

### TC-I01: Hiển thị kênh thảo luận chung dự án (ban đầu rỗng)
**Steps**:
1. Mở chi tiết dự án → Click tab "Thảo luận"
2. Hoặc truy cập `/projects/{id}#discussion`
**Expected Results**:
- ✅ Tab "Thảo luận" được chọn
- ✅ Header hiển thị "Kênh thảo luận chung" với icon CommentOutlined
- ✅ Mô tả: "Trao đổi ý kiến, cập nhật tiến độ... Sử dụng @email để tag thành viên."
- ✅ CommentSection component hiển thị:
  - Ô nhập bình luận (TextArea) với placeholder "Viết bình luận..."
  - Nút "Gửi" (disabled vì chưa nhập nội dung)
  - Nút "Tải lại" (ReloadOutlined)
- ✅ Danh sách comment rỗng: hiển thị Empty "Chưa có bình luận nào"
- ✅ Input KHÔNG bị disabled (vì dự án ACTIVE)
**Backend mapping**: `GET /api/v1/projects/{projectId}/comments?page=0&size=20`
  → `CommentService.getProjectComments(projectId, pageable)`
  → `commentRepository.findByProjectIdOrderByCreatedAtDesc()`
  → Trả về Page rỗng

### TC-I02: Gửi bình luận vào dự án thành công
**Steps**:
1. Ở tab "Thảo luận", nhập nội dung: `Xin chào mọi người, dự án đã bắt đầu!`
2. Nút "Gửi" trở nên enabled (vì có nội dung)
3. Click "Gửi"
**Expected Results**:
- ✅ Nút "Gửi" hiển thị loading
- ✅ Gọi API: `POST /api/v1/projects/{projectId}/comments`
  Body: `{ content: "Xin chào mọi người, dự án đã bắt đầu!" }`
- ✅ Backend `CommentService.addComment()`:
  - Tìm projectId trong request (đã set bởi Controller)
  - Validate: `ensureProjectActiveForComment(project)` → OK (ACTIVE)
  - Validate: `checkProjectMember(project.getId(), commentUserId)` → OK (Leader là member)
  - Tạo `CommentEntity` với status = POSTED (1)
  - Gọi `notifyProjectMembersWithSettings(project, commentUser, content)`:
    - Duyệt tất cả members active ≠ người comment
    - Lấy NotificationType cho từng member:
      - user2 chưa cài đặt → mặc định ALL → **nhận thông báo**
  - `commentRepository.persist(comment)`
- ✅ Thông báo "Gửi bình luận thành công" (message.success)
- ✅ Ô nhập TextArea được xóa sạch
- ✅ Danh sách comment refresh → hiển thị 1 comment:
  | Avatar (U1) | **User 1** (truongkhoa.cntt@genifast.edu.vn) | 27/02/2026 vài giây trước |
  |          | Xin chào mọi người, dự án đã bắt đầu!                       |
  |          | [Xóa]                                                         |
- ✅ Avatar hiển thị chữ cái đầu của fullName
- ✅ Thời gian hiển thị relative ("vài giây trước") dùng dayjs.relativeTime

### TC-I03: Gửi bình luận với @mention
**Preconditions**: chuyenvien.dtao@genifast.edu.vn là thành viên, cài đặt thông báo = MENTION_ONLY
**Steps**:
1. Ở tab "Thảo luận", nhập: `@chuyenvien.dtao@genifast.edu.vn Bạn hãy review tài liệu nhé!`
2. Click "Gửi"
**Expected Results**:
- ✅ Comment được gửi thành công
- ✅ Backend `notifyProjectMembersWithSettings()`:
  - `extractMentionedUsers("@chuyenvien.dtao@genifast.edu.vn ...")` → tìm được user2
  - user2 setting = MENTION_ONLY → check `mentionedUserIds.contains(userId)` → **true**
  - user2 **nhận thông báo** (NotiRequest)
- ✅ Nội dung comment hiển thị raw text (FE chưa parse @mention thành link)
**Backend mapping**: `CommentService.extractMentionedUsers()`:
  - Regex: `@([a-zA-Z0-9._-]+)` → match "chuyenvien.dtao@genifast.edu.vn"
    (Lưu ý: regex này chỉ match phần trước @, tức "user2", không phải full email.
    Nên thực tế cần gửi `@chuyenvien.dtao@genifast.edu.vn` → regex match "user2"
    → `userRepository.findByEmail("user2")` → không tìm thấy
    → **BUG tiềm ẩn**: regex cần fix để match full email.
    Test case này document lại behavior hiện tại.)

> **Ghi chú cho Dev**: `extractMentionedUsers()` trong
> [CommentService.java](src/main/java/com/genifast/genifastadmin/service/CommentService.java)
> có regex `@([a-zA-Z0-9._-]+)` chỉ match `user2`, không match
> `chuyenvien.dtao@genifast.edu.vn` vì `@` không nằm trong character class.
> Cần cập nhật regex thành `@([a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+)` để match
> full email. Hoặc sử dụng format `@[chuyenvien.dtao@genifast.edu.vn]`.

### TC-I04: Gửi bình luận rỗng (Negative)
**Steps**:
1. Không nhập gì vào TextArea
2. Quan sát nút "Gửi"
**Expected Results**:
- ✅ Nút "Gửi" bị **disabled** (vì `content.trim().length === 0`)
- ✅ Không thể click, không gọi API

### TC-I05: Gửi bình luận khi dự án KHÔNG ACTIVE (Negative)
**Preconditions**: Org Manager đổi dự án sang COMPLETED
**Steps**:
1. Mở tab "Thảo luận"
**Expected Results**:
- ✅ TextArea bị **disabled** (prop `disabled={!isProjectActive}` truyền vào CommentSection)
- ✅ Nút "Gửi" bị **disabled**
- ✅ Danh sách comment cũ vẫn hiển thị (chỉ đọc)
- ✅ Nút "Xóa" trên mỗi comment bị ẩn hoặc disabled
**Sau test**: Đổi dự án về ACTIVE

### TC-I06: Xóa bình luận - chủ comment
**Preconditions**: Đăng nhập Leader (`truongkhoa.cntt@genifast.edu.vn`), đã có comment ở TC-H02
**Steps**:
1. Tìm comment "Xin chào mọi người, dự án đã bắt đầu!"
2. Click nút "Xóa" (icon DeleteOutlined)
3. Popconfirm hiển thị: "Xóa bình luận này?"
4. Click "Đồng ý"
**Expected Results**:
- ✅ Gọi API: `DELETE /api/v1/projects/comments/{commentId}`
- ✅ Backend `CommentService.deleteComment()`:
  - Check `isOwner = comment.getUser().getId().equals(userId)` → **true**
  - Set `comment.setStatus(CommentStatus.DELETED.getCode())` → status = 3
  - `commentRepository.merge(comment)`
- ✅ Thông báo "Xóa bình luận thành công"
- ✅ Danh sách refresh:
  - Comment bị xóa vẫn hiển thị nhưng content thay đổi:
    - Nội dung: "_Bình luận đã bị xóa_" (italic, text secondary)
    - `is_deleted = true` → FE kiểm tra và hiện placeholder
  - **HOẶC** FE ẩn hoàn toàn comment đã xóa (tùy implementation)
**Backend response**: `204 No Content`

### TC-I07: Xóa bình luận - Leader xóa comment của member khác
**Preconditions**:
- Đăng nhập `chuyenvien.dtao@genifast.edu.vn` (Member) → gửi 1 comment
- Đăng nhập lại `truongkhoa.cntt@genifast.edu.vn` (Leader)
**Steps**:
1. Tìm comment của user2
2. Click "Xóa" → Confirm
**Expected Results**:
- ✅ Backend check `isLeader = true` (vì user1 là Trưởng dự án)
- ✅ Xóa thành công (soft delete)
**Backend mapping**: `CommentService.deleteComment()`:
  - `isOwner = false`
  - `isLeader = projectMemberRepository.findActiveByUserIdAndProjectId(...)
    .map(m -> "Trưởng dự án".equals(m.getProjectRole().getName()))` → **true**
  - `!isOwner && !isLeader` → **false** → cho phép xóa

### TC-I08: Xóa bình luận - Member xóa comment của người khác (Negative)
**Preconditions**: Đăng nhập `chuyenvien.dtao@genifast.edu.vn` (Member)
**Steps**:
1. Tìm comment của user1 (Leader)
2. Click "Xóa" (nếu hiển thị) → Confirm
**Expected Results**:
- ✅ Backend trả lỗi 403: "Chỉ người viết comment hoặc Trưởng dự án mới được xóa bình luận."
- ✅ Hiển thị message.error
- ✅ **HOẶC**: FE ẩn nút "Xóa" cho comment không phải của mình
  (check `comment.user_id === currentUser.id || isLeader`)

### TC-I09: Bình luận vào Task (trong TaskDetailDrawer)
**Preconditions**: Có task "Thiết kế DB" với assignee = chuyenvien.dtao@genifast.edu.vn
**Steps**:
1. Ở tab "Công việc" → Click vào task "Thiết kế DB"
2. TaskDetailDrawer mở ra → Click tab "Bình luận"
3. Nhập: `Thiết kế xong phần Users chưa?`
4. Click "Gửi"
**Expected Results**:
- ✅ Gọi API: `POST /api/v1/projects/tasks/{taskId}/comments`
  Body: `{ content: "Thiết kế xong phần Users chưa?" }`
- ✅ Backend `CommentService.addComment()` [CASE 2: TASK]:
  - `request.getTaskId()` != null → vào CASE 2
  - `ensureProjectActiveForComment(task.getProject())` → OK
  - `checkProjectMember(task.getProject().getId(), commentUserId)` → OK
  - `comment.setTask(task)` + `comment.setProject(task.getProject())`
  - `notifyTaskAssignee(task, commentUser, content)`:
    - `task.getAssignee()` = user2 (≠ commenter user1) → gửi NotiRequest
- ✅ Thông báo "Gửi bình luận thành công"
- ✅ Comment hiển thị trong list:
  | Avatar (U1) | **User 1** | vài giây trước |
  |           | Thiết kế xong phần Users chưa? |

### TC-I10: Reply bình luận (parentCommentId)
**Preconditions**: Đã có comment ở TC-H09
**Steps**:
1. (Nếu FE hỗ trợ reply UI) Click nút "Trả lời" trên comment TC-H09
2. Nhập: `Đã xong phần Users và Roles rồi ạ.`
3. Click "Gửi"
**Expected Results**:
- ✅ Gọi API: `POST /api/v1/projects/tasks/{taskId}/comments`
  Body: `{ content: "...", parentCommentId: <comment_id_TC-H09> }`
- ✅ Backend: `comment.setParentComment(parent)` → lưu mối quan hệ cha-con
- ✅ Response: CommentPageResponse có `parent_comment_id` = ID comment TC-H09
- ✅ FE hiển thị reply kèm indicator "trả lời user1"

> **Lưu ý**: CommentSection hiện tại CHƯA có UI reply trực quan.
> parentCommentId vẫn được hỗ trợ bởi backend, FE có thể bổ sung sau.
> Test case này xác nhận API hoạt động đúng nếu FE gửi parentCommentId.

### TC-I11: Load thêm bình luận (phân trang)
**Preconditions**: Có > 20 comments cho dự án
**Steps**:
1. Ở tab "Thảo luận"
2. Scroll/click "Xem thêm" hoặc phân trang
**Expected Results**:
- ✅ Lần đầu: `GET /api/v1/projects/{projectId}/comments?page=0&size=20`
  → Trả về 20 comments mới nhất
- ✅ Khi load thêm: `page=1&size=20` → 20 comments tiếp theo
- ✅ `totalElements` và `totalPages` hiển thị đúng

### TC-I12: Bình luận bởi user không phải member dự án (Negative)
**Preconditions**: Đăng nhập user3 (chưa được add vào dự án)
**Steps**:
1. Call API trực tiếp: `POST /api/v1/projects/{projectId}/comments`
   Body: `{ content: "Test xâm nhập" }`
**Expected Results**:
- ✅ Backend `checkProjectMember()`:
  - `existsByUserIdAndProjectIdAndStatus(userId, projectId, 1)` → **false**
  - Check OrgManager → **false**
  - Throw: "Bạn không phải thành viên dự án này."
- ✅ Response: 403 Forbidden hoặc 400

---

# ============================================================
# PHẦN J: CÀI ĐẶT THÔNG BÁO CÁ NHÂN (NOTIFICATION SETTINGS)
# ============================================================
#
# Frontend: NotificationSettingTab.jsx
#
# Backend APIs (NotificationSettingController.java):
# - GET  /api/v1/notification-settings/my-settings
#     → NotificationSettingService.getMySettings()
#     → settingRepository.findByUserId(userId)
#     → Response: List<NotificationSettingResponse>
#     → NotificationSettingResponse: { id, projectId, projectName,
#       notificationType (String), description }
#
# - PUT  /api/v1/notification-settings
#     → NotificationSettingService.updateSetting(request)
#     → Body: NotificationSettingRequest { projectId, notificationType }
#     → notificationType: String ("ALL" | "MENTION_ONLY" | "NONE")
#     → Tìm setting cũ → update hoặc tạo mới
#
# NotificationType enum (NotificationType.java):
# - ALL: code="ALL", description="Nhận tất cả thông báo"
# - MENTION_ONLY: code="MENTION_ONLY", description="Chỉ nhận khi được @mention"
# - NONE: code="NONE", description="Tắt thông báo"
#
# UserNotificationSettingEntity:
# - user (ManyToOne → UserEntity)
# - project (ManyToOne → ProjectEntity)
# - notificationType (String)
# - updatedAt (LocalDateTime)
# - Unique constraint: (user_id, project_id)
#
# Default behavior:
# - Nếu user chưa cài đặt cho project → mặc định ALL
# - NotificationSettingService.getNotificationTypeForUser() return ALL nếu không tìm thấy
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN J

- Dự án ACTIVE
- Đăng nhập thành viên bất kỳ (Leader hoặc Member đều test được)
- Ở trang chi tiết dự án → Tab **"Thông báo"**

---

### TC-J01: Hiển thị tab cài đặt thông báo (lần đầu - chưa cài)
**Steps**:
1. Click tab "Thông báo" (hoặc truy cập `/projects/{id}#notifications`)
**Expected Results**:
- ✅ Tab "Thông báo" (BellOutlined) được chọn
- ✅ Card header: "Cài đặt thông báo cá nhân" với icon BellOutlined
- ✅ Mô tả: "Tùy chỉnh cách bạn nhận thông báo trong dự án [tên dự án]..."
- ✅ Card "Cài đặt hiện tại":
  | Dự án | Dự án Kiểm thử FE 001 - Updated |
  | Loại thông báo | Tag xanh: "Nhận tất cả thông báo" (mặc định ALL) |
  | Mô tả | "Bạn sẽ nhận thông báo cho MỌI bình luận mới..." |
- ✅ Card "Thay đổi cài đặt":
  - 3 Radio options dạng Card (ALL, MENTION_ONLY, NONE)
  - Option "ALL" được chọn (border xanh)
  - Nút "Lưu cài đặt" bị **disabled** (chưa thay đổi)
- ✅ Alert hướng dẫn @mention hiển thị
**Backend mapping**: `GET /api/v1/notification-settings/my-settings`
  → `NotificationSettingService.getMySettings()`
  → `settingRepository.findByUserId(userId)` → rỗng (chưa cài)
  → FE nhận list rỗng → `projectSetting = undefined` → default ALL

### TC-J02: Thay đổi cài đặt thành MENTION_ONLY
**Steps**:
1. Click vào card "Chỉ khi được @mention" (MENTION_ONLY)
**Expected Results**:
- ✅ Radio option MENTION_ONLY được chọn (border cam)
- ✅ Alert warning xuất hiện: "Bạn có thay đổi chưa lưu. Nhấn 'Lưu cài đặt' để áp dụng."
- ✅ Nút "Lưu cài đặt" trở nên **enabled** (hasChanges = true)
- ✅ Nút "Hoàn tác" hiển thị
- ✅ **CHƯA** gọi API (chỉ thay đổi local state)

### TC-J03: Click "Hoàn tác" (Reset)
**Steps**:
1. Đã chọn MENTION_ONLY (TC-I02)
2. Click "Hoàn tác"
**Expected Results**:
- ✅ Quay lại ALL (giá trị đã save)
- ✅ Alert warning biến mất
- ✅ Nút "Lưu cài đặt" bị disabled lại
- ✅ Nút "Hoàn tác" ẩn đi

### TC-J04: Lưu cài đặt MENTION_ONLY thành công
**Steps**:
1. Chọn MENTION_ONLY
2. Click "Lưu cài đặt"
**Expected Results**:
- ✅ Nút hiển thị loading (saving state)
- ✅ Gọi API: `PUT /api/v1/notification-settings`
  Body: `{ projectId: <id>, notificationType: "MENTION_ONLY" }`
- ✅ Backend `NotificationSettingService.updateSetting()`:
  - `settingRepository.findByUserIdAndProjectId(userId, projectId)` → OptionalEmpty
  - Tạo mới `UserNotificationSettingEntity`:
    - user = currentUser
    - project = foundProject
    - notificationType = "MENTION_ONLY"
    - updatedAt = now()
  - `settingRepository.persist(setting)`
- ✅ Thông báo: `Đã cập nhật thông báo: "Chỉ khi được @mention".`
- ✅ Card "Cài đặt hiện tại" cập nhật:
  | Loại thông báo | Tag cam: "Chỉ khi được @mention" |
  | Mô tả | "Bạn chỉ nhận thông báo khi ai đó sử dụng @email_của_bạn..." |
- ✅ Nút "Lưu cài đặt" bị disabled lại (đã save xong)
- ✅ Alert warning biến mất

### TC-J05: Đổi thành NONE (tắt thông báo)
**Steps**:
1. Chọn "Tắt thông báo" (NONE)
2. Click "Lưu cài đặt"
**Expected Results**:
- ✅ API: `PUT /api/v1/notification-settings`
  Body: `{ projectId: <id>, notificationType: "NONE" }`
- ✅ Backend: Tìm thấy setting cũ → cập nhật notificationType = "NONE"
  (`settingRepository.findByUserIdAndProjectId()` → found → update)
- ✅ Thông báo: `Đã cập nhật thông báo: "Tắt thông báo".`
- ✅ Card "Cài đặt hiện tại":
  | Loại thông báo | Tag mặc định: "Tắt thông báo" |

### TC-J06: Verify NONE setting - gửi comment mà user NONE không nhận
**Preconditions**:
- user2 đã cài NONE cho dự án (TC-I05 đăng nhập bằng user2)
- Đăng nhập lại bằng user1 (Leader)
**Steps**:
1. Bình luận trong tab "Thảo luận": `Test thông báo NONE`
**Expected Results**:
- ✅ Backend `notifyProjectMembersWithSettings()`:
  - Duyệt members: user2 → `getNotificationTypeForUser(user2Id, projectId)` → NONE
  - `switch(NONE)` → `shouldNotify = false`
  - user2 **KHÔNG nhận** thông báo
- ✅ Comment vẫn được lưu thành công (không ảnh hưởng post comment)

### TC-J07: Đổi lại ALL
**Steps**:
1. Chọn "Nhận tất cả thông báo" (ALL)
2. Click "Lưu cài đặt"
**Expected Results**:
- ✅ Cập nhật thành công
- ✅ Backend update setting: notificationType = "ALL"

### TC-J08: Cài đặt không thay đổi - click Lưu (No-op)
**Steps**:
1. Giá trị hiện tại: ALL
2. Không thay đổi gì
3. Nút "Lưu cài đặt" đã bị **disabled**
4. Thử click (không thể)
**Expected Results**:
- ✅ Nút disabled → không gọi API
- ✅ Nếu bằng cách nào đó gọi handleSave() → message.info "Cài đặt không thay đổi."

### TC-J09: Load settings cho nhiều dự án
**Preconditions**: User là thành viên của 2+ dự án, đã cài đặt khác nhau cho từng dự án
**Steps**:
1. Mở dự án A → tab "Thông báo" → cài MENTION_ONLY
2. Mở dự án B → tab "Thông báo" → cài NONE
3. Quay lại dự án A → tab "Thông báo"
**Expected Results**:
- ✅ Dự án A hiển thị: MENTION_ONLY (đúng setting riêng)
- ✅ Dự án B hiển thị: NONE (đúng setting riêng)
- ✅ API `my-settings` trả về cả 2 settings, FE filter theo `project.id`
**Backend mapping**: `getMySettings()` → `findByUserId(userId)` → List gồm cả 2 projects

---

# ============================================================
# PHẦN K: TÍCH HỢP END-TO-END (E2E INTEGRATION TESTS)
# ============================================================

## TC-K01: Luồng hoàn chỉnh - Tạo dự án → Upload doc → Comment
**Steps**:
1. Org Manager đăng nhập → Tạo dự án "E2E Test Project"
   → Assign Leader = user1
2. user1 đăng nhập → Chi tiết dự án → Thêm user2 làm thành viên
3. Tab "Tài liệu" → Upload file PDF "Tài liệu E2E"
4. Tab "Thảo luận" → Comment: `@chuyenvien.dtao@genifast.edu.vn Xem tài liệu mới nhé!`
5. user2 đăng nhập → Mở dự án → Tab "Thảo luận" → Thấy comment
6. user2 → Tab "Thông báo" → Đổi sang NONE
7. user1 đăng nhập → Comment: "Update tiến độ 50%"
8. user2 ko nhận notification
**Expected Results**: Tất cả step hoạt động đúng theo đặc tả

## TC-K02: Luồng Task hoàn chỉnh - Task + Comment + Attachments
**Steps**:
1. Leader tạo task "Thiết kế API" → Assign user2
2. user2 đăng nhập → Chi tiết task → Tab "Bình luận" → Comment "Đã bắt đầu"
3. Leader → Chi tiết task → Tab "Thông tin" → Đính kèm tài liệu
4. Leader → Tab "Bình luận" → Comment "Review xong chưa?"
5. user2 nhận notification (vì là assignee)
6. Leader → Gỡ tài liệu khỏi task
**Expected Results**: Tất cả step hoạt động đúng

## TC-K03: Luồng đầy đủ vòng đời dự án
**Steps**:
1. Org Manager tạo dự án → ACTIVE
2. Leader thêm members, tạo roles, tasks, upload docs, comment
3. Org Manager đổi status → COMPLETED
4. Verify: TẤT CẢ action ghi bị disabled/chặn (add member, create task,
   upload doc, comment)
5. Org Manager đổi status → ACTIVE
6. Verify: TẤT CẢ action ghi hoạt động lại
7. Org Manager xóa dự án (soft delete)
8. Verify: Dự án không còn trong danh sách mặc định
**Expected Results**: Vòng đời dự án hoạt động đúng quy trình

---

# ============================================================
# PHẦN L: THÔNG BÁO REALTIME (REALTIME NOTIFICATIONS)
# ============================================================
#
# Tính năng thông báo realtime sử dụng WebSocket (STOMP over SockJS)
# để push notification từ Backend đến Frontend ngay lập tức khi có
# sự kiện xảy ra (comment mới, task được giao, etc.)
#
# Frontend Components:
# - NotificationBell.jsx      : Bell icon với badge count + dropdown list
# - NotificationContext.jsx   : Global state quản lý notifications
# - useNotificationWebSocket.js: Hook kết nối WebSocket + subscribe
# - websocketService.js       : SockJS + STOMP client singleton
# - notificationApi.js        : REST APIs cho notifications
#
# Backend (tham khảo):
# - WebSocketConfig.java      : Cấu hình /ws endpoint + STOMP broker
# - NotificationController.java: REST endpoints
# - NotificationService.java  : Business logic + push via SimpMessagingTemplate
#
# WebSocket Topics/Queues:
# - /user/queue/notifications : Personal notifications (user-specific)
# - /topic/project/{projectId}: Project-wide broadcasts
#
# REST APIs (NotificationController):
# - GET    /api/v1/notifications           → getNotifications(pageable)
# - GET    /api/v1/notifications/unread-count → getUnreadCount()
# - PATCH  /api/v1/notifications/{id}/read → markAsRead(id)
# - PATCH  /api/v1/notifications/read-all  → markAllAsRead()
#
# NotificationResponse fields:
# - id, title, content, type (String: COMMENT, TASK_ASSIGNED, etc.)
# - isRead (boolean), referenceId, referenceType
# - projectId, projectName, createdAt
# - actionUrl (deep link để navigate)
# ============================================================

## ĐIỀU KIỆN TIÊN QUYẾT CHO PHẦN L

- Backend Spring Boot đang chạy với WebSocket enabled (port 8098)
- Frontend đang chạy (port 5173)
- Đã có dự án ACTIVE với ≥ 2 thành viên (để test cross-user notifications)
- User 1: `truongkhoa.cntt@genifast.edu.vn` (Leader)
- User 2: `chuyenvien.dtao@genifast.edu.vn` (Member, cài đặt thông báo = ALL)
- Có task với assignee = User 2

---

### TC-L01: WebSocket kết nối thành công sau đăng nhập
**Mục đích**: Kiểm tra WebSocket connection được thiết lập sau khi user login
**Preconditions**: Chưa đăng nhập, ở trang /login
**Steps**:
1. Mở Browser DevTools → Có thể mở tab "Network" filter "WS" (WebSocket)
2. Đăng nhập với `truongkhoa.cntt@genifast.edu.vn`
3. Sau khi redirect về `/projects`, chờ 1-2 giây
**Expected Results**:
- ✅ Network tab hiện WebSocket connection đến `/ws` endpoint
- ✅ Console không có lỗi WebSocket connection failed
- ✅ STOMP handshake thành công (CONNECTED frame)
- ✅ `useNotificationWebSocket` hook:
  - `websocketService.connect(token)` được gọi với JWT token
  - `stompClient.subscribe('/user/queue/notifications', callback)` thành công
- ✅ `NotificationContext` state:
  - `isConnected = true`
  - `connectionStatus = 'connected'` (hoặc tương đương)
**Frontend mapping**:
  - `NotificationContext.jsx` → `useNotificationWebSocket()` hook
  - `websocketService.js` → `connect(token)` → SockJS → STOMP

### TC-L02: Hiển thị NotificationBell trong Header
**Preconditions**: Đã đăng nhập, WebSocket connected
**Steps**:
1. Quan sát Header (AppLayout)
**Expected Results**:
- ✅ Icon chuông (BellOutlined) hiển thị bên cạnh avatar/tên user
- ✅ Badge count hiển thị số thông báo chưa đọc:
  - Nếu = 0 → Badge ẩn hoặc hiển thị "0"
  - Nếu ≥ 1 → Badge màu đỏ với số (VD: "3")
  - Nếu ≥ 99 → Hiển thị "99+"
- ✅ Hover icon → cursor pointer
**Frontend mapping**: `NotificationBell.jsx` component
  → `useNotification()` hook lấy `unreadCount` từ Context

### TC-L03: Lấy danh sách thông báo ban đầu (REST API)
**Preconditions**: Đăng nhập thành công
**Steps**:
1. Quan sát Network tab sau khi login
**Expected Results**:
- ✅ Gọi API: `GET /api/v1/notifications?page=0&size=20`
  → Load 20 thông báo mới nhất của user
- ✅ Gọi API: `GET /api/v1/notifications/unread-count`
  → Lấy số thông báo chưa đọc để hiển thị badge
- ✅ `NotificationContext` state được update:
  - `notifications = [...]` (mảng NotificationResponse)
  - `unreadCount = <number>`
**Backend mapping**: `NotificationController.getNotifications()`
  → `NotificationService.getNotifications(userId, pageable)`

### TC-L04: Mở dropdown danh sách thông báo
**Steps**:
1. Click vào icon chuông (NotificationBell)
**Expected Results**:
- ✅ Dropdown/Popover mở ra (width ~350px)
- ✅ Header dropdown: "Thông báo" + nút "Đánh dấu tất cả đã đọc"
- ✅ Danh sách thông báo hiển thị (scroll nếu nhiều):
  | Mỗi item gồm:                                                |
  |-------------------------------------------------------------|
  | [Avatar] | **Title** (bold nếu chưa đọc)                     |
  |          | Content (1-2 dòng, truncate nếu dài)              |
  |          | Thời gian relative (VD: "2 phút trước")           |
  |          | Dot indicator nếu chưa đọc (isRead = false)       |
  |-------------------------------------------------------------|
- ✅ Nếu không có thông báo → Empty state: "Không có thông báo mới"
- ✅ Footer: "Xem tất cả" → Navigate đến trang notifications (nếu có)
**Frontend mapping**: `NotificationBell.jsx` → Dropdown/Popover component
  → Map `notifications` array từ Context

### TC-L05: Nhận thông báo realtime khi có comment mới
**Mục đích**: Test WebSocket push notification hoạt động
**Preconditions**:
- User 1 đăng nhập trên Browser 1
- User 2 đăng nhập trên Browser 2
- User 2 cài đặt thông báo = ALL cho dự án
**Steps**:
1. User 1: Mở dự án → Tab "Thảo luận" → Gửi comment: "Test realtime notification"
**Expected Results cho User 2 (Browser 2)**:
- ✅ **Không cần refresh**, trong vòng 1-3 giây:
  - Badge count trên NotificationBell **tăng lên 1**
  - Nếu dropdown đang mở → thông báo mới xuất hiện ở đầu danh sách
- ✅ Thông báo mới hiển thị:
  - Title: "[User 1 name] đã bình luận"
  - Content: preview nội dung comment (truncate)
  - Thời gian: "vài giây trước"
  - Indicator: chưa đọc (dot màu xanh/đỏ)
**Backend flow**:
  - User 1 POST comment → `CommentService.addComment()`
  - → `notifyProjectMembersWithSettings()`
  - → `notificationService.createAndPush(user2, notification)`
  - → `simpMessagingTemplate.convertAndSendToUser(user2.email, "/queue/notifications", noti)`
**Frontend flow**:
  - `useNotificationWebSocket` subscription callback triggered
  - → `onMessage(notification)` → update Context state
  - → `unreadCount++`, `notifications.unshift(newNoti)`
  - → NotificationBell re-render với badge mới

### TC-L06: Nhận thông báo realtime khi được giao task
**Preconditions**:
- User 2 đăng nhập, watching dashboard
- User 1 (Leader) đăng nhập trên browser khác
**Steps**:
1. User 1: Tạo task mới → Giao cho User 2 (assignee)
   Hoặc: Sửa task → Đổi assignee từ "Chưa giao" thành User 2
**Expected Results cho User 2**:
- ✅ **Realtime**: Badge count tăng + thông báo mới xuất hiện
- ✅ Title: "Bạn được giao công việc mới"
- ✅ Content: "[Task title] trong dự án [Project name]"
- ✅ Nếu click vào notification → Navigate đến chi tiết task
  (sử dụng `actionUrl` từ NotificationResponse)
**Backend mapping**: `ProjectService.createTask()` hoặc `updateTaskDetails()`
  → `notificationService.notifyTaskAssignee(task, assigner)`
  → Push via WebSocket

### TC-L07: Đánh dấu một thông báo đã đọc (click vào notification)
**Preconditions**: Có ≥ 1 thông báo chưa đọc trong dropdown
**Steps**:
1. Mở dropdown thông báo
2. Click vào một thông báo chưa đọc (có dot indicator)
**Expected Results**:
- ✅ Gọi API: `PATCH /api/v1/notifications/{id}/read`
- ✅ Backend: `notification.setIsRead(true)` + save
- ✅ Frontend:
  - Dot indicator biến mất (isRead = true)
  - Badge count giảm 1
  - Title không còn bold
- ✅ Nếu notification có `actionUrl` → Navigate đến URL đó
  (VD: `/projects/123#tasks?taskId=456`)
**Backend mapping**: `NotificationController.markAsRead(id)`
  → `NotificationService.markAsRead(id, userId)`

### TC-L08: Đánh dấu tất cả thông báo đã đọc
**Preconditions**: Có ≥ 3 thông báo chưa đọc
**Steps**:
1. Mở dropdown thông báo
2. Click nút "Đánh dấu tất cả đã đọc" ở header dropdown
**Expected Results**:
- ✅ Confirm dialog xuất hiện (optional): "Đánh dấu tất cả thông báo đã đọc?"
- ✅ Gọi API: `PATCH /api/v1/notifications/read-all`
- ✅ Backend: Update tất cả notifications của user → isRead = true
- ✅ Frontend:
  - Badge count = 0 (biến mất hoặc hiện "0")
  - Tất cả notification items không còn dot indicator
  - Tất cả titles không còn bold
- ✅ Thông báo toast: "Đã đánh dấu tất cả thông báo đã đọc"
**Backend mapping**: `NotificationController.markAllAsRead()`
  → `NotificationService.markAllAsRead(userId)`

### TC-L09: Deep link từ notification đến comment cụ thể
**Mục đích**: Test navigation chính xác đến context của notification
**Preconditions**:
- Có notification về comment trong task
- Notification có `actionUrl = /projects/123#tasks?taskId=456&tab=comments&commentId=789`
**Steps**:
1. Click vào notification đó
**Expected Results**:
- ✅ Navigate đến `/projects/123`
- ✅ Hash `#tasks` → Tab "Công việc" được chọn
- ✅ Query `taskId=456` → `TaskDetailDrawer` mở ra
- ✅ Query `tab=comments` → Tab "Bình luận" trong drawer được chọn
- ✅ Query `commentId=789` → Scroll đến comment đó + highlight
  (CommentSection scroll vào view, comment có background highlight tạm thời)
**Frontend mapping**: `ProjectDetailPage.jsx`:
  - `useLocation()` parse hash + query params
  - Set `initialTaskId`, `initialTaskTab`, `initialCommentId`
  - Truyền xuống `TaskDetailDrawer` → `CommentSection`
  - `CommentSection` useEffect scroll đến `commentId`

### TC-L10: WebSocket reconnect khi mất kết nối
**Mục đích**: Test khả năng tự động reconnect của WebSocket
**Steps**:
1. Đăng nhập → WebSocket connected
2. **Giả lập mất kết nối**:
   - Option A: Tắt network một vài giây rồi bật lại
   - Option B: Backend restart (docker restart / IDE restart)
   - Option C: DevTools → Network → Offline mode → Online mode
3. Chờ 5-10 giây
**Expected Results**:
- ✅ Console log: "WebSocket disconnected" hoặc tương đương
- ✅ `websocketService` tự động retry connect:
  - Retry với exponential backoff (1s, 2s, 4s, ...)
  - Max retries (VD: 5 lần)
- ✅ Khi network khôi phục:
  - WebSocket reconnect thành công
  - Console log: "WebSocket reconnected"
  - `isConnected` state trở lại `true`
- ✅ Sau reconnect:
  - Subscribe lại `/user/queue/notifications`
  - Sync lại unreadCount bằng REST API call
  - Notifications mới trong thời gian disconnect được fetch lại
**Frontend mapping**: `websocketService.js`:
  - `onStompError`, `onWebSocketClose` handlers
  - `reconnect()` method với retry logic

---

## TÓM TẮT PHẦN L

| TC ID | Chủ đề | Loại test |
|-------|--------|-----------|
| TC-L01 | WebSocket kết nối thành công | Connection |
| TC-L02 | Hiển thị NotificationBell | UI |
| TC-L03 | Lấy danh sách thông báo (REST) | API Integration |
| TC-L04 | Mở dropdown thông báo | UI Interaction |
| TC-L05 | Nhận realtime khi có comment | WebSocket Push |
| TC-L06 | Nhận realtime khi được giao task | WebSocket Push |
| TC-L07 | Mark single notification read | API + UI Update |
| TC-L08 | Mark all notifications read | API + UI Update |
| TC-L09 | Deep link navigation | Routing + Scroll |
| TC-L10 | WebSocket auto reconnect | Resilience |

**Tổng: 10 test cases**

---