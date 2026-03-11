import axiosInstance from './axiosInstance';

const BASE_URL = '/api/v1/projects';

/**
 * Project Member API Service - Dịch vụ API quản lý thành viên dự án
 * Maps to ProjectController.java member management endpoints
 * Ánh xạ với các endpoint quản lý thành viên trong ProjectController.java
 */
const projectMemberApi = {
  /**
   * Lấy danh sách thành viên - Get project members list
   * GET /api/v1/projects/{projectId}/members
   * Maps to: ProjectController.getProjectMembers() -> ProjectService.getProjectMembers()
   *
   * RBAC: Cần quyền projects:member:read
   *
   * @param {number} projectId - ID dự án
   * @returns {Promise<Array>} List<ProjectMemberResponse>
   */
  getMembers(projectId) {
    return axiosInstance.get(`${BASE_URL}/${projectId}/members`);
  },

  /**
   * Xem chi tiết thành viên - Get member detail
   * GET /api/v1/projects/{projectId}/members/{memberId}
   * Maps to: ProjectController.getProjectMember() -> ProjectService.getProjectMember()
   *
   * RBAC: Cần quyền projects:member:detail
   *
   * @param {number} projectId - ID dự án
   * @param {number} memberId - ID bản ghi ProjectMember
   * @returns {Promise<Object>} ProjectMemberResponse
   */
  getMemberDetail(projectId, memberId) {
    return axiosInstance.get(`${BASE_URL}/${projectId}/members/${memberId}`);
  },

  /**
   * Thêm thành viên vào dự án - Add member to project
   * POST /api/v1/projects/{projectId}/members
   * Maps to: ProjectController.addMember() -> ProjectService.addMemberToProject()
   *
   * Business Rules:
   * - User phải cùng organization với dự án
   * - Không cho trùng thành viên
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:member:add
   *
   * @param {number} projectId - ID dự án
   * @param {Object} data - ProjectMemberRequest
   * @param {number} data.user_id - ID user cần thêm
   * @param {number} data.project_role_id - ID vai trò trong dự án
   * @returns {Promise<Object>} ProjectResponse (updated)
   */
  addMember(projectId, data) {
    return axiosInstance.post(`${BASE_URL}/${projectId}/members`, data);
  },

  /**
   * Xóa thành viên khỏi dự án - Remove member from project
   * DELETE /api/v1/projects/{projectId}/members/{userId}
   * Maps to: ProjectController.removeMember() -> ProjectService.removeMemberFromProject()
   *
   * Business Rules:
   * - Không cho Leader tự xóa chính mình
   * - Không xóa Trưởng dự án cuối cùng
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:member:remove
   *
   * @param {number} projectId - ID dự án
   * @param {number} userId - ID user cần xóa
   * @returns {Promise<Object>} ProjectResponse (updated)
   */
  removeMember(projectId, userId) {
    return axiosInstance.delete(`${BASE_URL}/${projectId}/members/${userId}`);
  },

  /**
   * Đổi vai trò thành viên - Change member role
   * PUT /api/v1/projects/{projectId}/members/{userId}/role/{newRoleId}
   * Maps to: ProjectController.changeMemberRole() -> ProjectService.changeMemberRole()
   *
   * Business Rules:
   * - Vai trò mới phải thuộc cùng dự án
   * - Không hạ vai trò Leader xuống qua API này (dùng transferLeadership)
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:member:update-role
   *
   * @param {number} projectId - ID dự án
   * @param {number} userId - ID user cần đổi vai trò
   * @param {number} newRoleId - ID vai trò mới
   * @returns {Promise<Object>} ProjectResponse (updated)
   */
  changeMemberRole(projectId, userId, newRoleId) {
    return axiosInstance.put(
      `${BASE_URL}/${projectId}/members/${userId}/role/${newRoleId}`
    );
  },

/**
   * Chuyển quyền Trưởng dự án - Transfer project leadership
   * PUT /api/v1/projects/{projectId}/transfer-leadership
   * Maps to: ProjectController.transferProjectLeadership()
   *    -> ProjectService.transferProjectLeadership()
   *
   *
   * Business Rules:
   * - Chỉ Org Manager cùng org HOẶC Leader hiện tại mới được gọi
   * - Người được chuyển phải là thành viên active
   * - Leader cũ sẽ bị hạ xuống vai trò Thành viên
   * - Dự án phải ACTIVE
   *
   * @param {number} projectId - ID dự án
   * @param {number} newLeaderUserId - ID user sẽ trở thành Leader mới
   * @returns {Promise<Object>} ProjectResponse (updated)
   */
  transferLeadership(projectId, newLeaderUserId) {
    return axiosInstance.put(`${BASE_URL}/${projectId}/transfer-leadership`, {
      newLeaderUserId
    });
  },

  /**
   * Lấy danh sách thành viên để @mention - Get members for @mention suggestions
   * GET /api/v1/projects/{projectId}/members/mention-suggestions
   * Maps to: ProjectController.getMentionSuggestions() -> MentionService.getMentionSuggestions()
   *
   * Performance:
   * - Response được cache ở Redis (TTL 5 phút)
   * - Typical response time: < 50ms (cache hit), < 200ms (cache miss)
   *
   * Access Control:
   * - User phải là thành viên active của project, HOẶC
   * - User phải là Org Manager cùng tổ chức
   *
   * Response: List<MentionSuggestionResponse>
   * [{
   *   user_id: Long,
   *   email: String,
   *   full_name: String,
   *   role_name: String,
   *   avatar_url: String (nullable)
   * }]
   *
   * @param {number} projectId - ID dự án
   * @returns {Promise<Array>} List<MentionSuggestionResponse>
   */
  getMentionSuggestions(projectId) {
    return axiosInstance.get(`${BASE_URL}/${projectId}/members/mention-suggestions`);
  },

  /**
   * Xóa cache @mention (Admin/Testing) - Invalidate mention cache
   * DELETE /api/v1/projects/{projectId}/cache
   * Maps to: ProjectController.invalidateCache() -> MentionService.invalidateMentionCache()
   *
   * Lưu ý: Cache tự động invalidate khi có thay đổi membership
   * (add/remove member, change role). Endpoint này chỉ dùng cho testing/admin.
   *
   * Note: Cache auto-invalidates on membership changes
   * (add/remove member, change role). This endpoint is for testing/admin only.
   *
   * @param {number} projectId - ID dự án
   * @returns {Promise<void>} 204 No Content
   */
  invalidateMentionCache(projectId) {
    return axiosInstance.delete(`${BASE_URL}/${projectId}/cache`);
  },
};

export default projectMemberApi;