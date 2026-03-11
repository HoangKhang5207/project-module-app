/**
 * Project Status Constants - Trạng thái dự án
 * Maps to ProjectStatus enum in Java Backend (ProjectStatus.java)
 * Ánh xạ với enum ProjectStatus trong Java Backend
 */
export const PROJECT_STATUS = {
  ACTIVE: 1,      // Đang hoạt động - Active
  COMPLETED: 2,   // Đã hoàn thành - Completed
  EXPIRED: 3,     // Hết hạn - Expired (auto by scheduled job)
  DELETED: 4,     // Đã xóa (soft delete) - Deleted
};

/**
 * Project Status Labels (Vietnamese) - Nhãn trạng thái dự án
 * Used for display in UI components (Tag, Select, Filter...)
 */
export const PROJECT_STATUS_LABEL = {
  [PROJECT_STATUS.ACTIVE]: 'Đang hoạt động',
  [PROJECT_STATUS.COMPLETED]: 'Đã hoàn thành',
  [PROJECT_STATUS.EXPIRED]: 'Hết hạn',
  [PROJECT_STATUS.DELETED]: 'Đã xóa',
};

/**
 * Project Status Colors for Ant Design Tag component
 * Màu sắc trạng thái cho component Tag của Ant Design
 */
export const PROJECT_STATUS_COLOR = {
  [PROJECT_STATUS.ACTIVE]: 'green',
  [PROJECT_STATUS.COMPLETED]: 'blue',
  [PROJECT_STATUS.EXPIRED]: 'orange',
  [PROJECT_STATUS.DELETED]: 'red',
};

/**
 * Task Status Constants - Trạng thái công việc
 * Maps to TaskStatus enum in Java Backend (TaskStatus.java)
 */
export const TASK_STATUS = {
  TODO: 1,          // Cần làm - To Do
  IN_PROGRESS: 2,   // Đang làm - In Progress
  IN_REVIEW: 3,     // Đang review - In Review
  COMPLETED: 4,     // Đã hoàn thành - Completed
};

/**
 * Task Status Labels (Vietnamese) - Nhãn trạng thái task
 */
export const TASK_STATUS_LABEL = {
  [TASK_STATUS.TODO]: 'Cần làm',
  [TASK_STATUS.IN_PROGRESS]: 'Đang làm',
  [TASK_STATUS.IN_REVIEW]: 'Đang review',
  [TASK_STATUS.COMPLETED]: 'Đã hoàn thành',
};

/**
 * Task Status Colors for Ant Design Tag component
 * Màu sắc trạng thái task
 */
export const TASK_STATUS_COLOR = {
  [TASK_STATUS.TODO]: 'default',
  [TASK_STATUS.IN_PROGRESS]: 'processing',
  [TASK_STATUS.IN_REVIEW]: 'warning',
  [TASK_STATUS.COMPLETED]: 'success',
};

/**
 * Notification Type Constants - Loại thông báo cá nhân theo dự án
 * Maps to NotificationType enum in Java Backend
 */
export const NOTIFICATION_TYPE = {
  ALL: 'ALL',                   // ✅ Nhận tất cả comment trong project
  MENTION_ONLY: 'MENTION_ONLY', // ⚠️ Chỉ nhận khi được @mention
  NONE: 'NONE',                 // 🔕 Tắt thông báo project này
};

/**
 * Notification Type Labels (Vietnamese) - Nhãn loại thông báo
 */
export const NOTIFICATION_TYPE_LABEL = {
  [NOTIFICATION_TYPE.ALL]: '✅ Nhận tất cả comment',
  [NOTIFICATION_TYPE.MENTION_ONLY]: '⚠️ Chỉ nhận khi được @mention',
  [NOTIFICATION_TYPE.NONE]: '🔕 Tắt thông báo',
};

/**
 * Notification Type Options for Ant Design Select/Radio
 * Các tùy chọn thông báo cho component Select/Radio
 */
export const NOTIFICATION_TYPE_OPTIONS = [
  {
    value: NOTIFICATION_TYPE.ALL,
    label: 'Nhận tất cả comment trong dự án',
    description: 'Bạn sẽ nhận thông báo mỗi khi có comment mới trong dự án này.',
    icon: '✅',
  },
  {
    value: NOTIFICATION_TYPE.MENTION_ONLY,
    label: 'Chỉ nhận khi được @mention',
    description: 'Chỉ nhận thông báo khi ai đó nhắc đến bạn bằng @username.',
    icon: '⚠️',
  },
  {
    value: NOTIFICATION_TYPE.NONE,
    label: 'Tắt thông báo',
    description: 'Không nhận bất kỳ thông báo nào từ dự án này.',
    icon: '🔕',
  },
];

/**
 * System Default Roles in a Project - Vai trò mặc định hệ thống
 * These roles are auto-created when a project is initialized (cannot be deleted/edited)
 * Được tạo tự động khi khởi tạo dự án, không thể xóa/sửa
 */
export const SYSTEM_ROLES = {
  LEADER: 'Trưởng dự án',   // ROLE_LEADER
  MEMBER: 'Thành viên',     // ROLE_MEMBER
};

/**
 * Pagination defaults - Cấu hình phân trang mặc định
 */
export const PAGINATION = {
  DEFAULT_PAGE: 0,       // Spring Data Pageable starts from 0
  DEFAULT_SIZE: 10,
  SIZE_OPTIONS: ['10', '20', '50', '100'],
};

/**
 * Date format constants - Định dạng ngày tháng
 */
export const DATE_FORMAT = {
  DISPLAY: 'DD/MM/YYYY',
  DISPLAY_DATETIME: 'DD/MM/YYYY HH:mm',
  API: 'YYYY-MM-DDTHH:mm:ss',  // ISO 8601 for LocalDateTime in Java
};

/**
 * Danh sách tất cả permissions có thể gán cho vai trò dự án
 * All available permissions that can be assigned to project roles
 *
 * Mapping từ Backend: PermissionEntity + seed data trong DB
 * Các permissions dưới đây được nhóm theo module chức năng
 * These permissions are grouped by functional module
 *
 * QUAN TRỌNG: Danh sách này chỉ dùng cho UI reference/display.
 * Backend là "single source of truth" — sẽ load danh sách permissions thực tế từ API.
 * IMPORTANT: This list is only for UI reference/display.
 * Backend is the "single source of truth" — actual permissions loaded from API.
 */
export const PERMISSION_GROUPS = {
  PROJECT: {
    label: 'Quản lý dự án / Project Management',
    permissions: [
      'projects:detail',
      'projects:update',
    ],
  },
  MEMBER: {
    label: 'Quản lý thành viên / Member Management',
    permissions: [
      'projects:member:read',
      'projects:member:detail',
      'projects:member:add',
      'projects:member:remove',
      'projects:member:update-role',
    ],
  },
  ROLE: {
    label: 'Quản lý vai trò / Role Management',
    permissions: [
      'projects:role:read',
      'projects:role:detail',
      'projects:role:create',
      'projects:role:update',
      'projects:role:delete',
    ],
  },
  TASK: {
    label: 'Quản lý công việc / Task Management',
    permissions: [
      'projects:task:read',
      'projects:task:detail',
      'projects:task:create',
      'projects:task:update',
      'projects:task:update-status',
    ],
  },
  DOCUMENT: {
    label: 'Tài liệu dự án / Project Documents',
    permissions: [
      'documents:upload',
      'documents:create',
      'documents:read',
      'documents:update',
      'documents:delete',
      'documents:approve',
    ],
  },
};

/**
 * Màu sắc cho từng nhóm permission (hiển thị Tag)
 * Colors for each permission group (for Tag display)
 */
export const PERMISSION_GROUP_COLOR = {
  PROJECT: 'blue',
  MEMBER: 'green',
  ROLE: 'orange',
  TASK: 'purple',
  DOCUMENT: 'cyan',
};

/**
 * Status có thể lọc cho user thường (không bao gồm DELETED)
 * Filterable statuses for regular users (excluding DELETED)
 */
export const FILTERABLE_STATUS_DEFAULT = [
  PROJECT_STATUS.ACTIVE,
  PROJECT_STATUS.COMPLETED,
  PROJECT_STATUS.EXPIRED,
];

/**
 * Status có thể lọc cho Org Manager (bao gồm DELETED)
 * Filterable statuses for Org Manager (including DELETED)
 */
export const FILTERABLE_STATUS_ADMIN = [
  PROJECT_STATUS.ACTIVE,
  PROJECT_STATUS.COMPLETED,
  PROJECT_STATUS.EXPIRED,
  PROJECT_STATUS.DELETED,
];