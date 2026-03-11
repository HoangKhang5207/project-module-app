import axiosInstance from './axiosInstance';

const BASE_URL = '/api/v1/notification-settings';

/**
 * Notification Setting API Service - Dịch vụ API cài đặt thông báo cá nhân
 * Ánh xạ với các endpoint trong NotificationSettingController.java
 *
 * Cho phép mỗi user cấu hình cách nhận thông báo trong từng dự án:
 * - ALL: Nhận tất cả comment
 * - MENTION_ONLY: Chỉ nhận khi được @mention
 * - NONE: Tắt thông báo
 */
const notificationSettingApi = {
  /**
   * Lấy danh sách cài đặt thông báo của tôi - Get my notification settings
   * GET /api/v1/notification-settings/my-settings
   * Maps to: NotificationSettingController.getMySettings()
   *    -> NotificationSettingService.getMySettings()
   *
   * Returns: Danh sách cài đặt cho tất cả dự án mà user đã cấu hình
   * Mỗi mục gồm: projectId, projectName, notificationType, description
   *
   * @returns {Promise<Array>} List<NotificationSettingResponse>
   */
  getMySettings() {
    return axiosInstance.get(`${BASE_URL}/my-settings`);
  },

  /**
   * Cập nhật cài đặt thông báo cho một dự án - Update notification setting
   * PUT /api/v1/notification-settings
   * Maps to: NotificationSettingController.updateSetting()
   *    -> NotificationSettingService.updateSetting()
   *
   * Nếu chưa có setting cho project -> tự tạo mới
   * Nếu đã có -> cập nhật
   *
   * @param {Object} data - NotificationSettingRequest
   * @param {number} data.projectId - ID dự án (bắt buộc)
   * @param {string} data.notificationType - Loại thông báo: ALL | MENTION_ONLY | NONE (bắt buộc)
   * @returns {Promise<Object>} NotificationSettingResponse
   */
  updateSetting(data) {
    return axiosInstance.put(BASE_URL, data);
  },
};

export default notificationSettingApi;