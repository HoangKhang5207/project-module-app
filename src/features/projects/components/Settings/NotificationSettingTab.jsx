import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Typography,
  Radio,
  Space,
  Spin,
  Alert,
  message,
  Descriptions,
  Tag,
  Button,
  Divider,
  Result,
} from 'antd';
import {
  BellOutlined,
  SoundOutlined,
  UserOutlined,
  StopOutlined,
  SaveOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { notificationSettingApi } from '../../api';

const { Title, Text, Paragraph } = Typography;

/**
 * NotificationSettingTab Component - Tab cài đặt thông báo cá nhân cho dự án
 *
 * Maps to Backend:
 * - GET  /api/v1/notification-settings/my-settings
 *     → NotificationSettingController.getMySettings()
 *     → NotificationSettingService.getMySettings()
 *     → Trả về List<NotificationSettingResponse>
 *
 * - PUT  /api/v1/notification-settings
 *     → NotificationSettingController.updateSetting()
 *     → NotificationSettingService.updateSetting(NotificationSettingRequest)
 *     → Body: { projectId: Long, notificationType: String ("ALL" | "MENTION_ONLY" | "NONE") }
 *
 * Backend Response (NotificationSettingResponse):
 * - id: Long
 * - projectId: Long
 * - projectName: String
 * - notificationType: String ("ALL" | "MENTION_ONLY" | "NONE")
 * - description: String (mô tả loại thông báo)
 *
 * Backend Request (NotificationSettingRequest):
 * - projectId: Long (bắt buộc)
 * - notificationType: String (bắt buộc, "ALL" | "MENTION_ONLY" | "NONE")
 *
 * NotificationType enum (từ NotificationType.java):
 * - "ALL": Nhận tất cả thông báo
 * - "MENTION_ONLY": Chỉ nhận khi được @mention
 * - "NONE": Tắt thông báo
 *
 * Business Rules:
 * - Mỗi user có 1 setting cho mỗi project (unique: user_id + project_id)
 * - Nếu chưa có setting → mặc định ALL (nhận tất cả)
 * - User có thể thay đổi bất cứ lúc nào (không phụ thuộc trạng thái dự án)
 * - Setting ảnh hưởng đến cách hệ thống bắn notification khi có comment mới
 *   trong kênh thảo luận chung (project-level comments)
 *
 * @param {Object} props
 * @param {Object} props.project - ProjectResponse (dữ liệu dự án hiện tại)
 */
const NotificationSettingTab = ({ project }) => {
  // ============================================================
  // CONSTANTS - Mapping notification types
  // ============================================================

  /**
   * Notification type constants - mapping chính xác với NotificationType.java
   * Backend NotificationSettingRequest.notificationType là String ("ALL", "MENTION_ONLY", "NONE")
   */
  const NOTIFICATION_TYPE = {
    ALL: 'ALL',
    MENTION_ONLY: 'MENTION_ONLY',
    NONE: 'NONE',
  };

  /**
   * Labels cho từng loại thông báo
   */
  const NOTIFICATION_TYPE_LABEL = {
    [NOTIFICATION_TYPE.ALL]: 'Nhận tất cả thông báo',
    [NOTIFICATION_TYPE.MENTION_ONLY]: 'Chỉ khi được @mention',
    [NOTIFICATION_TYPE.NONE]: 'Tắt thông báo',
  };

  /**
   * Mô tả chi tiết cho từng loại thông báo
   */
  const NOTIFICATION_TYPE_DESC = {
    [NOTIFICATION_TYPE.ALL]:
      'Bạn sẽ nhận thông báo cho MỌI bình luận mới trong kênh thảo luận chung của dự án này. Phù hợp cho Leader hoặc người cần theo dõi sát.',
    [NOTIFICATION_TYPE.MENTION_ONLY]:
      'Bạn chỉ nhận thông báo khi ai đó sử dụng @email_của_bạn trong nội dung bình luận. Giảm thiểu thông báo không cần thiết.',
    [NOTIFICATION_TYPE.NONE]:
      'Tắt hoàn toàn thông báo cho dự án này. Bạn sẽ không nhận bất kỳ thông báo bình luận nào (trừ khi được giao task trực tiếp).',
  };

  /**
   * Màu tag cho từng loại thông báo
   */
  const NOTIFICATION_TYPE_COLOR = {
    [NOTIFICATION_TYPE.ALL]: 'green',
    [NOTIFICATION_TYPE.MENTION_ONLY]: 'orange',
    [NOTIFICATION_TYPE.NONE]: 'default',
  };

  /**
   * Icon cho từng loại thông báo
   */
  const NOTIFICATION_TYPE_ICON = {
    [NOTIFICATION_TYPE.ALL]: <SoundOutlined />,
    [NOTIFICATION_TYPE.MENTION_ONLY]: <UserOutlined />,
    [NOTIFICATION_TYPE.NONE]: <StopOutlined />,
  };

  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Loại thông báo hiện tại (từ DB) - Current notification type from DB */
  const [currentType, setCurrentType] = useState(null);

  /** Loại thông báo đang chọn (chưa save) - Selected notification type (unsaved) */
  const [selectedType, setSelectedType] = useState(null);

  /** Trạng thái loading khi lấy setting - Loading state when fetching settings */
  const [loading, setLoading] = useState(false);

  /** Trạng thái loading khi lưu setting - Loading state when saving settings */
  const [saving, setSaving] = useState(false);

  /** Lỗi khi load - Error state */
  const [error, setError] = useState(null);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load cài đặt thông báo của user hiện tại cho dự án này
   *
   * API: GET /api/v1/notification-settings/my-settings
   * Backend: NotificationSettingService.getMySettings()
   *   → Trả về List<NotificationSettingResponse> (tất cả projects)
   *   → FE filter theo projectId của dự án hiện tại
   *
   * Nếu không tìm thấy setting cho dự án này → mặc định ALL
   */
  const loadSettings = useCallback(async () => {
    if (!project?.id) return;

    setLoading(true);
    setError(null);
    try {
      const response = await notificationSettingApi.getMySettings();
      const settings = response.data || [];

      // Tìm setting cho dự án hiện tại
      const projectSetting = settings.find(
        (s) => s.projectId === project.id || s.project_id === project.id
      );

      if (projectSetting) {
        // Backend NotificationSettingResponse.notificationType có thể là String hoặc code
        // Xử lý mapping nếu cần
        const rawType =
          projectSetting.notificationType ?? projectSetting.notification_type;

        // Nếu là String → dùng trực tiếp
        // Nếu là Integer → map sang String
        let type = rawType;
        if (typeof rawType === 'number') {
          const codeMap = { 1: 'ALL', 2: 'MENTION_ONLY', 3: 'NONE' };
          type = codeMap[rawType] || 'ALL';
        }

        setCurrentType(type);
        setSelectedType(type);
      } else {
        // Chưa có setting → mặc định ALL
        setCurrentType(NOTIFICATION_TYPE.ALL);
        setSelectedType(NOTIFICATION_TYPE.ALL);
      }
    } catch (err) {
      console.error('Load notification settings error:', err);
      setError('Không thể tải cài đặt thông báo. Vui lòng thử lại.');
      setCurrentType(NOTIFICATION_TYPE.ALL);
      setSelectedType(NOTIFICATION_TYPE.ALL);
    } finally {
      setLoading(false);
    }
  }, [project?.id]);

  /**
   * Load settings khi component mount hoặc projectId thay đổi
   */
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý khi user chọn loại thông báo mới (chưa lưu)
   *
   * @param {Object} e - Radio change event
   */
  const handleTypeChange = (e) => {
    setSelectedType(e.target.value);
  };

  /**
   * Lưu cài đặt thông báo
   *
   * API: PUT /api/v1/notification-settings
   * Backend: NotificationSettingService.updateSetting(NotificationSettingRequest)
   *
   * * Backend NotificationSettingRequest:
   * - projectId: Long (bắt buộc)
   * - notificationType: String ("ALL" | "MENTION_ONLY" | "NONE") (bắt buộc)
   *
   * Backend sẽ:
   * - Tìm setting cũ theo (userId, projectId)
   * - Nếu có → cập nhật notificationType
   * - Nếu chưa → tạo mới
   */
  const handleSave = async () => {
    if (selectedType === currentType) {
      message.info('Cài đặt không thay đổi.');
      return;
    }

    setSaving(true);
    try {
      await notificationSettingApi.updateSetting({
        projectId: project.id,
        notificationType: selectedType,
      });

      setCurrentType(selectedType);
      message.success(
        `Đã cập nhật thông báo: "${NOTIFICATION_TYPE_LABEL[selectedType]}".`
      );
    } catch (err) {
      console.error('Save notification setting error:', err);
      const errorMsg =
        err.response?.data?.message || 'Không thể lưu cài đặt thông báo.';
      message.error(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  /**
   * Reset về giá trị đã lưu (hủy thay đổi chưa save)
   */
  const handleReset = () => {
    setSelectedType(currentType);
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /** Kiểm tra có thay đổi chưa save không - Check for unsaved changes */
  const hasChanges = selectedType !== currentType;

  // ============================================================
  // RENDER
  // ============================================================

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 48 }}>
        <Spin size="large" tip="Đang tải cài đặt thông báo..." />
      </div>
    );
  }

  if (error) {
    return (
      <Result
        status="warning"
        title="Không thể tải cài đặt"
        subTitle={error}
        extra={
          <Button type="primary" onClick={loadSettings} icon={<ReloadOutlined />}>
            Thử lại
          </Button>
        }
      />
    );
  }

  return (
    <div>
      {/* ============================================================ */}
      {/* HEADER: Tiêu đề + Mô tả                                     */}
      {/* ============================================================ */}
      <Card style={{ marginBottom: 16 }}>
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <Space>
            <BellOutlined style={{ fontSize: 20, color: '#1890ff' }} />
            <Title level={5} style={{ margin: 0 }}>
              Cài đặt thông báo cá nhân
            </Title>
          </Space>

          <Paragraph type="secondary" style={{ margin: 0 }}>
            Tùy chỉnh cách bạn nhận thông báo trong dự án{' '}
            <Text strong>"{project?.name}"</Text>. Cài đặt này chỉ ảnh hưởng đến
            thông báo từ <Text strong>kênh thảo luận chung</Text> của dự án.
            Thông báo khi được giao task hoặc @mention trực tiếp luôn được gửi.
          </Paragraph>
        </Space>
      </Card>

      {/* ============================================================ */}
      {/* CURRENT SETTING: Hiển thị cài đặt hiện tại                   */}
      {/* ============================================================ */}
      <Card style={{ marginBottom: 16 }}>
        <Descriptions
          title="Cài đặt hiện tại"
          column={1}
          size="small"
          bordered
        >
          <Descriptions.Item label="Dự án">
            {project?.name || 'N/A'}
          </Descriptions.Item>
          <Descriptions.Item label="Loại thông báo">
            <Tag
              color={NOTIFICATION_TYPE_COLOR[currentType] || 'default'}
              icon={NOTIFICATION_TYPE_ICON[currentType]}
            >
              {NOTIFICATION_TYPE_LABEL[currentType] || 'Chưa cài đặt'}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Mô tả">
            <Text type="secondary">
              {NOTIFICATION_TYPE_DESC[currentType] || 'N/A'}
            </Text>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* ============================================================ */}
      {/* CHANGE SETTING: Form thay đổi cài đặt                       */}
      {/* ============================================================ */}
      <Card
        title="Thay đổi cài đặt"
        extra={
          <Space>
            {/* Nút reset (chỉ hiện khi có thay đổi) - Reset button (only visible with changes) */}
            {hasChanges && (
              <Button size="small" onClick={handleReset}>
                Hoàn tác
              </Button>
            )}

            {/* Nút lưu - Save button */}
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSave}
              loading={saving}
              disabled={!hasChanges}
            >
              Lưu cài đặt
            </Button>
          </Space>
        }
      >
        {/* Thông báo có thay đổi chưa save - Unsaved changes alert */}
        {hasChanges && (
          <Alert
            type="warning"
            showIcon
            message="Bạn có thay đổi chưa lưu. Nhấn 'Lưu cài đặt' để áp dụng."
            style={{ marginBottom: 16 }}
          />
        )}

        <Radio.Group
          value={selectedType}
          onChange={handleTypeChange}
          style={{ width: '100%' }}
        >
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {/* ---- Option 1: ALL (Nhận tất cả) ---- */}
            <Card
              size="small"
              hoverable
              style={{
                borderColor:
                  selectedType === NOTIFICATION_TYPE.ALL
                    ? '#52c41a'
                    : undefined,
                cursor: 'pointer',
              }}
              onClick={() => setSelectedType(NOTIFICATION_TYPE.ALL)}
            >
              <Radio value={NOTIFICATION_TYPE.ALL}>
                <Space>
                  <SoundOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                  <div>
                    <Text strong style={{ fontSize: 14 }}>
                      {NOTIFICATION_TYPE_LABEL[NOTIFICATION_TYPE.ALL]}
                    </Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {NOTIFICATION_TYPE_DESC[NOTIFICATION_TYPE.ALL]}
                    </Text>
                  </div>
                </Space>
              </Radio>
            </Card>

            {/* ---- Option 2: MENTION_ONLY (Chỉ khi @mention) ---- */}
            <Card
              size="small"
              hoverable
              style={{
                borderColor:
                  selectedType === NOTIFICATION_TYPE.MENTION_ONLY
                    ? '#fa8c16'
                    : undefined,
                cursor: 'pointer',
              }}
              onClick={() => setSelectedType(NOTIFICATION_TYPE.MENTION_ONLY)}
            >
              <Radio value={NOTIFICATION_TYPE.MENTION_ONLY}>
                <Space>
                  <UserOutlined style={{ color: '#fa8c16', fontSize: 18 }} />
                  <div>
                    <Text strong style={{ fontSize: 14 }}>
                      {NOTIFICATION_TYPE_LABEL[NOTIFICATION_TYPE.MENTION_ONLY]}
                    </Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {NOTIFICATION_TYPE_DESC[NOTIFICATION_TYPE.MENTION_ONLY]}
                    </Text>
                  </div>
                </Space>
              </Radio>
            </Card>

            {/* ---- Option 3: NONE (Tắt thông báo) ---- */}
            <Card
              size="small"
              hoverable
              style={{
                borderColor:
                  selectedType === NOTIFICATION_TYPE.NONE
                    ? '#d9d9d9'
                    : undefined,
                cursor: 'pointer',
              }}
              onClick={() => setSelectedType(NOTIFICATION_TYPE.NONE)}
            >
              <Radio value={NOTIFICATION_TYPE.NONE}>
                <Space>
                  <StopOutlined style={{ color: '#bfbfbf', fontSize: 18 }} />
                  <div>
                    <Text strong style={{ fontSize: 14 }}>
                      {NOTIFICATION_TYPE_LABEL[NOTIFICATION_TYPE.NONE]}
                    </Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {NOTIFICATION_TYPE_DESC[NOTIFICATION_TYPE.NONE]}
                    </Text>
                  </div>
                </Space>
              </Radio>
            </Card>
          </Space>
        </Radio.Group>

        <Divider />

        {/* Hướng dẫn @mention - @mention guide */}
        <Alert
          type="info"
          showIcon
          message="Hướng dẫn @mention"
          description={
            <div>
              <div>
                • Sử dụng <Text code>@email@domain.com</Text> trong nội dung bình
                luận để tag người dùng.
              </div>
              <div>
                • Người được tag sẽ <Text strong>luôn</Text> nhận thông báo, bất
                kể cài đặt thông báo là gì.
              </div>
              <div>
                • Ví dụ: <Text code>@nguyenvana@genifast.vn</Text> sẽ tag người
                dùng có email đó.
              </div>
            </div>
          }
        />
      </Card>
    </div>
  );
};

export default NotificationSettingTab;