import axiosInstance from './axiosInstance';

const BASE_URL = '/api/v1/projects';

/**
 * Project API Service - Dịch vụ API quản lý dự án
 * Maps to ProjectController.java endpoints
 * Ánh xạ với các endpoint trong ProjectController.java
 */
const projectApi = {
  /**
   * Tạo dự án mới - Create a new project/time-bound group
   * POST /api/v1/projects
   * Maps to: ProjectController.createProject() -> ProjectService.createProject()
   *
   * Business Rules (Quy tắc nghiệp vụ):
   * - Chỉ Org Manager mới được tạo
   * - Tên dự án unique trong organization
   * - Leader phải cùng organization
   * - Trạng thái khởi tạo: ACTIVE (1)
   *
   * @param {Object} data - ProjectCreateRequest
   * @param {string} data.name - Tên dự án (bắt buộc)
   * @param {string} [data.description] - Mô tả dự án
   * @param {string} data.start_date - Ngày bắt đầu ISO 8601 (bắt buộc, >= hiện tại)
   * @param {string} data.end_date - Ngày kết thúc ISO 8601 (bắt buộc, > hiện tại)
   * @param {number} data.leader_id - ID user làm Trưởng dự án (bắt buộc)
   * @returns {Promise<Object>} ProjectResponse
   */
  createProject(data) {
    return axiosInstance.post(BASE_URL, data);
  },

  /**
   * Tìm kiếm & liệt kê dự án - Search and list projects
   * GET /api/v1/projects
   * Maps to: ProjectController.getProjects() -> ProjectService.getProjects()
   *
   * Access Rules (Quyền truy cập):
   * - Org Manager: thấy tất cả dự án trong tổ chức
   * - User thường: chỉ thấy dự án mình tham gia
   * - Mặc định không trả về dự án DELETED (status=4)
   *
   * @param {Object} params - Search parameters
   * @param {string} [params.name] - Tên dự án (tìm gần đúng ILIKE)
   * @param {number} [params.status] - Trạng thái (1=ACTIVE, 2=COMPLETED, 3=EXPIRED, 4=DELETED)
   * @param {string} [params.fromDate] - Lọc từ ngày (ISO 8601)
   * @param {string} [params.toDate] - Lọc đến ngày (ISO 8601)
   * @param {number} [params.page=0] - Trang (bắt đầu từ 0)
   * @param {number} [params.size=10] - Số lượng mỗi trang
   * @param {string} [params.sort] - Sắp xếp (e.g., "startDate,desc")
   * @returns {Promise<Object>} Page<ProjectResponse>
   */
  getProjects(params = {}) {
    return axiosInstance.get(BASE_URL, { params });
  },

  /**
   * Xem chi tiết dự án - Get project details
   * GET /api/v1/projects/{projectId}
   * Maps to: ProjectController.getProjectById() -> ProjectService.getProjectById()
   *
   * Trả về đầy đủ: members, roles, thống kê
   * Returns full details: members, roles, statistics
   *
   * @param {number} projectId - ID dự án
   * @returns {Promise<Object>} ProjectResponse (with members, roles, memberCount, documentCount)
   */
  getProjectById(projectId) {
    return axiosInstance.get(`${BASE_URL}/${projectId}`);
  },

  /**
   * Cập nhật thông tin dự án - Update project info
   * PUT /api/v1/projects/{projectId}
   * Maps to: ProjectController.updateProject() -> ProjectService.updateProject()
   *
   * Business Rules:
   * - Chỉ Leader hoặc role có quyền projects:update
   * - Không sửa được nếu COMPLETED/EXPIRED/DELETED
   * - Cho phép chuyển ACTIVE -> COMPLETED
   *
   * @param {number} projectId - ID dự án
   * @param {Object} data - ProjectUpdateRequest
   * @param {string} [data.name] - Tên mới
   * @param {string} [data.description] - Mô tả mới
   * @param {string} [data.start_date] - Ngày bắt đầu mới
   * @param {string} [data.end_date] - Ngày kết thúc mới
   * @returns {Promise<Object>} ProjectResponse
   */
  updateProject(projectId, data) {
    return axiosInstance.put(`${BASE_URL}/${projectId}`, data);
  },

  /**
   * Cập nhật trạng thái dự án - Update project status
   * PUT /api/v1/projects/{projectId}/status
   * Maps to: ProjectController.updateProjectStatus()
   *
   * Business Rules:
   * - Chỉ Org Manager được gọi
   * - Cho phép: ACTIVE->COMPLETED, ACTIVE->DELETED, etc.
   * - Soft delete = đặt status = DELETED (4)
   *
   * @param {number} projectId - ID dự án
   * @param {number} newStatus - Trạng thái mới (1-4)
   * @returns {Promise<Object>} ProjectResponse
   */
  updateProjectStatus(projectId, newStatus) {
    return axiosInstance.patch(`${BASE_URL}/${projectId}/status`, null, {
      params: { status: newStatus },
    });
  },

  /**
   * Xóa dự án (soft delete) - Delete project
   * DELETE /api/v1/projects/{projectId}
   * Maps to: ProjectController.deleteProject() -> ProjectService.deleteProject()
   *
   * @param {number} projectId - ID dự án
   * @returns {Promise<void>}
   */
  deleteProject(projectId) {
    return axiosInstance.delete(`${BASE_URL}/${projectId}`);
  },

  /**
   * Khôi phục dự án đã xóa (DELETED → ACTIVE) - Restore deleted project
   * PATCH /api/v1/projects/{projectId}/restore
   * Maps to: ProjectController.restoreProject() -> ProjectService.restoreProject()
   *
   * Business Rules (Quy tắc nghiệp vụ):
   * - Chỉ Org Manager cùng tổ chức mới được khôi phục
   *   Only Org Manager of the same organization can restore
   * - Chỉ áp dụng cho dự án có status = DELETED (4)
   *   Only applicable for projects with status = DELETED (4)
   * - Sau khi khôi phục, status chuyển về ACTIVE (1)
   *   After restoration, status changes to ACTIVE (1)
   * - Endpoint này BYPASS ABAC check thông thường (vì dự án DELETED bị chặn mọi thao tác)
   *   This endpoint BYPASSES normal ABAC check (since DELETED projects block all operations)
   *
   * @param {number} projectId - ID dự án cần khôi phục
   * @returns {Promise<Object>} ProjectResponse sau khi khôi phục
   */
  restoreProject(projectId) {
    return axiosInstance.patch(`${BASE_URL}/${projectId}/restore`);
  },

  /**
   * Tái kích hoạt dự án đã hoàn thành/hết hạn (COMPLETED/EXPIRED → ACTIVE)
   * Reactivate completed or expired project
   * PATCH /api/v1/projects/{projectId}/reactivate
   * Maps to: ProjectController.reactivateProject() -> ProjectService.reactivateProject()
   *
   * Business Rules (Quy tắc nghiệp vụ):
   * - Chỉ Org Manager cùng tổ chức mới được tái kích hoạt
   *   Only Org Manager of the same organization can reactivate
   * - Chỉ áp dụng cho COMPLETED (2) hoặc EXPIRED (3)
   *   Only applicable for COMPLETED (2) or EXPIRED (3) status
   * - Nếu dự án EXPIRED: BẮT BUỘC phải có newEndDate (trong tương lai)
   *   If project is EXPIRED: newEndDate is REQUIRED (must be in the future)
   * - Nếu dự án COMPLETED: newEndDate là optional
   *   If project is COMPLETED: newEndDate is optional
   * - Endpoint này BYPASS ABAC check thông thường
   *   This endpoint BYPASSES normal ABAC check
   *
   * Use cases:
   * - Dự án hoàn thành nhưng cần bổ sung/sửa đổi
   *   Completed project needs additions/modifications
   * - Dự án hết hạn nhưng được gia hạn thêm
   *   Expired project gets extended
   *
   * @param {number} projectId - ID dự án cần tái kích hoạt
   * @param {string|null} newEndDate - Ngày kết thúc mới (ISO 8601), bắt buộc nếu EXPIRED
   * @returns {Promise<Object>} ProjectResponse sau khi tái kích hoạt
   */
  reactivateProject(projectId, newEndDate = null) {
    const data = newEndDate ? { newEndDate } : {};
    return axiosInstance.patch(`${BASE_URL}/${projectId}/reactivate`, data);
  },

  /**
   * Lấy danh sách tài liệu thuộc dự án (phân trang + lọc) - Get project documents
   * Get documents belonging to a project (paginated + filtered)
   *
   * API: GET /api/v1/projects/{projectId}/documents
   * Backend: ProjectController.getProjectDocuments()
   *    → ProjectService.getProjectDocuments(projectId, status, keyword, pageable)
   *
   * @param {number} projectId - ID dự án
   * @param {Object} params - { status, keyword, page, size, sort }
   * @returns {Promise} Page<DocumentResponse>
   */
  getProjectDocuments: (projectId, params) =>
    axiosInstance.get(`${BASE_URL}/${projectId}/documents`, { params }),
};

export default projectApi;