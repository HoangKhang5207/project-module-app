import axiosInstance from './axiosInstance';

const BASE_URL = '/api/v1/projects';

/**
 * Project Role API Service - Dịch vụ API quản lý vai trò trong dự án
 * Maps to ProjectController.java role management endpoints
 * Ánh xạ với các endpoint quản lý vai trò trong ProjectController.java
 */
const projectRoleApi = {
  /**
   * Lấy danh sách vai trò - Get project roles list
   * GET /api/v1/projects/{projectId}/roles
   * Maps to: ProjectController.getProjectRoles() -> ProjectService.getProjectRoles()
   *
   * RBAC: Cần quyền projects:role:read
   * Returns: Tất cả vai trò trong dự án (Leader, Member, custom roles)
   * Mỗi vai trò gắn với tập quyền (permissions) cho RBAC nội bộ
   *
   * @param {number} projectId - ID dự án
   * @returns {Promise<Array>} List<ProjectRoleResponse>
   */
  getRoles(projectId) {
    return axiosInstance.get(`${BASE_URL}/${projectId}/roles`);
  },

  /**
   * Xem chi tiết vai trò - Get role detail with permissions
   * GET /api/v1/projects/{projectId}/roles/{roleId}
   * Maps to: ProjectController.getProjectRole() -> ProjectService.getProjectRole()
   *
   * RBAC: Cần quyền projects:role:detail
   * Returns: Chi tiết vai trò + danh sách permissions
   *
   * @param {number} projectId - ID dự án
   * @param {number} roleId - ID vai trò
   * @returns {Promise<Object>} ProjectRoleResponse (with permissions)
   */
  getRoleDetail(projectId, roleId) {
    return axiosInstance.get(`${BASE_URL}/${projectId}/roles/${roleId}`);
  },

  /**
   * Tạo vai trò mới - Create a new custom role in project
   * POST /api/v1/projects/{projectId}/roles
   * Maps to: ProjectController.createRole() -> ProjectService.createProjectRole()
   *
   * Business Rules:
   * - Tên vai trò unique trong phạm vi dự án
   * - Dự án phải ACTIVE
   * - Không trùng tên với vai trò hệ thống (Trưởng dự án, Thành viên)
   * RBAC: Cần quyền projects:role:create
   *
   * @param {number} projectId - ID dự án
   * @param {Object} data - ProjectRoleRequest
   * @param {string} data.name - Tên vai trò
   * @param {string} [data.description] - Mô tả vai trò
   * @param {Array<number>} [data.permissionIds] - Danh sách ID permissions
   * @returns {Promise<Object>} ProjectRoleResponse (HTTP 201)
   */
  createRole(projectId, data) {
    return axiosInstance.post(`${BASE_URL}/${projectId}/roles`, data);
  },

  /**
   * Cập nhật vai trò - Update custom role
   * PUT /api/v1/projects/{projectId}/roles/{roleId}
   * Maps to: ProjectController.updateRole() -> ProjectService.updateProjectRole()
   *
   * Business Rules:
   * - Không sửa vai trò hệ thống (Trưởng dự án, Thành viên)
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:role:update
   *
   * @param {number} projectId - ID dự án
   * @param {number} roleId - ID vai trò cần cập nhật
   * @param {Object} data - ProjectRoleRequest
   * @returns {Promise<Object>} ProjectRoleResponse
   */
  updateRole(projectId, roleId, data) {
    return axiosInstance.put(`${BASE_URL}/${projectId}/roles/${roleId}`, data);
  },

  /**
   * Xóa vai trò - Delete custom role
   * DELETE /api/v1/projects/{projectId}/roles/{roleId}
   * Maps to: ProjectController.deleteRole() -> ProjectService.deleteProjectRole()
   *
   * Business Rules:
   * - Không xóa vai trò hệ thống (Trưởng dự án, Thành viên)
   * - Không xóa nếu còn thành viên đang sử dụng vai trò này
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:role:delete
   *
   * @param {number} projectId - ID dự án
   * @param {number} roleId - ID vai trò cần xóa
   * @returns {Promise<void>} HTTP 204 No Content
   */
  deleteRole(projectId, roleId) {
    return axiosInstance.delete(`${BASE_URL}/${projectId}/roles/${roleId}`);
  },
};

export default projectRoleApi;