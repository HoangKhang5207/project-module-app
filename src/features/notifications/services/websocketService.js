/**
 * WebSocket Service - Quản lý kết nối WebSocket với Backend
 *
 * ===== KIẾN TRÚC / ARCHITECTURE =====
 *
 * Frontend (React)          Backend (Spring Boot)
 *      │                           │
 *      │  1. CONNECT + JWT        │
 *      │ ───────────────────────► │ WebSocketConfig
 *      │                          │ ChannelInterceptor validates JWT
 *      │  2. Connected           │
 *      │ ◄─────────────────────── │
 *      │                          │
 *      │  3. SUBSCRIBE            │
 *      │  /user/queue/notifications│
 *      │ ───────────────────────► │
 *      │                          │
 *      │  4. MESSAGE              │ NotificationPushConsumer
 *      │ ◄─────────────────────── │ pushWebSocket()
 *      │                          │
 *
 * ===== PROTOCOL =====
 * - Transport: WebSocket (SockJS fallback)
 * - Messaging: STOMP (Simple Text Oriented Messaging Protocol)
 * - Auth: JWT token in STOMP CONNECT header
 *
 * ===== RECONNECTION STRATEGY =====
 * - Initial delay: 1 second
 * - Max delay: 30 seconds
 * - Backoff multiplier: 2x
 * - Max attempts: Unlimited (keep trying)
 */

import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

/**
 * Trạng thái kết nối WebSocket
 */
export const ConnectionState = {
  DISCONNECTED: 'DISCONNECTED',
  CONNECTING: 'CONNECTING',
  CONNECTED: 'CONNECTED',
  RECONNECTING: 'RECONNECTING',
  ERROR: 'ERROR',
};

/**
 * Cấu hình mặc định cho WebSocket
 */
const DEFAULT_CONFIG = {
  // URL endpoint WebSocket trên Backend
  // Development: http://localhost:8098/ws
  // Production: https://api.genifast.com/ws
  wsUrl: import.meta.env.VITE_API_BASE_URL
    ? `${import.meta.env.VITE_API_BASE_URL}/ws`
    : 'http://localhost:8098/ws',

  // Reconnection settings
  reconnectDelay: 1000, // Initial delay: 1 second
  maxReconnectDelay: 30000, // Max delay: 30 seconds
  reconnectMultiplier: 2, // Delay doubles each attempt

  // Heartbeat settings (STOMP heartbeat)
  heartbeatIncoming: 10000, // Server → Client: 10 seconds
  heartbeatOutgoing: 10000, // Client → Server: 10 seconds

  // Debug mode
  debug: import.meta.env.DEV, // Only in development
};

/**
 * WebSocket Service class
 *
 * Singleton pattern - chỉ một instance trong toàn app
 */
class WebSocketService {
  constructor() {
    /**
     * STOMP client instance
     * @type {Client|null}
     */
    this.client = null;

    /**
     * Trạng thái kết nối hiện tại
     * @type {string}
     */
    this.connectionState = ConnectionState.DISCONNECTED;

    /**
     * Callbacks cho state changes
     * @type {Set<Function>}
     */
    this.stateChangeCallbacks = new Set();

    /**
     * Message handlers cho các destinations
     * @type {Map<string, Set<Function>>}
     */
    this.messageHandlers = new Map();

    /**
     * Active subscriptions
     * @type {Map<string, Object>}
     */
    this.subscriptions = new Map();

    /**
     * Reconnect attempt count
     * @type {number}
     */
    this.reconnectAttempts = 0;

    /**
     * Current access token
     * @type {string|null}
     */
    this.accessToken = null;

    /**
     * Configuration
     */
    this.config = { ...DEFAULT_CONFIG };
  }

  /**
   * Cập nhật trạng thái kết nối và notify listeners
   *
   * @param {string} newState - Trạng thái mới
   * @param {Error|null} error - Lỗi (nếu có)
   */
  setConnectionState(newState, error = null) {
    const prevState = this.connectionState;
    this.connectionState = newState;

    if (this.config.debug) {
      console.log(`[WebSocket] State changed: ${prevState} → ${newState}`, error || '');
    }

    // Notify all listeners
    this.stateChangeCallbacks.forEach((callback) => {
      try {
        callback(newState, error);
      } catch (e) {
        console.error('[WebSocket] Error in state change callback:', e);
      }
    });
  }

  /**
   * Đăng ký listener cho state changes
   *
   * @param {Function} callback - (state: string, error?: Error) => void
   * @returns {Function} Unsubscribe function
   */
  onStateChange(callback) {
    this.stateChangeCallbacks.add(callback);
    // Return unsubscribe function
    return () => {
      this.stateChangeCallbacks.delete(callback);
    };
  }

  /**
   * Kết nối đến WebSocket server
   *
   * @param {string} accessToken - JWT access token
   * @returns {Promise<void>}
   */
  connect(accessToken) {
    return new Promise((resolve, reject) => {
      // Validate token
      if (!accessToken) {
        const error = new Error('Access token is required');
        this.setConnectionState(ConnectionState.ERROR, error);
        reject(error);
        return;
      }

      this.accessToken = accessToken;

      // Nếu đã connected, không làm gì
      if (this.connectionState === ConnectionState.CONNECTED && this.client?.connected) {
        if (this.config.debug) {
          console.log('[WebSocket] Already connected, skipping reconnect');
        }
        resolve();
        return;
      }

      // Disconnect existing client
      if (this.client) {
        this.disconnect();
      }

      this.setConnectionState(ConnectionState.CONNECTING);

      // Tạo STOMP client
      this.client = new Client({
        // SockJS factory function
        // SockJS sẽ thử WebSocket trước, fallback sang XHR streaming nếu cần
        webSocketFactory: () => new SockJS(this.config.wsUrl),

        // STOMP CONNECT headers - gửi JWT token
        connectHeaders: {
          Authorization: `Bearer ${accessToken}`,
        },

        // Heartbeat configuration
        heartbeatIncoming: this.config.heartbeatIncoming,
        heartbeatOutgoing: this.config.heartbeatOutgoing,

        // Reconnect configuration
        // STOMP.js tự động reconnect, ta chỉ cần configure delay
        reconnectDelay: this.calculateReconnectDelay(),

        // Debug logger (chỉ trong development)
        debug: this.config.debug
          ? (str) => {
              console.log(`[STOMP] ${str}`);
            }
          : () => {},

        // === CALLBACKS ===

        // Khi kết nối thành công
        onConnect: (frame) => {
          if (this.config.debug) {
            console.log('[WebSocket] Connected to server', frame);
          }

          this.reconnectAttempts = 0; // Reset reconnect counter
          this.setConnectionState(ConnectionState.CONNECTED);

          // Re-subscribe to all previously subscribed destinations
          this.resubscribeAll();

          resolve();
        },

        // Khi có lỗi STOMP
        onStompError: (frame) => {
          console.error('[WebSocket] STOMP error:', frame.headers['message'], frame.body);

          const error = new Error(frame.headers['message'] || 'STOMP error');
          this.setConnectionState(ConnectionState.ERROR, error);

          // Reject promise nếu đang trong quá trình connect ban đầu
          if (this.connectionState === ConnectionState.CONNECTING) {
            reject(error);
          }
        },

        // Khi mất kết nối (sẽ tự động reconnect)
        onDisconnect: () => {
          if (this.config.debug) {
            console.log('[WebSocket] Disconnected');
          }
          this.setConnectionState(ConnectionState.DISCONNECTED);
        },

        // Khi đang reconnecting
        onWebSocketClose: () => {
          if (this.connectionState === ConnectionState.CONNECTED) {
            this.reconnectAttempts++;
            this.setConnectionState(ConnectionState.RECONNECTING);

            // Update reconnect delay cho attempt tiếp theo
            if (this.client) {
              this.client.reconnectDelay = this.calculateReconnectDelay();
            }
          }
        },

        // Khi WebSocket error
        onWebSocketError: (event) => {
          console.error('[WebSocket] WebSocket error:', event);
        },
      });

      // Activate client (bắt đầu kết nối)
      this.client.activate();
    });
  }

  /**
   * Tính toán reconnect delay dựa trên số lần thử
   *
   * Exponential backoff với cap
   *
   * @returns {number} Delay in milliseconds
   */
  calculateReconnectDelay() {
    const delay = Math.min(
      this.config.reconnectDelay * Math.pow(this.config.reconnectMultiplier, this.reconnectAttempts),
      this.config.maxReconnectDelay
    );

    if (this.config.debug) {
      console.log(
        `[WebSocket] Reconnect delay: ${delay}ms (attempt ${this.reconnectAttempts + 1})`
      );
    }

    return delay;
  }

  /**
   * Subscribe đến một destination
   *
   * @param {string} destination - STOMP destination (VD: /user/queue/notifications)
   * @param {Function} callback - Message handler (message) => void
   * @returns {Object|null} Subscription object với unsubscribe method
   */
  subscribe(destination, callback) {
    // Validate
    if (!destination || typeof callback !== 'function') {
      console.error('[WebSocket] Invalid subscribe parameters');
      return null;
    }

    // Lưu handler
    if (!this.messageHandlers.has(destination)) {
      this.messageHandlers.set(destination, new Set());
    }
    this.messageHandlers.get(destination).add(callback);

    // Nếu đã connected, subscribe ngay
    if (this.client?.connected) {
      return this.createSubscription(destination);
    }

    // Nếu chưa connected, sẽ subscribe khi connected (trong resubscribeAll)
    if (this.config.debug) {
      console.log(`[WebSocket] Queued subscription for: ${destination}`);
    }

    // Return object với unsubscribe method
    return {
      destination,
      unsubscribe: () => {
        this.unsubscribe(destination, callback);
      },
    };
  }

  /**
   * Tạo STOMP subscription thực sự
   *
   * @param {string} destination
   * @returns {Object} Subscription
   */
  createSubscription(destination) {
    if (!this.client?.connected) {
      console.warn(`[WebSocket] Cannot subscribe to ${destination} - not connected`);
      return null;
    }

    // Nếu đã có subscription cho destination này, không tạo lại
    if (this.subscriptions.has(destination)) {
      if (this.config.debug) {
        console.log(`[WebSocket] Subscription already exists for: ${destination}`);
      }
      return this.subscriptions.get(destination);
    }

    const subscription = this.client.subscribe(destination, (message) => {
      // Parse message body
      let payload;
      try {
        payload = JSON.parse(message.body);
      } catch (e) {
        console.error('[WebSocket] Failed to parse message:', e, message.body);
        return;
      }

      if (this.config.debug) {
        console.log(`[WebSocket] Received message on ${destination}:`, payload);
      }

      // Gọi tất cả handlers đã đăng ký cho destination này
      const handlers = this.messageHandlers.get(destination);
      if (handlers) {
        handlers.forEach((handler) => {
          try {
            handler(payload);
          } catch (e) {
            console.error('[WebSocket] Error in message handler:', e);
          }
        });
      }
    });

    // Lưu subscription
    this.subscriptions.set(destination, subscription);

    if (this.config.debug) {
      console.log(`[WebSocket] Subscribed to: ${destination}`);
    }

    return {
      destination,
      unsubscribe: () => {
        this.unsubscribe(destination);
      },
    };
  }

  /**
   * Unsubscribe khỏi destination
   *
   * @param {string} destination
   * @param {Function|null} callback - Nếu specified, chỉ remove callback này
   */
  unsubscribe(destination, callback = null) {
    // Nếu có callback specific, chỉ remove callback đó
    if (callback && this.messageHandlers.has(destination)) {
      this.messageHandlers.get(destination).delete(callback);

      // Nếu không còn handlers, unsubscribe hoàn toàn
      if (this.messageHandlers.get(destination).size === 0) {
        this.messageHandlers.delete(destination);
      } else {
        return; // Còn handlers khác, không unsubscribe STOMP
      }
    } else {
      // Remove tất cả handlers
      this.messageHandlers.delete(destination);
    }

    // Unsubscribe STOMP subscription
    const subscription = this.subscriptions.get(destination);
    if (subscription) {
      try {
        subscription.unsubscribe();
      } catch (e) {
        console.warn('[WebSocket] Error unsubscribing:', e);
      }
      this.subscriptions.delete(destination);
    }

    if (this.config.debug) {
      console.log(`[WebSocket] Unsubscribed from: ${destination}`);
    }
  }

  /**
   * Re-subscribe tất cả subscriptions (sau khi reconnect)
   */
  resubscribeAll() {
    // Clear old subscriptions
    this.subscriptions.clear();

    // Re-subscribe to all destinations that have handlers
    this.messageHandlers.forEach((handlers, destination) => {
      if (handlers.size > 0) {
        this.createSubscription(destination);
      }
    });
  }

  /**
   * Gửi message đến server
   *
   * @param {string} destination - STOMP destination (VD: /app/chat)
   * @param {Object} body - Message body
   * @param {Object} headers - Additional headers
   */
  send(destination, body, headers = {}) {
    if (!this.client?.connected) {
      console.warn(`[WebSocket] Cannot send to ${destination} - not connected`);
      return false;
    }

    try {
      this.client.publish({
        destination,
        body: JSON.stringify(body),
        headers,
      });

      if (this.config.debug) {
        console.log(`[WebSocket] Sent message to ${destination}:`, body);
      }

      return true;
    } catch (e) {
      console.error('[WebSocket] Failed to send message:', e);
      return false;
    }
  }

  /**
   * Ngắt kết nối WebSocket
   */
  disconnect() {
    if (this.client) {
      try {
        // Unsubscribe all
        this.subscriptions.forEach((sub) => {
          try {
            sub.unsubscribe();
          // eslint-disable-next-line no-unused-vars
          } catch (e) {
            // Ignore
          }
        });
        this.subscriptions.clear();

        // Deactivate client
        this.client.deactivate();
      } catch (e) {
        console.warn('[WebSocket] Error during disconnect:', e);
      }

      this.client = null;
    }

    this.accessToken = null;
    this.reconnectAttempts = 0;
    this.setConnectionState(ConnectionState.DISCONNECTED);

    if (this.config.debug) {
      console.log('[WebSocket] Disconnected and cleaned up');
    }
  }

  /**
   * Kiểm tra trạng thái kết nối
   *
   * @returns {boolean}
   */
  isConnected() {
    return this.connectionState === ConnectionState.CONNECTED && this.client?.connected;
  }

  /**
   * Lấy trạng thái kết nối hiện tại
   *
   * @returns {string}
   */
  getConnectionState() {
    return this.connectionState;
  }
}

// Export singleton instance
const websocketService = new WebSocketService();
export default websocketService;