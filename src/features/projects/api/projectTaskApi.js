import axiosInstance from './axiosInstance';

const BASE_URL = '/api/v1/projects';

/**
 * Project Task API Service - Dịch vụ API quản lý công việc (task) trong dự án
 * Maps to ProjectController.java task management endpoints
 * Ánh xạ với các endpoint quản lý task trong ProjectController.java
 */
const projectTaskApi = {
  /**
   * Tạo task mới - Create a new task in project
   * POST /api/v1/projects/tasks
   * Maps to: ProjectController.createTask() -> ProjectService.createTask()
   *
   * Business Rules:
   * - Task khởi tạo trạng thái TODO
   * - dueDate phải nằm trong khoảng start_date - end_date của dự án
   * - Assignee (nếu có) phải là thành viên active trong dự án
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:task:create
   *
   * @param {Object} data - ProjectTaskCreateRequest
   * @param {number} data.project_id - ID dự án (bắt buộc)
   * @param {string} data.title - Tiêu đề task (bắt buộc)
   * @param {string} [data.description] - Mô tả chi tiết
   * @param {string} [data.due_date] - Hạn hoàn thành (ISO 8601)
   * @param {number} [data.assignee_id] - ID user được giao việc
   * @returns {Promise<Object>} ProjectTaskResponse
   */
  createTask(data) {
    return axiosInstance.post(`${BASE_URL}/tasks`, data);
  },

  /**
   * Lấy danh sách task trong dự án - Get tasks by project
   * GET /api/v1/projects/{projectId}/tasks?status=&page=&size=&sort=
   * Maps to: ProjectController.getTasks() -> ProjectService.getTasksByProject()
   *
   * Hỗ trợ phân trang và lọc theo trạng thái
   * RBAC: Cần quyền projects:task:read
   *
   * @param {number} projectId - ID dự án
   * @param {Object} [params] - Query parameters
   * @param {number} [params.status] - Lọc theo trạng thái task (1=TODO, 2=IN_PROGRESS, 3=IN_REVIEW, 4=COMPLETED)
   * @param {number} [params.page=0] - Trang
   * @param {number} [params.size=10] - Số lượng mỗi trang
   * @param {string} [params.sort] - Sắp xếp (e.g., "dueDate,asc")
   * @returns {Promise<Object>} Page<ProjectTaskResponse>
   */
  getTasks(projectId, params = {}) {
    return axiosInstance.get(`${BASE_URL}/${projectId}/tasks`, { params });
  },

  /**
   * Xem chi tiết task - Get task detail
   * GET /api/v1/projects/tasks/{taskId}
   * Maps to: ProjectController.getTaskDetail() -> ProjectService.getTaskDetail()
   *
   * RBAC: Cần quyền projects:task:detail
   *
   * @param {number} taskId - ID task
   * @returns {Promise<Object>} ProjectTaskResponse (full detail)
   */
  getTaskDetail(taskId) {
    return axiosInstance.get(`${BASE_URL}/tasks/${taskId}`);
  },

  /**
   * Cập nhật NỘI DUNG task - Update task details (title, description, dueDate, assignee)
   * PUT /api/v1/projects/tasks/{taskId}
   * Maps to: ProjectController.updateTaskDetails() -> ProjectService.updateTaskDetails()
   *
   * Business Rules:
   * - KHÔNG xử lý status ở API này (dùng updateTaskStatus)
   * - Chỉ Leader hoặc role có projects:task:update
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:task:update
   *
   * @param {number} taskId - ID task
   * @param {Object} data - ProjectTaskUpdateRequest
   * @param {string} [data.title] - Tiêu đề mới
   * @param {string} [data.description] - Mô tả mới
   * @param {string} [data.due_date] - Hạn mới
   * @param {number} [data.assignee_id] - Assignee mới
   * @returns {Promise<Object>} ProjectTaskResponse
   */
  updateTaskDetails(taskId, data) {
    return axiosInstance.patch(`${BASE_URL}/tasks/${taskId}`, data);
  },

  /**
   * Cập nhật TRẠNG THÁI task - Update task status only
   * PUT /api/v1/projects/tasks/{taskId}/status
   * Maps to: ProjectController.updateTaskStatus() -> ProjectService.updateTaskStatus()
   *
   * Business Rules:
   * - Assignee hoặc Leader mới được đổi status
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:task:update-status
   *
   * @param {number} taskId - ID task
   * @param {number} newStatus - Trạng thái mới (1=TODO, 2=IN_PROGRESS, 3=IN_REVIEW, 4=COMPLETED)
   * @returns {Promise<Object>} ProjectTaskResponse
   */
  updateTaskStatus(taskId, newStatus) {
    return axiosInstance.patch(`${BASE_URL}/tasks/${taskId}/status`, {
      status: newStatus,
    });
  },
};

export default projectTaskApi;