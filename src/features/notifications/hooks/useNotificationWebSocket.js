/**
 * useNotificationWebSocket Hook - Quản lý WebSocket connection cho notifications
 *
 * ===== MỤC ĐÍCH / PURPOSE =====
 * - Connect/disconnect WebSocket khi user login/logout
 * - Subscribe /user/queue/notifications để nhận realtime notifications
 * - Tự động reconnect khi mất kết nối
 * - Cập nhật NotificationContext khi nhận notification mới
 *
 * ===== SỬ DỤNG / USAGE =====
 * ```jsx
 * import { useNotificationWebSocket } from './hooks/useNotificationWebSocket';
 *
 * function App() {
 *   const { isConnected, connectionState } = useNotificationWebSocket();
 *   // ...
 * }
 * ```
 *
 * ===== DEPENDENCIES =====
 * - websocketService: Singleton WebSocket manager
 * - NotificationContext: Global notification state
 * - AuthContext: User authentication state
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import websocketService, { ConnectionState } from '../services/websocketService';
import { useNotificationContext } from '../context/NotificationContext';
import { message } from 'antd';

/**
 * Destination để subscribe notifications
 *
 * Spring sẽ route dựa trên Principal.getName() (email)
 */
const NOTIFICATION_DESTINATION = '/user/queue/notifications';

/**
 * Custom hook để quản lý WebSocket connection cho notifications
 *
 * @returns {Object} Hook state và methods
 * @returns {boolean} isConnected - WebSocket có đang kết nối không
 * @returns {string} connectionState - Trạng thái chi tiết (CONNECTING, CONNECTED, etc.)
 * @returns {Function} connect - Manually connect (thường không cần gọi)
 * @returns {Function} disconnect - Manually disconnect
 */
export const useNotificationWebSocket = () => {
  /**
   * State: Trạng thái kết nối
   */
  const [connectionState, setConnectionState] = useState(ConnectionState.DISCONNECTED);
  const [isConnected, setIsConnected] = useState(false);

  /**
   * Context: Notification state
   */
  const { addNotification } = useNotificationContext();

  /**
   * Ref: Track if component is mounted (để tránh state updates sau unmount)
   */
  const isMountedRef = useRef(true);

  /**
   * Ref: Track subscription để cleanup
   */
  const subscriptionRef = useRef(null);

  /**
   * Ref: Track state change unsubscribe function
   */
  const stateUnsubscribeRef = useRef(null);

  /**
   * Lấy access token từ localStorage
   *
   * @returns {string|null}
   */
  const getAccessToken = useCallback(() => {
    try {
      return localStorage.getItem('access_token');
    } catch (e) {
      console.error('[useNotificationWebSocket] Error reading access_token:', e);
      return null;
    }
  }, []);

  /**
   * Kiểm tra user đã đăng nhập chưa
   *
   * @returns {boolean}
   */
  const isLoggedIn = useCallback(() => {
    const token = getAccessToken();
    const user = localStorage.getItem('current_user');
    return !!token && !!user;
  }, [getAccessToken]);

  /**
   * Handler khi nhận notification từ WebSocket
   *
   * @param {Object} payload - NotificationWebSocketPayload từ Backend
   */
  const handleNotification = useCallback(
    (payload) => {
      if (!isMountedRef.current) return;

      console.log('[useNotificationWebSocket] Received notification:', payload);

      // Validate payload
      if (!payload || !payload.id) {
        console.warn('[useNotificationWebSocket] Invalid notification payload:', payload);
        return;
      }

      // Add to context (sẽ trigger re-render ở NotificationBell)
      addNotification({
        id: payload.id,
        title: payload.title || 'Thông báo mới',
        content: payload.content || '',
        type: payload.type || 'PROJECT_COMMENT',
        clickUrl: payload.clickUrl || '/',
        projectId: payload.projectId,
        projectName: payload.projectName,
        taskId: payload.taskId,
        taskTitle: payload.taskTitle,
        senderId: payload.senderId,
        senderName: payload.senderName,
        createdAt: payload.createdAt || new Date().toISOString(),
        isRead: payload.isRead || false,
      });

      // Hiển thị notification toast (antd message)
      message.info({
        content: payload.title || 'Bạn có thông báo mới',
        duration: 4,
        key: `notification-${payload.id}`,
      });

      console.log('[useNotificationWebSocket] Notification added to context:', payload);
    },
    [addNotification]
  );

  /**
   * Connect đến WebSocket server
   */
  const connect = useCallback(async () => {
    // Kiểm tra đăng nhập
    if (!isLoggedIn()) {
      console.log('[useNotificationWebSocket] User not logged in, skipping connect');
      return;
    }

    const token = getAccessToken();
    if (!token) {
      console.log('[useNotificationWebSocket] No access token, skipping connect');
      return;
    }

    try {
      // Connect
      await websocketService.connect(token);

      // Subscribe đến notifications
      if (websocketService.isConnected()) {
        subscriptionRef.current = websocketService.subscribe(
          NOTIFICATION_DESTINATION,
          handleNotification
        );
        console.log('[useNotificationWebSocket] Subscribed to:', NOTIFICATION_DESTINATION);
      }
    } catch (error) {
      console.error('[useNotificationWebSocket] Connection failed:', error);
      // Không throw - hook không nên crash app
    }
  }, [isLoggedIn, getAccessToken, handleNotification]);

  /**
   * Disconnect khỏi WebSocket server
   */
  const disconnect = useCallback(() => {
    // Unsubscribe
    if (subscriptionRef.current) {
      try {
        subscriptionRef.current.unsubscribe();
      // eslint-disable-next-line no-unused-vars
      } catch (e) {
        // Ignore
      }
      subscriptionRef.current = null;
    }

    // Disconnect
    websocketService.disconnect();
  }, []);

  /**
   * Effect: Setup state change listener
   */
  useEffect(() => {
    // Subscribe to connection state changes
    stateUnsubscribeRef.current = websocketService.onStateChange((newState, error) => {
      if (!isMountedRef.current) return;

      setConnectionState(newState);
      setIsConnected(newState === ConnectionState.CONNECTED);

      // Log reconnection events
      if (newState === ConnectionState.RECONNECTING) {
        console.log('[useNotificationWebSocket] Reconnecting...');
      } else if (newState === ConnectionState.CONNECTED) {
        console.log('[useNotificationWebSocket] Connected');
      } else if (newState === ConnectionState.ERROR && error) {
        console.error('[useNotificationWebSocket] Connection error:', error);
      }
    });

    return () => {
      if (stateUnsubscribeRef.current) {
        stateUnsubscribeRef.current();
        stateUnsubscribeRef.current = null;
      }
    };
  }, []);

  /**
   * Effect: Connect khi component mount và user đã đăng nhập
   */
  useEffect(() => {
    isMountedRef.current = true;

    // Chỉ connect nếu user đã đăng nhập
    if (isLoggedIn()) {
      connect();
    }

    return () => {
      isMountedRef.current = false;
      // Note: Không disconnect ở đây vì service là singleton
      // Disconnect sẽ được gọi khi logout
    };
  }, [isLoggedIn, connect]);

  /**
   * Effect: Listen for login/logout events
   */
  useEffect(() => {
    /**
     * Handler khi storage thay đổi (login/logout ở tab khác)
     */
    const handleStorageChange = (event) => {
      if (event.key === 'access_token') {
        if (event.newValue) {
          // Token mới được set (login)
          console.log('[useNotificationWebSocket] Token changed, reconnecting...');
          connect();
        } else {
          // Token bị xóa (logout)
          console.log('[useNotificationWebSocket] Token removed, disconnecting...');
          disconnect();
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [connect, disconnect]);

  return {
    isConnected,
    connectionState,
    connect,
    disconnect,
  };
};

export default useNotificationWebSocket;