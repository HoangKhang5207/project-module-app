# 📋 Mô đun Quản lý Dự án / Time-bound Group - Frontend
# Project Management Module - Frontend Application

> Giao diện web quản lý dự án / tổ công tác theo thời gian (time-bound group)
> thuộc hệ thống **DMS Genifast** - Document Management System.

---

## 📑 Mục lục / Table of Contents

1. [Tổng quan / Overview](#1-tổng-quan--overview)
2. [Kiến trúc / Architecture](#2-kiến-trúc--architecture)
3. [Công nghệ / Tech Stack](#3-công-nghệ--tech-stack)
4. [Cài đặt & Khởi chạy / Setup & Run](#4-cài-đặt--khởi-chạy--setup--run)
5. [Cấu trúc thư mục / Folder Structure](#5-cấu-trúc-thư-mục--folder-structure)
6. [API Mapping chi tiết / Detailed API Mapping](#6-api-mapping-chi-tiết--detailed-api-mapping)
7. [Luồng nghiệp vụ / Business Flows](#7-luồng-nghiệp-vụ--business-flows)
8. [Phân quyền RBAC / RBAC Authorization](#8-phân-quyền-rbac--rbac-authorization)
9. [Kiểm thử / Testing](#9-kiểm-thử--testing)
10. [Quy ước code / Code Conventions](#10-quy-ước-code--code-conventions)

---

## 1. Tổng quan / Overview

### Mục đích / Purpose

Mô đun này cung cấp giao diện web để quản lý **dự án / tổ công tác theo thời gian**
(time-bound group) trong tổ chức. Dự án tập hợp người dùng từ nhiều phòng ban để
triển khai một nhiệm vụ cụ thể trong khoảng thời gian xác định.

This module provides a web interface for managing **projects / time-bound groups**
within an organization. A project gathers users from multiple departments to execute
a specific mission within a defined time period.

### Tính năng chính / Key Features

| # | Tính năng | Mô tả | Component chính |
|---|-----------|-------|-----------------|
| 1 | **Quản lý dự án** | CRUD, tìm kiếm, lọc, phân trang, vòng đời status | `ProjectListPage`, `ProjectDetailPage` |
| 2 | **Quản lý thành viên** | Thêm/xóa member, đổi vai trò, chuyển quyền Leader | `MemberListTab`, `AddMemberModal` |
| 3 | **Quản lý vai trò** | CRUD custom roles + permissions matrix | `RoleListTab`, `CreateRoleModal` |
| 4 | **Quản lý công việc** | Tạo task, giao việc, cập nhật trạng thái, hạn chót | `TaskListTab`, `TaskDetailDrawer` |
| 5 | **Quản lý tài liệu** | Upload/xem tài liệu dự án, đính kèm task | `ProjectDocumentTab`, `AttachDocumentModal` |
| 6 | **Bình luận** | Thảo luận chung dự án + bình luận task, @mention | `CommentSection`, `MentionAutoComplete` |
| 7 | **Thông báo** | Cài đặt thông báo cá nhân (ALL/MENTION_ONLY/NONE) | `NotificationSettingTab` |
| 8 | **Xác thực** | Đăng nhập JWT, bảo vệ routes, quản lý session | `LoginPage`, `AuthContext` |
| 9 | **Thông báo Realtime** | WebSocket notifications, badge count, dropdown list | `NotificationBell`, `NotificationContext` |

### Trạng thái dự án (Project Status)

```
                    ┌──────────────────────────────────────────────┐
                    │                  ACTIVE (1)                   │
                    │           (Đang hoạt động)                    │
                    └──────────────────┬───────────────────────────┘
                                       │
           ┌───────────────────────────┼───────────────────────────┐
           │                           │                           │
           ▼                           ▼                           ▼
  ┌─────────────────┐        ┌─────────────────┐        ┌─────────────────┐
  │  COMPLETED (2)  │        │   EXPIRED (3)   │        │   DELETED (4)   │
  │ (Đã hoàn thành) │        │   (Hết hạn)     │        │   (Đã xóa)      │
  └────────┬────────┘        └────────┬────────┘        └────────┬────────┘
           │                          │                          │
           │ reactivate()             │ reactivate()             │ restore()
           │ (optional newEndDate)    │ (REQUIRED newEndDate)    │
           │                          │                          │
           └──────────────────────────┴──────────────────────────┘
                                       │
                                       ▼
                    ┌──────────────────────────────────────────────┐
                    │                  ACTIVE (1)                   │
                    │        (Org Manager tái kích hoạt)           │
                    └──────────────────────────────────────────────┘

Ghi chú:
- Scheduler tự động: ACTIVE → EXPIRED khi endDate < now (1h sáng mỗi ngày)
- Org Manager deleteProject(): ACTIVE → DELETED (soft-delete)
- Org Manager updateProjectStatus(): ACTIVE ↔ COMPLETED/EXPIRED/DELETED
- Org Manager restoreProject(): DELETED → ACTIVE (bypass ABAC)
- Org Manager reactivateProject(): COMPLETED/EXPIRED → ACTIVE (bypass ABAC)
```

### Trạng thái Task (Task Status)

```
TODO (1) ──→ IN_PROGRESS (2) ──→ COMPLETED (3)
               │                      │
               └──→ TODO (1)          └──→ IN_PROGRESS (2)
```

---

## 2. Kiến trúc / Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      Frontend (React + Vite)                             │
│  ┌──────────────┐ ┌────────────────┐ ┌────────────────────────────────┐ │
│  │    Pages     │ │   Components   │ │          API Layer             │ │
│  │ Login        │ │ ProjectList    │ │ axiosInstance.js                │ │
│  │ Projects     │ │ Members        │ │ projectApi.js                   │ │
│  │              │ │ Roles          │ │ projectMemberApi.js             │ │
│  │              │ │ Tasks          │ │ projectRoleApi.js               │ │
│  │              │ │ Documents      │ │ projectTaskApi.js               │ │
│  │              │ │ Comments       │ │ projectInteractionApi.js        │ │
│  │              │ │ Settings       │ │ notificationSettingApi.js       │ │
│  │              │ │                │ │ notificationApi.js (REST+WS)    │ │
│  └──────────────┘ └────────────────┘ └─────────────┬──────────────────┘ │
│                                                    │                      │
│  ┌─────────────────────────────────────────────────┼────────────────────┐│
│  │                   Contexts & Hooks               │                    ││
│  │  AuthContext ──── NotificationContext ──── useNotificationWebSocket  ││
│  │                          │                                            ││
│  │  useMentionSuggestions ──┘                                            ││
│  └─────────────────────────────────────────────────┼────────────────────┘│
│                                       HTTP/REST    │   WebSocket (STOMP) │
└───────────────────────────────────────────────────┼─────────────────────┘
                                                    │
                    ┌───────────────────────────────┴───────────────────────┐
                    │                                                       │
                    ▼                                                       ▼
┌─────────────────────────────────────────┐  ┌─────────────────────────────────┐
│     Backend REST (port 8098)            │  │   Backend WebSocket (port 8098) │
│  ┌───────────────────┐ ┌──────────────┐ │  │  ┌─────────────────────────┐    │
│  │   Controllers     │ │  Services    │ │  │  │  WebSocketConfig        │    │
│  │ ProjectController │ │ ProjectSvc   │ │  │  │  /ws endpoint           │    │
│  │ CommentController │ │ CommentSvc   │ │  │  │  STOMP over SockJS      │    │
│  │ NotificationCtrl  │ │ NotificationS│ │  │  │                         │    │
│  │ DocumentController│ │ DocumentSvc  │ │  │  │  Topics:                │    │
│  └───────────────────┘ └──────────────┘ │  │  │  /user/queue/notif      │    │
│               │                │        │  │  │  /topic/project/{id}    │    │
│               ▼                ▼        │  │  └─────────────────────────┘    │
│  ┌──────────────────────────────────────┤  └─────────────────────────────────┘
│  │         PostgreSQL Database          │
│  └──────────────────────────────────────┘
└─────────────────────────────────────────┘
```

---

## 3. Công nghệ / Tech Stack

### Frontend

| Thư viện | Phiên bản | Mục đích |
|----------|-----------|---------|
| **React** | 19.x | UI Library |
| **Vite** | 6.x | Build tool & dev server |
| **Ant Design** (antd) | 5.x | Component library (Table, Modal, Form, ...) |
| **React Router** | 7.x | Client-side routing & navigation |
| **Axios** | 1.x | HTTP client (gọi REST API) |
| **Day.js** | 1.x | Date formatting & manipulation |

### Backend (Tham khảo)

| Thư viện | Phiên bản | Mục đích |
|----------|-----------|---------|
| **Spring Boot** | 3.x | Application framework |
| **Spring Security** | 6.x | Authentication (JWT) + Authorization (RBAC) |
| **Spring Data JPA** | 3.x | ORM & database access |
| **PostgreSQL** | 15.x+ | Relational database |
| **MapStruct** | 1.5.x | Entity ↔ DTO mapping |

---

## 4. Cài đặt & Khởi chạy / Setup & Run

### Yêu cầu hệ thống / Prerequisites

```
Node.js ≥ 18.x
npm ≥ 9.x (hoặc yarn ≥ 1.22)
Backend Java chạy tại http://localhost:8098
```

### Bước 1: Clone & Install

```bash
# Clone repository
git clone <repository-url>
cd project-module-app

# Cài đặt dependencies
npm install
```

### Bước 2: Cấu hình môi trường / Environment Configuration

Tạo file `.env` (hoặc `.env.local`) tại thư mục gốc:

```bash
# filepath: .env
# Backend API base URL
VITE_API_BASE_URL=http://localhost:8098
```

File `axiosInstance.js` sử dụng biến này làm `baseURL` cho Axios.
Nếu không set, mặc định là `http://localhost:8098`.

### Bước 3: Khởi chạy Development Server

```bash
npm run dev
```

Truy cập: **http://localhost:5173**

### Bước 4: Build Production

```bash
npm run build
```

Output: thư mục `dist/` (static files để deploy)

### Bước 5: Preview Production Build

```bash
npm run preview
```

---

## 5. Cấu trúc thư mục / Folder Structure

```
src/
├── main.jsx                          # Entry point: BrowserRouter, ConfigProvider
├── App.jsx                           # Root app với AuthProvider, NotificationProvider
├── routes.jsx                        # Định nghĩa routes: /login, /projects, /projects/:id
├── index.css                         # Global CSS
├── App.css                           # App-level CSS
│
├── assets/                           # Static assets (images, icons)
│
└── features/
    │
    ├── notifications/                    # ═══ FEATURE: THÔNG BÁO REALTIME ═══
    │   ├── index.js                      # Barrel export
    │   │
    │   ├── api/
    │   │   └── notificationApi.js        # REST APIs: getNotifications, markAsRead
    │   │
    │   ├── components/
    │   │   └── NotificationBell.jsx      # Bell icon + badge + dropdown list
    │   │
    │   ├── context/
    │   │   └── NotificationContext.jsx   # Global state: notifications, unreadCount
    │   │
    │   ├── hooks/
    │   │   └── useNotificationWebSocket.js # WebSocket connection + STOMP subscribe
    │   │
    │   └── services/
    │       └── websocketService.js       # SockJS + STOMP client singleton
    │
    └── projects/                         # ═══ FEATURE: QUẢN LÝ DỰ ÁN ═══
        │
        ├── api/                          # ─── API LAYER ───
        │   ├── index.js                  # Barrel export tất cả API modules
        │   ├── axiosInstance.js          # Axios config: baseURL, interceptors (JWT, error)
        │   ├── projectApi.js             # ProjectController endpoints
        │   ├── projectMemberApi.js       # Member management endpoints
        │   ├── projectRoleApi.js         # Role management endpoints
        │   ├── projectTaskApi.js         # Task management endpoints
        │   ├── projectInteractionApi.js  # Document attachment + Comment endpoints
        │   └── notificationSettingApi.js # Notification settings endpoints
        │
        ├── constants/                    # ─── CONSTANTS ───
        │   └── index.js                  # PROJECT_STATUS, TASK_STATUS, SYSTEM_ROLES,
        │                                 # PERMISSION_GROUPS, DATE_FORMAT, PAGINATION, ...
        │
        ├── context/                      # ─── CONTEXT ───
        │   └── AuthContext.jsx           # Auth state: user, token, login(), logout()
        │
        ├── hooks/                        # ─── CUSTOM HOOKS ───
        │   └── useMentionSuggestions.js  # Hook cho @mention autocomplete (debounced)
        │
        ├── pages/                        # ─── PAGES ───
        │   └── LoginPage.jsx             # Trang đăng nhập
        │
        └── components/                   # ─── COMPONENTS ───
            │
            ├── Auth/
            │   └── ProtectedRoute.jsx    # Route guard: redirect → /login nếu chưa auth
            │
            ├── Layout/
            │   └── AppLayout.jsx         # Layout chính: Header (user info + NotificationBell + logout) + Content
            │
            ├── ProjectList/              # ─── Trang danh sách dự án ───
            │   ├── ProjectListPage.jsx   # Page chính: stats + search + table + pagination
            │   ├── ProjectSearchBar.jsx  # Form tìm kiếm: name, status, date range, includeDeleted toggle
            │   ├── ProjectTable.jsx      # Bảng dự án: columns, actions, sort, Restore/Reactivate buttons
            │   └── CreateProjectModal.jsx# Modal tạo dự án: name, leader, dates
            │
            ├── ProjectDetail/            # ─── Trang chi tiết dự án ───
            │   ├── ProjectDetailPage.jsx # Page chính: InfoCard + 6 Tabs
            │   ├── ProjectInfoCard.jsx   # Card thông tin: name, status, dates, Alert banners, actions
            │   ├── UpdateProjectModal.jsx# Modal sửa dự án: name, description, dates
            │   └── StatusUpdateModal.jsx # Modal đổi trạng thái + Reactivate với DatePicker
            │
            ├── Members/                  # ─── Tab quản lý thành viên ───
            │   ├── MemberListTab.jsx     # Tab chính: table + search + actions
            │   ├── AddMemberModal.jsx    # Modal thêm thành viên: user + role
            │   ├── ChangeMemberRoleModal.jsx # Modal đổi vai trò
            │   ├── TransferLeaderModal.jsx   # Modal chuyển quyền Leader
            │   └── MemberDetailDrawer.jsx    # Drawer chi tiết: info + permissions
            │
            ├── Roles/                    # ─── Tab quản lý vai trò ───
            │   ├── RoleListTab.jsx       # Tab chính: table + CRUD actions
            │   ├── CreateRoleModal.jsx   # Modal tạo role + permission matrix
            │   ├── UpdateRoleModal.jsx   # Modal sửa role + permission matrix
            │   └── RoleDetailDrawer.jsx  # Drawer chi tiết: permissions grouped
            │
            ├── Tasks/                    # ─── Tab quản lý công việc ───
            │   ├── TaskListTab.jsx       # Tab chính: table + filter + pagination
            │   ├── CreateTaskModal.jsx   # Modal tạo task: title, assignee, dueDate
            │   ├── UpdateTaskModal.jsx   # Modal sửa task
            │   ├── TaskStatusSelect.jsx  # Dropdown đổi trạng thái task inline
            │   ├── TaskDetailDrawer.jsx  # Drawer chi tiết: Info tab + Comments tab
            │   └── AttachDocumentModal.jsx # Modal đính kèm tài liệu vào task
            │
            ├── Documents/                # ─── Tab quản lý tài liệu ───
            │   ├── ProjectDocumentTab.jsx# Tab chính: table + search + filter + upload
            │   └── UploadDocumentModal.jsx # Modal upload: metadata + file drag&drop
            │
            ├── Interactions/             # ─── Components bình luận & mention ───
            │   ├── CommentSection.jsx    # Reusable: dùng trong ProjectDetail + TaskDrawer
            │   └── MentionAutoComplete.jsx # Input với @mention suggestions dropdown
            │
            └── Settings/                 # ─── Tab cài đặt thông báo ───
                └── NotificationSettingTab.jsx # Cài đặt ALL/MENTION_ONLY/NONE
```

---

## 6. API Mapping chi tiết / Detailed API Mapping

### 6.1. Authentication

| FE Action | API | Backend Method | Response |
|-----------|-----|----------------|----------|
| Đăng nhập | `POST /api/v1/auth/login` | `AuthController.login()` | `{ access_token, user }` |

### 6.2. Project CRUD

| FE Action | API | Backend Method | Permission |
|-----------|-----|----------------|------------|
| Danh sách | `GET /api/v1/projects` | `ProjectService.getProjects()` | Auto-filter by org/membership |
| Chi tiết | `GET /api/v1/projects/{id}` | `ProjectService.getProjectById()` | `projects:detail` |
| Tạo mới | `POST /api/v1/projects` | `ProjectService.createProject()` | Org Manager only |
| Cập nhật | `PUT /api/v1/projects/{id}` | `ProjectService.updateProject()` | `projects:update` (Leader) |
| Đổi status | `PATCH /api/v1/projects/{id}/status` | `ProjectService.updateProjectStatus()` | Org Manager only |
| Xóa | `DELETE /api/v1/projects/{id}` | `ProjectService.deleteProject()` | Org Manager only |

### 6.2.1. Project Restore & Reactivate

| FE Action | API | Backend Method | Permission | Ghi chú |
|-----------|-----|----------------|------------|---------|
| Khôi phục dự án đã xóa | `PATCH /api/v1/projects/{id}/restore` | `ProjectService.restoreProject()` | Org Manager only | DELETED → ACTIVE |
| Tái kích hoạt (COMPLETED) | `PATCH /api/v1/projects/{id}/reactivate` | `ProjectService.reactivateProject()` | Org Manager only | newEndDate optional |
| Tái kích hoạt (EXPIRED) | `PATCH /api/v1/projects/{id}/reactivate` | `ProjectService.reactivateProject()` | Org Manager only | newEndDate REQUIRED |

**Request Body cho Reactivate:**
```json
{
  "newEndDate": "2026-12-31T23:59:59"  // ISO 8601, optional nếu COMPLETED
}
```

**Phân biệt Restore vs Reactivate:**

| Tính năng | Restore | Reactivate |
|-----------|---------|------------|
| Trạng thái nguồn | DELETED | COMPLETED, EXPIRED |
| Mục đích | Phục hồi dự án bị xóa nhầm | Mở lại dự án đã kết thúc |
| newEndDate | Không cần | EXPIRED: Bắt buộc, COMPLETED: Tùy chọn |
| Endpoint | `/restore` | `/reactivate` |
| Use case | Soft-delete recovery | Business reopening |

### 6.3. Member Management

| FE Action | API | Backend Method | Permission |
|-----------|-----|----------------|------------|
| Danh sách | `GET ./{id}/members` | `ProjectService.getProjectMembers()` | `projects:member:read` |
| Chi tiết | `GET ./{id}/members/{mId}` | `ProjectService.getProjectMember()` | `projects:member:detail` |
| Thêm | `POST ./{id}/members` | `ProjectService.addMemberToProject()` | `projects:member:add` |
| Xóa | `DELETE ./{id}/members/{uId}` | `ProjectService.removeMemberFromProject()` | `projects:member:remove` |
| Đổi role | `PUT ./{id}/members/{uId}/role/{rId}` | `ProjectService.changeMemberRole()` | `projects:member:update-role` |
| Chuyển Leader | `POST ./{id}/transfer-leader` | `ProjectService.transferProjectLeadership()` | `projects:member:update-role` |

### 6.4. Role Management

| FE Action | API | Backend Method | Permission |
|-----------|-----|----------------|------------|
| Danh sách | `GET ./{id}/roles` | `ProjectService.getProjectRoles()` | `projects:role:read` |
| Chi tiết | `GET ./{id}/roles/{rId}` | `ProjectService.getProjectRole()` | `projects:role:detail` |
| Tạo | `POST ./{id}/roles` | `ProjectService.createProjectRole()` | `projects:role:create` |
| Cập nhật | `PUT ./{id}/roles/{rId}` | `ProjectService.updateProjectRole()` | `projects:role:update` |
| Xóa | `DELETE ./{id}/roles/{rId}` | `ProjectService.deleteProjectRole()` | `projects:role:delete` |

### 6.5. Task Management

| FE Action | API | Backend Method | Permission |
|-----------|-----|----------------|------------|
| Danh sách | `GET ./{id}/tasks` | `ProjectService.getTasksByProject()` | `projects:task:read` |
| Chi tiết | `GET ./tasks/{tId}` | `ProjectService.getTaskDetail()` | `projects:task:detail` |
| Tạo | `POST ./{id}/tasks` | `ProjectService.createTask()` | `projects:task:create` |
| Cập nhật | `PUT ./tasks/{tId}` | `ProjectService.updateTaskDetails()` | `projects:task:update` |
| Đổi status | `PATCH ./tasks/{tId}/status` | `ProjectService.updateTaskStatus()` | `projects:task:update-status` |

### 6.6. Documents & Interactions

| FE Action | API | Backend Method | Permission |
|-----------|-----|----------------|------------|
| Tài liệu dự án | `GET ./{id}/documents` | `ProjectService.getProjectDocuments()` | `projects:task:read` |
| Upload | `POST /api/v1/documents` | `DocumentService.createDocument()` | `documents:create` + `documents:upload` |
| Đính kèm task | `POST ./tasks/{tId}/documents/{dId}` | `ProjectInteractionService.attachDocumentToTask()` | `projects:task:update` |
| Gỡ khỏi task | `DELETE ./tasks/{tId}/documents/{dId}` | `ProjectInteractionService.detachDocumentFromTask()` | `projects:task:update` |

### 6.7. Comments

| FE Action | API | Backend Method |
|-----------|-----|----------------|
| Comment dự án (GET) | `GET ./{id}/comments` | `CommentService.getProjectComments()` |
| Comment dự án (POST) | `POST ./{id}/comments` | `CommentService.addComment()` [CASE 3] |
| Comment task (GET) | `GET ./tasks/{tId}/comments` | `CommentService.getTaskComments()` |
| Comment task (POST) | `POST ./tasks/{tId}/comments` | `CommentService.addComment()` [CASE 2] |
| Xóa comment | `DELETE ./comments/{cId}` | `CommentService.deleteComment()` |

### 6.8. Notification Settings

| FE Action | API | Backend Method |
|-----------|-----|----------------|
| Lấy cài đặt | `GET /api/v1/notification-settings/my-settings` | `NotificationSettingService.getMySettings()` |
| Cập nhật | `PUT /api/v1/notification-settings` | `NotificationSettingService.updateSetting()` |

### 6.9. Notifications (REST + WebSocket)

#### REST APIs

| FE Action | API | Backend Method | Ghi chú |
|-----------|-----|----------------|---------|
| Lấy danh sách thông báo | `GET /api/v1/notifications` | `NotificationService.getNotifications()` | Paginated |
| Đếm thông báo chưa đọc | `GET /api/v1/notifications/unread-count` | `NotificationService.getUnreadCount()` | For badge |
| Đánh dấu đã đọc (1) | `PATCH /api/v1/notifications/{id}/read` | `NotificationService.markAsRead()` | Single |
| Đánh dấu đã đọc (all) | `PATCH /api/v1/notifications/read-all` | `NotificationService.markAllAsRead()` | Batch |

#### WebSocket (STOMP over SockJS)

| Endpoint | Topic/Queue | Mô tả |
|----------|-------------|-------|
| `/ws` | - | WebSocket endpoint (SockJS fallback) |
| - | `/user/queue/notifications` | Personal notifications (comment, task assigned) |
| - | `/topic/project/{projectId}` | Project-wide broadcasts (status change, member added) |

**WebSocket Flow:**
```
1. User login → AuthContext set token
2. NotificationContext mount → useNotificationWebSocket connect
3. websocketService.connect(token) → SockJS → STOMP handshake
4. Subscribe /user/queue/notifications
5. Backend sends message → onMessage callback → update state
6. NotificationBell re-render với new count/list
```

---

## 7. Luồng nghiệp vụ / Business Flows

### 7.1. Luồng tạo dự án

```
Org Manager → [Tạo dự án] → Backend tạo:
  ├── ProjectEntity (status=ACTIVE)
  ├── ProjectRoleEntity "Trưởng dự án" (25+ permissions)
  ├── ProjectRoleEntity "Thành viên" (10 permissions)
  └── ProjectMemberEntity (Leader ← user được chỉ định)
```

### 7.2. Luồng bình luận + thông báo

```
User gửi comment trong dự án
  │
  ├── CASE 2 (Task comment):
  │   └── notifyTaskAssignee() → Assignee nhận thông báo
  │
  └── CASE 3 (Project comment):
      └── notifyProjectMembersWithSettings()
          ├── Member setting=ALL → Nhận thông báo
          ├── Member setting=MENTION_ONLY
          │   ├── Được @mention → Nhận
          │   └── Không @mention → Không nhận
          └── Member setting=NONE → Không nhận
```

### 7.3. Luồng đính kèm tài liệu vào task

```
User mở TaskDetailDrawer → Tab "Thông tin"
  → Click "Đính kèm tài liệu"
  → AttachDocumentModal: Load tài liệu dự án → Chọn → Attach
  → Backend: task.getAttachments().add(document)
  → Gỡ: task.getAttachments().remove(document) (chỉ gỡ liên kết, ko xóa doc)
```

### 7.4. Luồng Khôi phục dự án (Restore)

```
Org Manager → Trang danh sách dự án
  │
  ├── Toggle "Hiển thị dự án đã xóa" = ON
  │     → API: GET /api/v1/projects?includeDeleted=true
  │     → Hiển thị dự án DELETED với row màu đỏ nhạt
  │
  └── Click nút "Khôi phục" trên dự án DELETED
        │
        └── Popconfirm → Xác nhận
              │
              └── API: PATCH /api/v1/projects/{id}/restore
                    │
                    └── Backend Validations:
                          ├── isOrgManager = true ✓
                          ├── cùng organization ✓
                          └── status = DELETED ✓
                                │
                                └── project.setStatus(ACTIVE)
                                      │
                                      └── Refresh danh sách
```

### 7.5. Luồng Tái kích hoạt dự án (Reactivate)

```
┌─────────────────────────────────────────────────────────────────────────┐
│ TỪ DANH SÁCH (ProjectListPage)                                          │
├─────────────────────────────────────────────────────────────────────────┤
│ Org Manager → Click "Tái kích hoạt" trên dự án COMPLETED/EXPIRED        │
│   │                                                                     │
│   └── Modal "Tái kích hoạt dự án" mở ra                                 │
│         ├── Nếu COMPLETED: DatePicker optional                          │
│         └── Nếu EXPIRED: DatePicker required + Alert warning            │
│               │                                                         │
│               └── Submit → API: PATCH /api/v1/projects/{id}/reactivate  │
│                     Body: { newEndDate: "..." } hoặc {}                 │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│ TỪ CHI TIẾT (ProjectDetailPage → StatusUpdateModal)                     │
├─────────────────────────────────────────────────────────────────────────┤
│ Org Manager → Click "Tái kích hoạt" trên ProjectInfoCard                │
│   │                                                                     │
│   └── StatusUpdateModal mở ra                                           │
│         ├── Chọn "Đang hoạt động" (có badge "Tái kích hoạt")            │
│         ├── Form DatePicker xuất hiện                                   │
│         │     ├── COMPLETED: Alert info "Gia hạn (tùy chọn)"            │
│         │     └── EXPIRED: Alert warning "Bắt buộc chọn ngày"           │
│         │                                                               │
│         └── Submit → Logic phân nhánh:                                  │
│               ├── Nếu chọn ACTIVE từ COMPLETED/EXPIRED                  │
│               │     → API: reactivateProject()                          │
│               └── Nếu chọn trạng thái khác                              │
│                     → API: updateProjectStatus()                        │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 8. Phân quyền RBAC / RBAC Authorization

### Vai trò hệ thống / System Roles

| Vai trò | Mô tả | Quyền đặc biệt |
|---------|-------|-----------------|
| **Quản lý tổ chức** (Org Manager) | `user.isOrganizationManager = true` | Tạo/xóa dự án, đổi status, xem tất cả |
| **Trưởng dự án** (Trưởng dự án) | Role mặc định trong dự án | Full CRUD members/roles/tasks/docs |
| **Thành viên** (Thành viên) | Role mặc định trong dự án | Read-only + upload doc + comment |
| **Custom Role** | Do Leader tạo | Tùy chỉnh permissions |

### Ma trận quyền / Permission Matrix

| Permission | Trưởng dự án | Thành viên | Mô tả |
|-----------|:---:|:---:|-------|
| `projects:update` | ✅ | ❌ | Sửa thông tin dự án |
| `projects:detail` | ✅ | ✅ | Xem chi tiết dự án |
| `projects:task:create` | ✅ | ❌ | Tạo task |
| `projects:task:update` | ✅ | ❌ | Sửa task / đính kèm doc |
| `projects:task:update-status` | ✅ | ❌ | Đổi trạng thái task |
| `projects:task:read` | ✅ | ✅ | Xem danh sách task/doc |
| `projects:task:detail` | ✅ | ✅ | Xem chi tiết task |
| `projects:member:add` | ✅ | ❌ | Thêm thành viên |
| `projects:member:remove` | ✅ | ❌ | Xóa thành viên |
| `projects:member:update-role` | ✅ | ❌ | Đổi vai trò / chuyển Leader |
| `projects:member:read` | ✅ | ✅ | Xem danh sách thành viên |
| `projects:member:detail` | ✅ | ✅ | Xem chi tiết thành viên |
| `projects:role:create` | ✅ | ❌ | Tạo vai trò |
| `projects:role:update` | ✅ | ❌ | Sửa vai trò |
| `projects:role:delete` | ✅ | ❌ | Xóa vai trò |
| `projects:role:read` | ✅ | ✅ | Xem danh sách vai trò |
| `projects:role:detail` | ✅ | ✅ | Xem chi tiết vai trò |
| `documents:create` | ✅ | ❌ | Tạo tài liệu |
| `documents:upload` | ✅ | ✅ | Upload file |
| `documents:read` | ✅ | ✅ | Xem tài liệu |
| `documents:comment` | ✅ | ✅ | Bình luận tài liệu |
| `projects:restore` | ❌ | ❌ | Khôi phục dự án đã xóa (Org Manager only) |
| `projects:reactivate` | ❌ | ❌ | Tái kích hoạt dự án COMPLETED/EXPIRED (Org Manager only) |

> **Lưu ý**: `restore` và `reactivate` là quyền implicit của Org Manager,
> không cần permission riêng trong database. Backend check trực tiếp
> `user.isOrganizationManager = true`.

---

## 9. Kiểm thử / Testing

### Tài khoản test mặc định (DatabaseInitializer)

| Vai trò | Email | Ghi chú |
|---------|-------|---------|
| Org Manager | `hieutruong@genifast.edu.vn` | Quản lý tổ chức |
| Trưởng khoa CNTT | `truongkhoa.cntt@genifast.edu.vn` | Có thể làm Leader |
| Chuyên viên ĐTạo | `chuyenvien.dtao@genifast.edu.vn` | Member thường |
| Phó phòng ĐTạo | `phophong.dtao@genifast.edu.vn` | Member thường |

> **Lưu ý**: Mật khẩu mặc định xem trong `DatabaseInitializer.java`.
> Điều chỉnh bảng trên theo seed data thực tế.

### Chạy kiểm thử

1. Đảm bảo Backend đang chạy: `http://localhost:8098`
2. Đảm bảo Database đã seed data (DatabaseInitializer chạy tự động lần đầu)
3. Mở file `TestScript.md` và thực hiện từng test case theo thứ tự A → K
4. Mỗi test case ghi rõ:
   - **Preconditions**: Điều kiện trước khi test
   - **Steps**: Các bước thực hiện chi tiết
   - **Expected Results**: Kết quả mong đợi (✅ checklist)
   - **Backend mapping**: API endpoint + Service method tương ứng

### Tổng hợp test cases

| Phần | Chủ đề | Số TC | File |
|------|--------|-------|------|
| A | Đăng nhập & Xác thực | 6 | TestScript.md |
| B | Danh sách dự án | 6 | TestScript.md |
| C | Tạo dự án | 4 | TestScript.md |
| D | Chi tiết & Cập nhật | 6 | TestScript.md |
| D-EXT | Khôi phục & Tái kích hoạt | 14 | TestScript.md |
| E | Quản lý thành viên | 15 | TestScript.md |
| F | Quản lý vai trò | 9 | TestScript.md |
| G | Quản lý công việc | 17 | TestScript.md |
| H | Tài liệu dự án | 10 | TestScript.md |
| I | Bình luận - Thảo luận | 12 | TestScript.md |
| J | Cài đặt thông báo | 9 | TestScript.md |
| K | Tích hợp E2E | 3 | TestScript.md |
| L | Thông báo Realtime | 10 | TestScript.md |
| **Tổng** | | **121** | |

---

## 10. Quy ước code / Code Conventions

### Comment song ngữ / Bilingual Comments

```javascript
/**
 * Lấy danh sách thành viên dự án (phân trang)
 * Get paginated project members
 *
 * @param {number} projectId - ID dự án
 */
```

### Naming Convention

| Loại | Quy ước | Ví dụ |
|------|---------|-------|
| Component | PascalCase | `ProjectDetailPage.jsx` |
| Api module | camelCase | `projectMemberApi.js` |
| Constants | UPPER_SNAKE_CASE | `PROJECT_STATUS`, `TASK_STATUS_LABEL` |
| Function | camelCase | `loadProject()`, `handleSearch()` |
| CSS class | kebab-case | (sử dụng Antd inline style) |

### API Module Pattern

```javascript
const someApi = {
  getList: (params) => axiosInstance.get('/api/v1/resource', { params }),
  getById: (id) => axiosInstance.get(`/api/v1/resource/${id}`),
  create: (data) => axiosInstance.post('/api/v1/resource', data),
  update: (id, data) => axiosInstance.put(`/api/v1/resource/${id}`, data),
  delete: (id) => axiosInstance.delete(`/api/v1/resource/${id}`),
};
```

### State Management Pattern

Sử dụng **React hooks** (`useState`, `useEffect`, `useCallback`) thay vì
Redux/Zustand để giữ đơn giản. State flow:

```
Component State (useState)
    ↓ useEffect (load data)
API Call (axiosInstance)
    ↓ response
setState (update UI)
```

---