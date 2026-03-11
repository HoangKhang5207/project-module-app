/**
 * Notification API - Gọi REST API để lấy/cập nhật notifications
 *
 * ===== ENDPOINTS (MAPPING VỚI BACKEND) =====
 * - GET  /api/v1/notifications/my-notifications  → getNotifications()
 * - GET  /api/v1/notifications/recent            → getRecentNotifications()
 * - GET  /api/v1/notifications/unread-count      → getUnreadCount()
 * - PUT  /api/v1/notifications/{id}/read         → markAsRead(id)
 * - PUT  /api/v1/notifications/read-all          → markAllAsRead()
 * - DELETE /api/v1/notifications/{id}            → deleteNotification(id)
 * - DELETE /api/v1/notifications/all             → deleteAllNotifications()
 *
 * ===== BACKEND MAPPING =====
 * - NotificationController.java
 * - NotificationService.java
 * - UserNotificationRepository.java
 *
 * ===== RESPONSE FORMAT =====
 * Backend trả về UserNotificationResponse với các fields:
 * - id, title, content, status, is_read, type, click_url
 * - created_at, project_id, project_name, task_id, task_title
 * - doc_id, document_title, sender_id, sender_name
 */

import axiosInstance from '../../projects/api/axiosInstance';

/**
 * Base URL cho notification endpoints
 */
const BASE_URL = '/api/v1/notifications';

/**
 * Lấy danh sách notifications của user hiện tại (phân trang).
 *
 * Backend: GET /api/v1/notifications/my-notifications
 * Controller: NotificationController.getMyNotifications()
 * Service: NotificationService.getMyNotifications()
 *
 * @param {Object} params - Query params
 * @param {number} params.page - Trang (0-indexed, default 0)
 * @param {number} params.size - Số lượng mỗi trang (default 20)
 * @param {boolean} params.unreadOnly - Chỉ lấy chưa đọc (default false)
 * @returns {Promise<Object>} NotificationPageResponse
 *   {
 *     content: UserNotificationResponse[],
 *     page: number,
 *     size: number,
 *     total_elements: number,
 *     total_pages: number,
 *     first: boolean,
 *     last: boolean
 *   }
 */
export const getNotifications = async (params = {}) => {
  const { page = 0, size = 20, unreadOnly = false } = params;

  const response = await axiosInstance.get(`${BASE_URL}/my-notifications`, {
    params: {
      page,
      size,
      unreadOnly,
    },
  });

  // Backend trả về NotificationPageResponse đúng format
  const data = response.data;

  return {
    content: (data.content || []).map(transformNotification),
    page: data.page || 0,
    size: data.size || size,
    totalElements: data.total_elements || data.totalElements || 0,
    totalPages: data.total_pages || data.totalPages || 0,
    first: data.first ?? true,
    last: data.last ?? true,
  };
};

/**
 * Lấy danh sách notifications gần đây (cho dropdown, không phân trang).
 *
 * Backend: GET /api/v1/notifications/recent?limit=10
 * Controller: NotificationController.getRecentNotifications()
 * Service: NotificationService.getRecentNotifications()
 *
 * @param {number} limit - Số lượng tối đa (default 10, max 50)
 * @returns {Promise<Array>} List of UserNotificationResponse
 */
export const getRecentNotifications = async (limit = 10) => {
  const response = await axiosInstance.get(`${BASE_URL}/recent`, {
    params: { limit },
  });

  // Backend trả về List<UserNotificationResponse>
  const data = response.data || [];

  return data.map(transformNotification);
};

/**
 * Lấy số lượng notifications chưa đọc.
 *
 * Backend: GET /api/v1/notifications/unread-count
 * Controller: NotificationController.getUnreadCount()
 * Service: NotificationService.getUnreadCount()
 *
 * @returns {Promise<number>} Số lượng chưa đọc
 */
export const getUnreadCount = async () => {
  try {
    const response = await axiosInstance.get(`${BASE_URL}/unread-count`);
    // Backend trả về { "count": number }
    return response.data?.count || 0;
  } catch (error) {
    console.error('[notificationApi] Error getting unread count:', error);
    return 0;
  }
};

/**
 * Mark một notification là đã đọc.
 *
 * Backend: PUT /api/v1/notifications/{id}/read
 * Controller: NotificationController.markAsRead()
 * Service: NotificationService.markNotificationAsRead()
 *
 * @param {number} notificationId - ID của UserNotificationEntity
 * @returns {Promise<void>}
 */
export const markAsRead = async (notificationId) => {
  await axiosInstance.put(`${BASE_URL}/${notificationId}/read`);
};

/**
 * Mark tất cả notifications là đã đọc.
 *
 * Backend: PUT /api/v1/notifications/read-all
 * Controller: NotificationController.markAllAsRead()
 * Service: NotificationService.markAllNotificationsAsRead()
 *
 * @returns {Promise<number>} Số lượng đã mark
 */
export const markAllAsRead = async () => {
  const response = await axiosInstance.put(`${BASE_URL}/read-all`);
  // Backend trả về { "count": number }
  return response.data?.count || 0;
};

/**
 * Xóa một notification.
 *
 * Backend: DELETE /api/v1/notifications/{id}
 * Controller: NotificationController.deleteNotification()
 * Service: NotificationService.deleteNotification()
 *
 * @param {number} notificationId - ID của UserNotificationEntity
 * @returns {Promise<void>}
 */
export const deleteNotification = async (notificationId) => {
  await axiosInstance.delete(`${BASE_URL}/${notificationId}`);
};

/**
 * Xóa tất cả notifications.
 *
 * Backend: DELETE /api/v1/notifications/all
 * Controller: NotificationController.deleteAllNotifications()
 * Service: NotificationService.deleteAllNotifications()
 *
 * @returns {Promise<number>} Số lượng đã xóa
 */
export const deleteAllNotifications = async () => {
  const response = await axiosInstance.delete(`${BASE_URL}/all`);
  // Backend trả về { "count": number }
  return response.data?.count || 0;
};

/**
 * Transform notification từ backend format sang frontend format.
 *
 * Backend UserNotificationResponse fields:
 * - id, title, content, status, is_read (Boolean), type, click_url
 * - created_at (LocalDateTime), project_id, project_name
 * - task_id, task_title, doc_id, document_title
 * - sender_id, sender_name
 *
 * @param {Object} backendNotification - UserNotificationResponse từ backend
 * @returns {Object} Frontend notification object
 */
const transformNotification = (backendNotification) => {
  return {
    // Core fields
    id: backendNotification.id,
    title: backendNotification.title || 'Thông báo',
    content: backendNotification.content || '',

    // Status: Backend có cả status (Integer) và is_read (Boolean)
    // Ưu tiên is_read nếu có, fallback sang status === 1 (SEEN)
    status: backendNotification.status,
    isRead: backendNotification.is_read ?? backendNotification.isRead ?? (backendNotification.status === 1),

    // Type và clickUrl đã được compute ở backend
    type: backendNotification.type || parseNotificationType(backendNotification),
    clickUrl: backendNotification.click_url || backendNotification.clickUrl || parseClickUrl(backendNotification),

    // Timestamp
    createdAt: backendNotification.created_at || backendNotification.createdAt || new Date().toISOString(),

    // Context data - Project
    projectId: backendNotification.project_id ?? backendNotification.projectId ?? null,
    projectName: backendNotification.project_name ?? backendNotification.projectName ?? null,

    // Context data - Task
    taskId: backendNotification.task_id ?? backendNotification.taskId ?? null,
    taskTitle: backendNotification.task_title ?? backendNotification.taskTitle ?? null,

    // Context data - Document
    docId: backendNotification.doc_id ?? backendNotification.docId ?? null,
    documentTitle: backendNotification.document_title ?? backendNotification.documentTitle ?? null,

    // Context data - Sender
    senderId: backendNotification.sender_id ?? backendNotification.senderId ?? null,
    senderName: backendNotification.sender_name ?? backendNotification.senderName ?? null,
  };
};

/**
 * Parse notification type từ backend data (fallback).
 *
 * Chỉ dùng khi backend không trả về field type.
 *
 * @param {Object} notification
 * @returns {string} Type: PROJECT_COMMENT, TASK_COMMENT, MENTION, DOCUMENT_COMMENT
 */
const parseNotificationType = (notification) => {
  const title = (notification.title || '').toLowerCase();
  const content = (notification.content || '').toLowerCase();

  if (title.includes('nhắc đến') || title.includes('mention') || content.includes('@')) {
    return 'MENTION';
  }
  if (title.includes('công việc') || title.includes('task')) {
    return 'TASK_COMMENT';
  }
  if (title.includes('tài liệu') || title.includes('document')) {
    return 'DOCUMENT_COMMENT';
  }
  return 'PROJECT_COMMENT';
};

/**
 * Parse click URL từ notification data (fallback).
 *
 * Chỉ dùng khi backend không trả về field click_url.
 *
 * @param {Object} notification
 * @returns {string} Click URL
 */
const parseClickUrl = (notification) => {
  const taskId = notification.task_id ?? notification.taskId;
  const projectId = notification.project_id ?? notification.projectId;
  const docId = notification.doc_id ?? notification.docId;

  // Task level → navigate to task detail
  if (taskId && projectId) {
    return `/projects/${projectId}#tasks`;
  }

  // Project level → navigate to discussion tab
  if (projectId) {
    return `/projects/${projectId}#discussions`;
  }

  // Document level
  if (docId) {
    return `/documents/${docId}`;
  }

  // Default → projects list
  return '/projects';
};

/**
 * Export default object với tất cả methods.
 */
const notificationApi = {
  getNotifications,
  getRecentNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
};

export default notificationApi;