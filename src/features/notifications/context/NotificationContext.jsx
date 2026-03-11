/**
 * Notification Context - Quản lý state thông báo toàn cục
 *
 * ===== MỤC ĐÍCH / PURPOSE =====
 * - Lưu trữ danh sách notifications trong memory
 * - Cung cấp methods để add/mark as read/delete/clear notifications
 * - Được sử dụng bởi NotificationBell component
 *
 * ===== FLOW =====
 * 1. useNotificationWebSocket hook nhận notification từ WebSocket
 * 2. Gọi addNotification() từ context
 * 3. NotificationBell tự động re-render với notification mới
 * 4. Badge count tự động update
 *
 * ===== SYNC VỚI BACKEND =====
 * Context này chỉ quản lý state trong memory.
 * API calls được thực hiện ở component level (NotificationBell).
 * Sau khi API success, component gọi context methods để update local state.
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

/**
 * Shape của một notification object
 *
 * @typedef {Object} Notification
 * @property {number} id - ID từ UserNotificationEntity (để mark as read, delete)
 * @property {string} title - Tiêu đề notification
 * @property {string} content - Nội dung preview
 * @property {string} type - Loại: PROJECT_COMMENT, TASK_COMMENT, MENTION, DOCUMENT_COMMENT
 * @property {string} clickUrl - URL để navigate khi click
 * @property {number} projectId - ID dự án
 * @property {string} projectName - Tên dự án
 * @property {number|null} taskId - ID task (nếu là task comment)
 * @property {string|null} taskTitle - Tên task
 * @property {number} senderId - ID người gửi
 * @property {string} senderName - Tên người gửi
 * @property {string} createdAt - ISO timestamp
 * @property {boolean} isRead - Đã đọc chưa
 */

// Default context value với empty functions
const NotificationContext = createContext({
  notifications: [],
  unreadCount: 0,
  addNotification: () => {},
  markAsRead: () => {},
  markAllAsRead: () => {},
  removeNotification: () => {},
  removeAllNotifications: () => {},
  clearNotifications: () => {},
  setNotifications: () => {},
});

/**
 * Custom hook để access notification context
 *
 * @returns {Object} Notification context value
 * @throws {Error} Nếu sử dụng ngoài NotificationProvider
 */
// eslint-disable-next-line react-refresh/only-export-components
export const useNotificationContext = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationContext must be used within NotificationProvider');
  }
  return context;
};

/**
 * Số lượng notifications tối đa giữ trong memory
 *
 * Khi vượt quá, sẽ xóa notifications cũ nhất (FIFO)
 */
const MAX_NOTIFICATIONS = 50;

/**
 * NotificationProvider - Wrap app để cung cấp notification state
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children
 */
export const NotificationProvider = ({ children }) => {
  /**
   * State: Danh sách notifications (mới nhất ở đầu)
   */
  const [notifications, setNotificationsState] = useState([]);

  /**
   * Computed: Số lượng notifications chưa đọc
   */
  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  /**
   * Thêm notification mới vào đầu danh sách
   *
   * @param {Notification} notification
   */
  const addNotification = useCallback((notification) => {
    setNotificationsState((prev) => {
      // Kiểm tra duplicate bằng ID (idempotency)
      const exists = prev.some((n) => n.id === notification.id);
      if (exists) {
        console.log('[NotificationContext] Duplicate notification ignored:', notification.id);
        return prev;
      }

      // Thêm vào đầu, giới hạn MAX_NOTIFICATIONS
      const updated = [notification, ...prev];
      if (updated.length > MAX_NOTIFICATIONS) {
        // Xóa notifications cũ nhất (cuối array)
        return updated.slice(0, MAX_NOTIFICATIONS);
      }
      return updated;
    });
  }, []);

  /**
   * Mark một notification là đã đọc
   *
   * @param {number} notificationId
   */
  const markAsRead = useCallback((notificationId) => {
    setNotificationsState((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
  }, []);

  /**
   * Mark tất cả notifications là đã đọc
   */
  const markAllAsRead = useCallback(() => {
    setNotificationsState((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  /**
   * Xóa một notification khỏi list
   *
   * Gọi sau khi API DELETE thành công
   *
   * @param {number} notificationId
   */
  const removeNotification = useCallback((notificationId) => {
    setNotificationsState((prev) => prev.filter((n) => n.id !== notificationId));
  }, []);

  /**
   * Xóa tất cả notifications khỏi list
   *
   * Gọi sau khi API DELETE ALL thành công
   */
  const removeAllNotifications = useCallback(() => {
    setNotificationsState([]);
  }, []);

  /**
   * Xóa tất cả notifications (alias cho removeAllNotifications)
   *
   * @deprecated Use removeAllNotifications() instead
   */
  const clearNotifications = useCallback(() => {
    setNotificationsState([]);
  }, []);

  /**
   * Set toàn bộ notifications (dùng khi load từ API)
   *
   * @param {Notification[]} newNotifications
   */
  const setNotifications = useCallback((newNotifications) => {
    setNotificationsState(newNotifications);
  }, []);

  // Memoize context value để tránh unnecessary re-renders
  const contextValue = useMemo(
    () => ({
      notifications,
      unreadCount,
      addNotification,
      markAsRead,
      markAllAsRead,
      removeNotification,
      removeAllNotifications,
      clearNotifications,
      setNotifications,
    }),
    [
      notifications,
      unreadCount,
      addNotification,
      markAsRead,
      markAllAsRead,
      removeNotification,
      removeAllNotifications,
      clearNotifications,
      setNotifications,
    ]
  );

  return (
    <NotificationContext.Provider value={contextValue}>{children}</NotificationContext.Provider>
  );
};

export default NotificationContext;