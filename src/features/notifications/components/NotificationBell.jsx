/**
 * NotificationBell Component - Nút chuông thông báo với dropdown
 *
 * ===== MỤC ĐÍCH / PURPOSE =====
 * - Hiển thị icon chuông với badge số thông báo chưa đọc
 * - Dropdown list notifications gần đây
 * - Real-time update qua WebSocket
 * - Click để navigate đến nội dung liên quan
 * - Xóa single/all notifications
 *
 * ===== FEATURES =====
 * - Badge hiển thị số unread (tối đa 99+)
 * - Dropdown với danh sách notifications gần đây (tối đa 10)
 * - Mark as read khi click vào notification
 * - Mark all as read button
 * - Delete single notification (swipe/button)
 * - Delete all notifications (với confirmation)
 * - Empty state khi không có notifications
 * - Loading state khi đang fetch
 *
 * ===== INTEGRATION =====
 * - Sử dụng NotificationContext để lấy/cập nhật state
 * - Sử dụng notificationApi để gọi REST API
 * - WebSocket updates được handle bởi useNotificationWebSocket hook
 *
 * ===== BACKEND MAPPING =====
 * - GET /api/v1/notifications/recent → Load dropdown list
 * - GET /api/v1/notifications/unread-count → Load badge count
 * - PUT /api/v1/notifications/{id}/read → Mark single as read
 * - PUT /api/v1/notifications/read-all → Mark all as read
 * - DELETE /api/v1/notifications/{id} → Delete single
 * - DELETE /api/v1/notifications/all → Delete all
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Badge,
  Dropdown,
  List,
  Typography,
  Space,
  Button,
  Empty,
  Spin,
  Avatar,
  Tag,
  Tooltip,
  Divider,
  Popconfirm,
  message,
} from 'antd';
import {
  BellOutlined,
  CheckOutlined,
  CommentOutlined,
  UserOutlined,
  FileTextOutlined,
  ProjectOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  ClearOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useNotificationContext } from '../context/NotificationContext';
import notificationApi from '../api/notificationApi';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

// Enable relative time plugin (e.g., "5 phút trước")
dayjs.extend(relativeTime);

const { Text, Paragraph } = Typography;

/**
 * Số lượng notifications hiển thị trong dropdown
 */
const DROPDOWN_LIMIT = 10;

/**
 * Mapping notification type → icon và màu
 */
const NOTIFICATION_TYPE_CONFIG = {
  PROJECT_COMMENT: {
    icon: <ProjectOutlined />,
    color: '#1890ff',
    label: 'Bình luận dự án',
  },
  TASK_COMMENT: {
    icon: <CommentOutlined />,
    color: '#52c41a',
    label: 'Bình luận công việc',
  },
  MENTION: {
    icon: <UserOutlined />,
    color: '#fa8c16',
    label: 'Được nhắc đến',
  },
  DOCUMENT_COMMENT: {
    icon: <FileTextOutlined />,
    color: '#722ed1',
    label: 'Bình luận tài liệu',
  },
};

/**
 * NotificationBell Component
 *
 * @returns {JSX.Element}
 */
const NotificationBell = () => {
  const navigate = useNavigate();

  // ============================================================
  // CONTEXT & STATE
  // ============================================================

  /**
   * Notification context - global state
   */
  const {
    notifications,
    unreadCount,
    setNotifications,
    markAsRead: markAsReadInContext,
    markAllAsRead: markAllAsReadInContext,
    removeNotification: removeNotificationInContext,
    removeAllNotifications: removeAllNotificationsInContext,
  } = useNotificationContext();

  /**
   * Local state cho dropdown
   */
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deletingId, setDeletingId] = useState(null); // ID của notification đang xóa

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load notifications gần đây khi dropdown mở lần đầu
   *
   * API: GET /api/v1/notifications/recent?limit=10
   */
  const loadRecentNotifications = useCallback(async () => {
    // Nếu đã có notifications trong context, không cần load lại
    if (notifications.length > 0) {
      return;
    }

    setLoading(true);
    try {
      const recentNotifications = await notificationApi.getRecentNotifications(DROPDOWN_LIMIT);

      console.log('[NotificationBell] Recent notifications loaded:', recentNotifications);

      setNotifications(recentNotifications);
    } catch (error) {
      console.error('[NotificationBell] Error loading notifications:', error);
      message.error('Không thể tải thông báo');
    } finally {
      setLoading(false);
    }
  }, [notifications.length, setNotifications]);

  /**
   * Load unread count khi component mount
   *
   * API: GET /api/v1/notifications/unread-count
   */
  const loadUnreadCount = useCallback(async () => {
    try {
      const count = await notificationApi.getUnreadCount();
      // Nếu chưa có notifications trong context, load luôn
      if (count > 0 && notifications.length === 0) {
        loadRecentNotifications();
      }
    } catch (error) {
      console.error('[NotificationBell] Error loading unread count:', error);
    }
  }, [notifications.length, loadRecentNotifications]);

  /**
   * Effect: Load unread count khi mount
   */
  useEffect(() => {
    loadUnreadCount();
  }, [loadUnreadCount]);

  /**
   * Effect: Load notifications khi dropdown mở
   */
  useEffect(() => {
    if (dropdownOpen && notifications.length === 0) {
      loadRecentNotifications();
    }
  }, [dropdownOpen, notifications.length, loadRecentNotifications]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý khi click vào một notification
   *
   * 1. Mark as read (API + Context)
   * 2. Close dropdown
   * 3. Navigate to clickUrl
   *
   * @param {Object} notification - Notification object
   */
  const handleNotificationClick = useCallback(
    async (notification) => {
      // Mark as read nếu chưa đọc
      if (!notification.isRead) {
        try {
          await notificationApi.markAsRead(notification.id);
          markAsReadInContext(notification.id);
        } catch (error) {
          console.error('[NotificationBell] Error marking as read:', error);
          // Continue navigation even if mark failed
        }
      }

      // Close dropdown
      setDropdownOpen(false);

      // Navigate to clickUrl
      if (notification.clickUrl) {
        navigate(notification.clickUrl);
      }
    },
    [navigate, markAsReadInContext]
  );

  /**
   * Xử lý khi click "Đánh dấu tất cả đã đọc"
   *
   * API: PUT /api/v1/notifications/read-all
   */
  const handleMarkAllAsRead = useCallback(async () => {
    if (unreadCount === 0) return;

    setMarkingAllRead(true);
    try {
      await notificationApi.markAllAsRead();
      markAllAsReadInContext();
      message.success('Đã đánh dấu tất cả là đã đọc');
    } catch (error) {
      console.error('[NotificationBell] Error marking all as read:', error);
      message.error('Không thể đánh dấu đã đọc');
    } finally {
      setMarkingAllRead(false);
    }
  }, [unreadCount, markAllAsReadInContext]);

  /**
   * Xử lý xóa một notification
   *
   * API: DELETE /api/v1/notifications/{id}
   *
   * @param {Object} notification - Notification to delete
   * @param {Event} e - Click event (để stop propagation)
   */
  const handleDeleteNotification = useCallback(
    async (notification, e) => {
      // Stop propagation để không trigger notification click
      if (e) {
        e.stopPropagation();
      }

      setDeletingId(notification.id);
      try {
        await notificationApi.deleteNotification(notification.id);
        removeNotificationInContext(notification.id);
        message.success('Đã xóa thông báo');
      } catch (error) {
        console.error('[NotificationBell] Error deleting notification:', error);
        message.error('Không thể xóa thông báo');
      } finally {
        setDeletingId(null);
      }
    },
    [removeNotificationInContext]
  );

  /**
   * Xử lý xóa tất cả notifications
   *
   * API: DELETE /api/v1/notifications/all
   */
  const handleDeleteAllNotifications = useCallback(async () => {
    if (notifications.length === 0) return;

    setDeletingAll(true);
    try {
      const result = await notificationApi.deleteAllNotifications();
      removeAllNotificationsInContext();
      message.success(`Đã xóa ${result} thông báo`);
    } catch (error) {
      console.error('[NotificationBell] Error deleting all notifications:', error);
      message.error('Không thể xóa thông báo');
    } finally {
      setDeletingAll(false);
    }
  }, [notifications.length, removeAllNotificationsInContext]);

  /**
   * Xử lý thay đổi trạng thái dropdown
   *
   * @param {boolean} open
   */
  const handleDropdownOpenChange = useCallback((open) => {
    setDropdownOpen(open);
  }, []);

  // ============================================================
  // RENDER HELPERS
  // ============================================================

  /**
   * Format thời gian tương đối
   *
   * @param {string} timestamp - ISO timestamp
   * @returns {string} Formatted relative time (e.g., "5 phút trước")
   */
  const formatRelativeTime = useCallback((timestamp) => {
    if (!timestamp) return '';
    return dayjs(timestamp).fromNow();
  }, []);

  /**
   * Lấy config cho notification type
   *
   * @param {string} type
   * @returns {Object} { icon, color, label }
   */
  const getTypeConfig = useCallback((type) => {
    return (
      NOTIFICATION_TYPE_CONFIG[type] || {
        icon: <BellOutlined />,
        color: '#8c8c8c',
        label: 'Thông báo',
      }
    );
  }, []);

  /**
   * Render một notification item trong dropdown list
   *
   * @param {Object} notification
   * @returns {JSX.Element}
   */
  const renderNotificationItem = useCallback(
    (notification) => {
      const typeConfig = getTypeConfig(notification.type);
      const isDeleting = deletingId === notification.id;

      return (
        <List.Item
          key={notification.id}
          onClick={() => handleNotificationClick(notification)}
          style={{
            cursor: 'pointer',
            padding: '12px 16px',
            backgroundColor: notification.isRead ? 'transparent' : '#e6f7ff',
            borderBottom: '1px solid #f0f0f0',
            transition: 'background-color 0.2s',
            opacity: isDeleting ? 0.5 : 1,
          }}
          className="notification-item"
        >
          <List.Item.Meta
            avatar={
              <Avatar
                size={40}
                style={{
                  backgroundColor: notification.isRead ? '#f5f5f5' : typeConfig.color,
                  color: notification.isRead ? '#8c8c8c' : '#fff',
                }}
                icon={typeConfig.icon}
              />
            }
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text
                  strong={!notification.isRead}
                  style={{
                    fontSize: 13,
                    maxWidth: 200,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {notification.title}
                </Text>

                <Space size={4}>
                  {/* Unread indicator */}
                  {!notification.isRead && (
                    <Badge status="processing" style={{ marginLeft: 4 }} />
                  )}

                  {/* Delete button */}
                  <Tooltip title="Xóa thông báo">
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      loading={isDeleting}
                      onClick={(e) => handleDeleteNotification(notification, e)}
                      style={{
                        opacity: 0.6,
                        transition: 'opacity 0.2s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = 1)}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = 0.6)}
                    />
                  </Tooltip>
                </Space>
              </div>
            }
            description={
              <div>
                {/* Content preview */}
                <Paragraph
                  type="secondary"
                  ellipsis={{ rows: 2 }}
                  style={{ fontSize: 12, marginBottom: 4 }}
                >
                  {notification.content}
                </Paragraph>

                {/* Footer: Type tag + Timestamp */}
                <Space size={8}>
                  <Tag
                    color={notification.isRead ? 'default' : typeConfig.color}
                    style={{ fontSize: 10, lineHeight: '16px', margin: 0 }}
                  >
                    {typeConfig.label}
                  </Tag>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    <ClockCircleOutlined style={{ marginRight: 4 }} />
                    {formatRelativeTime(notification.createdAt)}
                  </Text>
                </Space>
              </div>
            }
          />
        </List.Item>
      );
    },
    [getTypeConfig, handleNotificationClick, handleDeleteNotification, formatRelativeTime, deletingId]
  );

  // ============================================================
  // DROPDOWN CONTENT
  // ============================================================

  /**
   * Nội dung dropdown - danh sách notifications
   */
  const dropdownContent = useMemo(() => {
    return (
      <div
        style={{
          width: 400,
          maxHeight: 520,
          background: '#fff',
          borderRadius: 8,
          boxShadow: '0 6px 16px rgba(0, 0, 0, 0.12)',
          overflow: 'hidden',
        }}
      >
        {/* ============================================================ */}
        {/* HEADER                                                        */}
        {/* ============================================================ */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #f0f0f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#fafafa',
          }}
        >
          <Space>
            <BellOutlined style={{ fontSize: 16 }} />
            <Text strong>Thông báo</Text>
            {unreadCount > 0 && (
              <Badge
                count={unreadCount}
                style={{ backgroundColor: '#1890ff' }}
                size="small"
              />
            )}
          </Space>

          {/* Action buttons */}
          <Space size={4}>
            {/* Mark all as read button */}
            {unreadCount > 0 && (
              <Tooltip title="Đánh dấu tất cả đã đọc">
                <Button
                  type="text"
                  size="small"
                  icon={<CheckOutlined />}
                  loading={markingAllRead}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMarkAllAsRead();
                  }}
                />
              </Tooltip>
            )}

            {/* Delete all button */}
            {notifications.length > 0 && (
              <Popconfirm
                title="Xóa tất cả thông báo?"
                description="Hành động này không thể hoàn tác."
                onConfirm={handleDeleteAllNotifications}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true, loading: deletingAll }}
              >
                <Tooltip title="Xóa tất cả">
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<ClearOutlined />}
                    loading={deletingAll}
                    onClick={(e) => e.stopPropagation()}
                  />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        </div>

        {/* ============================================================ */}
        {/* NOTIFICATIONS LIST                                            */}
        {/* ============================================================ */}
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {loading ? (
            /* Loading state */
            <div style={{ padding: 40, textAlign: 'center' }}>
              <Spin tip="Đang tải thông báo..." />
            </div>
          ) : notifications.length === 0 ? (
            /* Empty state */
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Không có thông báo nào"
              style={{ padding: '40px 0' }}
            />
          ) : (
            /* Notifications list */
            <List
              dataSource={notifications.slice(0, DROPDOWN_LIMIT)}
              renderItem={renderNotificationItem}
              style={{ padding: 0 }}
            />
          )}
        </div>

        {/* ============================================================ */}
        {/* FOOTER                                                        */}
        {/* ============================================================ */}
        {notifications.length > 0 && (
          <>
            <Divider style={{ margin: 0 }} />
            <div
              style={{
                padding: '8px 16px',
                textAlign: 'center',
                background: '#fafafa',
              }}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>
                Hiển thị {Math.min(notifications.length, DROPDOWN_LIMIT)} thông báo gần nhất
              </Text>
            </div>
          </>
        )}
      </div>
    );
  }, [
    notifications,
    unreadCount,
    loading,
    markingAllRead,
    deletingAll,
    renderNotificationItem,
    handleMarkAllAsRead,
    handleDeleteAllNotifications,
  ]);

  // ============================================================
  // MAIN RENDER
  // ============================================================

  return (
    <Dropdown
      dropdownRender={() => dropdownContent}
      trigger={['click']}
      open={dropdownOpen}
      onOpenChange={handleDropdownOpenChange}
      placement="bottomRight"
      arrow={{ pointAtCenter: true }}
    >
      <Badge
        count={unreadCount}
        overflowCount={99}
        size="small"
        offset={[-2, 2]}
      >
        <Button
          type="text"
          shape="circle"
          icon={<BellOutlined style={{ fontSize: 18, color: '#fff' }} />}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        />
      </Badge>
    </Dropdown>
  );
};

export default NotificationBell;