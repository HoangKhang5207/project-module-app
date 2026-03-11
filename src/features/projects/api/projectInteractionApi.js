import axiosInstance from './axiosInstance';
const BASE_URL = '/api/v1/projects';

/**
 * Project Interaction API Module - Các API tương tác trong dự án
 * Project Interaction API Module - Project interaction APIs
 *
 * Maps to: ProjectInteractionController.java (/api/v1/projects)
 *          CommentController.java (/api/v1/comments) — cho editComment
 *
 * Bao gồm / Includes:
 * - Đính kèm / gỡ tài liệu vào task (Attach / detach documents to tasks)
 * - Lấy danh sách bình luận theo task/project (Get comments by task/project)
 * - Thêm bình luận vào task/project (Add comments to task/project)
 * - Sửa bình luận (Edit comment)
 * - Xóa bình luận (Delete comments)
 *
 * Includes:
 * - Attach / detach documents to tasks
 * - Comment on tasks or projects
 * - Get comments by task/project
 * - Delete comments
 * - Edit comments
 */
const projectInteractionApi = {
  // ============================================================
  // TASK ATTACHMENTS - Đính kèm tài liệu vào task
  // ============================================================

  /**
   * Đính kèm tài liệu vào task - Attach document to task
   *
   * API: POST /api/v1/projects/tasks/{taskId}/documents/{documentId}
   * Backend: ProjectInteractionController.attachDocumentToTask()
   *   → ProjectInteractionService.attachDocumentToTask(taskId, documentId)
   *
   * RBAC: Cần quyền projects:task:update
   *
   * @param {number} taskId - ID task
   * @param {number} documentId - ID tài liệu
   */
  attachDocument: (taskId, documentId) =>
    axiosInstance.post(`${BASE_URL}/tasks/${taskId}/documents/${documentId}`),

  /**
   * Gỡ tài liệu khỏi task - Detach document from task
   *
   * API: DELETE /api/v1/projects/tasks/{taskId}/documents/{documentId}
   * Backend: ProjectInteractionController.detachDocumentFromTask()
   *   → ProjectInteractionService.detachDocumentFromTask(taskId, documentId)
   *
   * RBAC: Cần quyền projects:task:update
   *
   * @param {number} taskId - ID task
   * @param {number} documentId - ID tài liệu
   */
  detachDocument: (taskId, documentId) =>
    axiosInstance.delete(`${BASE_URL}/tasks/${taskId}/documents/${documentId}`),

  // ============================================================
  // COMMENTS - Bình luận
  // ============================================================

  /**
   * Lấy danh sách bình luận của task (phân trang) - Get task comments
   *
   * API: GET /api/v1/projects/tasks/{taskId}/comments
   * Backend: ProjectInteractionController.getTaskComments()
   *   → CommentService.getTaskComments(taskId, pageable)
   *
   * Response: Spring Boot Page<CommentPageResponse>
   * {
   *   content: [{
   *     id, content, status (1=POSTED, 2=UPDATED, 3=DELETED),
   *     is_deleted (boolean), parent_comment_id,
   *     task_id, project_id, doc_id,
   *     user_id, user_email, user_full_name,
   *     created_at, updated_at
   *   }],
   *   totalElements, totalPages, number, size
   * }
   *
   * @param {number} taskId - ID task
   * @param {Object} [params] - { page, size, sort }
   * @returns {Promise} Page<CommentPageResponse>
   */
  getTaskComments: (taskId, params) =>
    axiosInstance.get(`${BASE_URL}/tasks/${taskId}/comments`, { params }),

  /**
   * Lấy danh sách bình luận chung của dự án (phân trang) - Get project comments
   *
   * API: GET /api/v1/projects/{projectId}/comments
   * Backend: ProjectInteractionController.getProjectComments()
   *   → CommentService.getProjectComments(projectId, pageable)
   *
   * Response: Spring Boot Page<CommentPageResponse>
   *
   * @param {number} projectId - ID dự án
   * @param {Object} [params] - { page, size, sort }
   * @returns {Promise} Page<CommentPageResponse>
   */
  getProjectComments: (projectId, params) =>
    axiosInstance.get(`${BASE_URL}/${projectId}/comments`, { params }),

  /**
   * Thêm bình luận vào task - Add comment to task
   *
   * API: POST /api/v1/projects/tasks/{taskId}/comments
   * Backend: ProjectInteractionController.addTaskComment()
   *   → CommentService.addComment(request)
   *
   * Body (CommentRequest):
   * - content: String (bắt buộc) - Nội dung comment
   * - parentCommentId: Long (tùy chọn) - ID comment cha (để reply)
   *
   * Lưu ý: taskId trong path sẽ override taskId trong body.
   * Note: taskId in path overrides taskId in body.
   *
   * @param {number} taskId - ID task
   * @param {Object} data - { content, parentCommentId }
   */
  addTaskComment: (taskId, data) =>
    axiosInstance.post(`${BASE_URL}/tasks/${taskId}/comments`, data),

  /**
   * Thêm bình luận vào dự án (thảo luận chung) - Add comment to project
   *
   * API: POST /api/v1/projects/{projectId}/comments
   * Backend: ProjectInteractionController.addProjectComment()
   *   → CommentService.addComment(request)
   *
   * Body (CommentRequest):
   * - content: String (bắt buộc) - Nội dung comment
   * - parentCommentId: Long (tùy chọn) - ID comment cha (để reply)
   *
   * Lưu ý: projectId trong path sẽ override projectId trong body.
   * Note: projectId in path overrides projectId in body.
   *
   * @param {number} projectId - ID dự án
   * @param {Object} data - { content, parentCommentId }
   */
  addProjectComment: (projectId, data) =>
    axiosInstance.post(`${BASE_URL}/${projectId}/comments`, data),

  /**
   * Sửa bình luận đã gửi - Edit an existing comment
   *
   * API: PUT /api/v1/comments
   * Backend: CommentController.editComment()
   *   → CommentService.editComment(request)
   *
   * Business Rules (từ CommentService.editComment):
   * - Chỉ chủ comment mới được sửa (isOwner check)
   * - Comment status chuyển sang UPDATED (2)
   * - Comment đã DELETED thì không sửa được (BE nên check, nhưng hiện tại chưa)
   *
   * Body: CommentRequest { id: Long, content: String }
   *
   * 
   * - Hiển thị badge "đã sửa" sau khi sửa
   * - Giữ lại thời gian sửa cuối (updatedAt)
   *
   * - Shows "edited" badge after edit
   * - Keeps last edit time (updatedAt)
   *
   * @param {Object} data - { id: commentId, content: newContent }
   */
  editComment: (data) => axiosInstance.put('/api/v1/comments', data),

  /**
   * Xóa bình luận (soft delete) - Delete comment
   *
   * API: DELETE /api/v1/projects/comments/{commentId}
   * Backend: ProjectInteractionController.deleteComment()
   *   → CommentService.deleteComment(commentId)
   *
   * Business Rules:
   * - Chỉ người viết comment hoặc Trưởng dự án mới được xóa
   * - Soft delete: status = DELETED (3)
   *
   * @param {number} commentId - ID bình luận
   */
  deleteComment: (commentId) =>
    axiosInstance.delete(`${BASE_URL}/comments/${commentId}`),
};

export default projectInteractionApi;