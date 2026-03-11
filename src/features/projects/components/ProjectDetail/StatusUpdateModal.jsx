import React, { useState, useEffect } from 'react';
import {
  Modal,
  Radio,
  Space,
  Typography,
  Tag,
  Alert,
  message,
  DatePicker,
  Form,
  Divider,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  StopOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

import { projectApi } from '../../api';
import {
  PROJECT_STATUS,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_COLOR,
} from '../../constants';

const { Text, Paragraph } = Typography;

/**
 * StatusUpdateModal Component - Modal cập nhật trạng thái dự án (UPDATED VERSION)
 * Modal for updating project status (UPDATED VERSION)
 *
 * ==========================================================================
 * MAPPING BACKEND APIs:
 * ==========================================================================
 *
 * 1. Thay đổi trạng thái thông thường (ACTIVE → COMPLETED/EXPIRED/DELETED):
 *    - PATCH /api/v1/projects/{projectId}/status?status={newStatus}
 *    - Backend: ProjectController.updateProjectStatus()
 *      → ProjectService.updateProjectStatus()
 *    - Chỉ Org Manager được gọi
 *
 * 2. Tái kích hoạt dự án (COMPLETED/EXPIRED → ACTIVE):
 *    - PATCH /api/v1/projects/{projectId}/reactivate
 *    - Backend: ProjectController.reactivateProject()
 *      → ProjectService.reactivateProject(projectId, newEndDate)
 *    - Body: ReactivateProjectRequest { newEndDate: LocalDateTime }
 *    - Chỉ Org Manager được gọi
 *
 * ==========================================================================
 * BUSINESS RULES (Quy tắc nghiệp vụ):
 * ==========================================================================
 *
 * - Org Manager: được chuyển giữa tất cả trạng thái
 * - Từ COMPLETED → ACTIVE: newEndDate là optional
 * - Từ EXPIRED → ACTIVE: newEndDate là REQUIRED (phải > today)
 * - Backend check quyền qua @PreAuthorize, FE chỉ gọi API
 * - Dự án DELETED không hiển thị modal này (dùng Restore ở list)
 *
 * ==========================================================================
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {Object} props.project - Dữ liệu dự án hiện tại (ProjectResponse)
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi cập nhật thành công (nhận ProjectResponse mới)
 */
const StatusUpdateModal = ({ visible, project, onCancel, onSuccess }) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Trạng thái được chọn - Selected status */
  const [selectedStatus, setSelectedStatus] = useState(null);

  /** Trạng thái loading khi gọi API - Loading state during API calls */
  const [loading, setLoading] = useState(false);

  /** Form cho các trường bổ sung (như newEndDate) - Form for additional fields */
  const [form] = Form.useForm();

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra project hiện tại có phải COMPLETED không
   * Check if current project is COMPLETED
   */
  const isCurrentlyCompleted = project?.status === PROJECT_STATUS.COMPLETED;

  /**
   * Kiểm tra project hiện tại có phải EXPIRED không
   * Check if current project is EXPIRED
   */
  const isCurrentlyExpired = project?.status === PROJECT_STATUS.EXPIRED;

  /**
   * Kiểm tra user đang chọn chuyển về ACTIVE (tái kích hoạt)
   * Check if user is selecting to reactivate (change to ACTIVE)
   */
  const isReactivating = selectedStatus === PROJECT_STATUS.ACTIVE;

  /**
   * Kiểm tra xem newEndDate có bắt buộc không
   * Check if newEndDate is required
   * - EXPIRED → ACTIVE: Required
   * - COMPLETED → ACTIVE: Optional
   */
  const isNewEndDateRequired = isCurrentlyExpired && isReactivating;

  /**
   * Kiểm tra xem có cần hiển thị form chọn ngày không
   * Check if date picker should be shown
   * Chỉ hiển thị khi đang reactivate từ COMPLETED hoặc EXPIRED
   * Only show when reactivating from COMPLETED or EXPIRED
   */
  const shouldShowDatePicker =
    isReactivating && (isCurrentlyCompleted || isCurrentlyExpired);

  // ============================================================
  // EFFECTS
  // ============================================================

  /**
   * Reset form và state khi modal đóng/mở hoặc project thay đổi
   * Reset form and state when modal closes/opens or project changes
   */
  useEffect(() => {
    if (visible) {
      setSelectedStatus(null);
      form.resetFields();

      // Pre-fill ngày kết thúc gợi ý (hiện tại + 30 ngày)
      // Pre-fill suggested end date (current + 30 days)
      const suggestedDate = dayjs().add(30, 'day');
      form.setFieldsValue({ newEndDate: suggestedDate });
    }
  }, [visible, project, form]);

  // ============================================================
  // STATUS OPTIONS CONFIGURATION
  // ============================================================

  /**
   * Danh sách trạng thái có thể chuyển đổi
   * List of available status transitions
   *
   * Cấu hình động dựa trên trạng thái hiện tại của project
   * Dynamically configured based on current project status
   */
  const getStatusOptions = () => {
    const currentStatus = project?.status;

    // Cấu hình cơ bản cho tất cả trạng thái
    // Base configuration for all statuses
    const allOptions = [
      {
        value: PROJECT_STATUS.ACTIVE,
        label: PROJECT_STATUS_LABEL[PROJECT_STATUS.ACTIVE],
        icon: <ClockCircleOutlined />,
        color: PROJECT_STATUS_COLOR[PROJECT_STATUS.ACTIVE],
        description: 'Dự án đang hoạt động, cho phép mọi thao tác.',
        // Chỉ hiển thị như "Tái kích hoạt" nếu đang ở COMPLETED/EXPIRED
        // Only show as "Reactivate" if currently COMPLETED/EXPIRED
        isReactivate: currentStatus === PROJECT_STATUS.COMPLETED ||
                      currentStatus === PROJECT_STATUS.EXPIRED,
      },
      {
        value: PROJECT_STATUS.COMPLETED,
        label: PROJECT_STATUS_LABEL[PROJECT_STATUS.COMPLETED],
        icon: <CheckCircleOutlined />,
        color: PROJECT_STATUS_COLOR[PROJECT_STATUS.COMPLETED],
        description:
          'Đánh dấu dự án đã hoàn thành. Sau khi hoàn thành, hầu hết thao tác ghi sẽ bị chặn.',
        isReactivate: false,
      },
      {
        value: PROJECT_STATUS.EXPIRED,
        label: PROJECT_STATUS_LABEL[PROJECT_STATUS.EXPIRED],
        icon: <StopOutlined />,
        color: PROJECT_STATUS_COLOR[PROJECT_STATUS.EXPIRED],
        description: 'Đánh dấu dự án hết hạn (thường do hệ thống tự động).',
        isReactivate: false,
      },
      {
        value: PROJECT_STATUS.DELETED,
        label: PROJECT_STATUS_LABEL[PROJECT_STATUS.DELETED],
        icon: <DeleteOutlined />,
        color: PROJECT_STATUS_COLOR[PROJECT_STATUS.DELETED],
        description: 'Xóa mềm dự án. Dự án sẽ bị ẩn khỏi danh sách mặc định.',
        isReactivate: false,
      },
    ];

    // Lọc bỏ trạng thái hiện tại (không cho chọn trạng thái giống hiện tại)
    // Filter out current status (can't select same status)
    return allOptions.filter((opt) => opt.value !== currentStatus);
  };

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý khi chọn trạng thái mới
   * Handle status selection change
   *
   * @param {Object} e - Radio change event
   */
  const handleStatusChange = (e) => {
    const newStatus = e.target.value;
    setSelectedStatus(newStatus);

    // Reset form validation khi đổi selection
    // Reset form validation when selection changes
    form.resetFields();

    // Pre-fill ngày gợi ý nếu đang chọn reactivate
    // Pre-fill suggested date if selecting reactivate
    if (newStatus === PROJECT_STATUS.ACTIVE) {
      const suggestedDate = dayjs().add(30, 'day');
      form.setFieldsValue({ newEndDate: suggestedDate });
    }
  };

  /**
   * Xử lý submit thay đổi trạng thái
   * Handle status change submission
   *
   * Logic phân nhánh:
   * 1. Nếu chuyển về ACTIVE từ COMPLETED/EXPIRED → Gọi reactivateProject()
   * 2. Nếu chuyển sang trạng thái khác → Gọi updateProjectStatus()
   *
   * Branch logic:
   * 1. If changing to ACTIVE from COMPLETED/EXPIRED → Call reactivateProject()
   * 2. If changing to other status → Call updateProjectStatus()
   */
  const handleSubmit = async () => {
    // Validation: Phải chọn trạng thái
    // Validation: Must select a status
    if (selectedStatus === null) {
      message.warning('Vui lòng chọn trạng thái mới.');
      return;
    }

    // Validation: Không thay đổi nếu trạng thái giống nhau
    // Validation: No change if same status
    if (selectedStatus === project.status) {
      message.info('Trạng thái không thay đổi.');
      onCancel();
      return;
    }

    // Phân nhánh: Reactivate hoặc Update Status thông thường
    // Branch: Reactivate or Regular Status Update
    const shouldReactivate =
      selectedStatus === PROJECT_STATUS.ACTIVE &&
      (isCurrentlyCompleted || isCurrentlyExpired);

    if (shouldReactivate) {
      await handleReactivate();
    } else {
      await handleRegularStatusUpdate();
    }
  };

  /**
   * Xử lý tái kích hoạt dự án (COMPLETED/EXPIRED → ACTIVE)
   * Handle project reactivation (COMPLETED/EXPIRED → ACTIVE)
   *
   * API: PATCH /api/v1/projects/{projectId}/reactivate
   * Backend: ProjectController.reactivateProject()
   *   → ProjectService.reactivateProject(projectId, newEndDate)
   *
   * Business Rules:
   * - EXPIRED: newEndDate bắt buộc và phải > today
   * - COMPLETED: newEndDate optional
   */
  const handleReactivate = async () => {
    try {
      // Validate form nếu cần (EXPIRED bắt buộc có newEndDate)
      // Validate form if needed (EXPIRED requires newEndDate)
      if (isCurrentlyExpired) {
        await form.validateFields();
      }

      // Lấy giá trị newEndDate từ form (có thể null nếu COMPLETED và không nhập)
      // Get newEndDate from form (can be null if COMPLETED and not entered)
      const formValues = form.getFieldsValue();
      let newEndDate = null;

      if (formValues.newEndDate) {
        // Convert dayjs → ISO string (end of day để backend nhận đúng)
        // Convert dayjs → ISO string (end of day for backend)
        newEndDate = formValues.newEndDate.endOf('day').toISOString();
      }

      setLoading(true);

      // Gọi API reactivate
      // Call reactivate API
      const response = await projectApi.reactivateProject(
        project.id,
        newEndDate
      );

      const reactivatedProject = response.data;

      // Thông báo thành công
      // Success notification
      message.success(
        `Đã tái kích hoạt dự án "${reactivatedProject.name}" thành công!`
      );

      // Reset state và gọi callback
      // Reset state and call callback
      setSelectedStatus(null);
      form.resetFields();
      onSuccess(reactivatedProject);
    } catch (error) {
      // Xử lý lỗi validation form (AntD)
      // Handle form validation error (AntD)
      if (error.errorFields) {
        return; // Form sẽ tự hiển thị lỗi / Form will display error
      }

      // Xử lý lỗi từ API
      // Handle API error
      const apiError = error.response?.data;
      if (apiError?.message && error.response?.status !== 403) {
        message.error(apiError.message);
      } else if (error.response?.status === 403) {
        // 403 đã được interceptor xử lý, nhưng thêm thông báo cụ thể
        // 403 is handled by interceptor, but add specific message
        message.error('Bạn không có quyền tái kích hoạt dự án này.');
      } else {
        message.error('Không thể tái kích hoạt dự án. Vui lòng thử lại.');
      }
      console.error('Reactivate project error:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý cập nhật trạng thái thông thường (không phải reactivate)
   * Handle regular status update (not reactivate)
   *
   * API: PATCH /api/v1/projects/{projectId}/status?status={newStatus}
   * Backend: ProjectController.updateProjectStatus()
   *   → ProjectService.updateProjectStatus(projectId, newStatusValue)
   */
  const handleRegularStatusUpdate = async () => {
    setLoading(true);
    try {
      const response = await projectApi.updateProjectStatus(
        project.id,
        selectedStatus
      );

      const updatedProject = response.data;

      // Thông báo thành công với tên trạng thái mới
      // Success notification with new status name
      message.success(
        `Đã chuyển trạng thái dự án sang "${PROJECT_STATUS_LABEL[selectedStatus]}"`
      );

      // Reset state và gọi callback
      // Reset state and call callback
      setSelectedStatus(null);
      onSuccess(updatedProject);
    } catch (error) {
      const apiError = error.response?.data;
      if (apiError?.message && error.response?.status !== 403) {
        message.error(apiError.message);
      } else if (error.response?.status === 403) {
        message.error('Bạn không có quyền thay đổi trạng thái dự án này.');
      }
      console.error('Update project status error:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset tất cả state
   * Handle modal close - Reset all state
   */
  const handleCancel = () => {
    setSelectedStatus(null);
    form.resetFields();
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  // Lấy danh sách options dựa trên trạng thái hiện tại
  // Get options list based on current status
  const statusOptions = getStatusOptions();

  return (
    <Modal
      title={
        <Space>
          <PlayCircleOutlined />
          <span>Thay đổi trạng thái dự án</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText={isReactivating ? 'Tái kích hoạt' : 'Xác nhận'}
      cancelText="Hủy"
      width={550}
      maskClosable={false}
      destroyOnClose
    >
      {/* ============================================================ */}
      {/* TRẠNG THÁI HIỆN TẠI - CURRENT STATUS                         */}
      {/* ============================================================ */}
      <div style={{ marginBottom: 16 }}>
        <Text strong>Trạng thái hiện tại: </Text>
        <Tag color={PROJECT_STATUS_COLOR[project?.status]}>
          {PROJECT_STATUS_LABEL[project?.status]}
        </Tag>
      </div>

      {/* ============================================================ */}
      {/* CẢNH BÁO CHUNG - GENERAL WARNING                             */}
      {/* ============================================================ */}
      <Alert
        message="Lưu ý"
        description="Việc thay đổi trạng thái có thể ảnh hưởng đến khả năng chỉnh sửa dự án. Vui lòng xem mô tả bên dưới trước khi xác nhận."
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
      />

      {/* ============================================================ */}
      {/* CHỌN TRẠNG THÁI MỚI - SELECT NEW STATUS                      */}
      {/* ============================================================ */}
      <Radio.Group
        value={selectedStatus}
        onChange={handleStatusChange}
        style={{ width: '100%' }}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          {statusOptions.map((opt) => (
            <Radio
              key={opt.value}
              value={opt.value}
              style={{
                display: 'block',
                padding: '12px 16px',
                border: '1px solid #d9d9d9',
                borderRadius: 8,
                marginBottom: 8,
                background: selectedStatus === opt.value ? '#f0f5ff' : '#fff',
                borderColor:
                  selectedStatus === opt.value ? '#1890ff' : '#d9d9d9',
              }}
            >
              <Space>
                <Tag color={opt.color} icon={opt.icon}>
                  {opt.label}
                </Tag>
                {/* Badge "Tái kích hoạt" nếu đang chọn ACTIVE từ COMPLETED/EXPIRED */}
                {/* "Reactivate" badge if selecting ACTIVE from COMPLETED/EXPIRED */}
                {opt.isReactivate && (
                  <Tag color="blue" style={{ marginLeft: 4 }}>
                    Tái kích hoạt
                  </Tag>
                )}
              </Space>
              <Paragraph
                type="secondary"
                style={{ margin: '4px 0 0 24px', fontSize: 12 }}
              >
                {opt.description}
              </Paragraph>
            </Radio>
          ))}
        </Space>
      </Radio.Group>

      {/* ============================================================ */}
      {/* FORM CHỌN NGÀY KẾT THÚC MỚI (Chỉ khi Reactivate)             */}
      {/* NEW END DATE PICKER (Only when Reactivating)                 */}
      {/* ============================================================ */}
      {shouldShowDatePicker && (
        <>
          <Divider style={{ margin: '16px 0' }} />

          {/* Cảnh báo cho EXPIRED: Bắt buộc chọn ngày mới */}
          {/* Warning for EXPIRED: Required to select new date */}
          {isCurrentlyExpired && (
            <Alert
              message="Dự án đã hết hạn"
              description="Bạn cần chọn ngày kết thúc mới (trong tương lai) để tái kích hoạt dự án này."
              type="warning"
              showIcon
              icon={<CalendarOutlined />}
              style={{ marginBottom: 16 }}
            />
          )}

          {/* Thông tin cho COMPLETED: Ngày là optional */}
          {/* Info for COMPLETED: Date is optional */}
          {isCurrentlyCompleted && (
            <Alert
              message="Gia hạn dự án (tùy chọn)"
              description="Bạn có thể chọn ngày kết thúc mới để gia hạn thời gian hoạt động của dự án, hoặc để trống nếu không cần thay đổi."
              type="info"
              showIcon
              icon={<CalendarOutlined />}
              style={{ marginBottom: 16 }}
            />
          )}

          {/* Form chọn ngày */}
          {/* Date picker form */}
          <Form form={form} layout="vertical">
            <Form.Item
              label={
                <Space>
                  <CalendarOutlined />
                  <span>Ngày kết thúc mới</span>
                </Space>
              }
              name="newEndDate"
              rules={
                isNewEndDateRequired
                  ? [
                      {
                        required: true,
                        message: 'Vui lòng chọn ngày kết thúc mới cho dự án hết hạn',
                      },
                      {
                        validator: (_, value) => {
                          if (value && value.isBefore(dayjs(), 'day')) {
                            return Promise.reject(
                              new Error('Ngày kết thúc phải sau ngày hôm nay')
                            );
                          }
                          return Promise.resolve();
                        },
                      },
                    ]
                  : [
                      // COMPLETED: Optional nhưng nếu có thì phải > today
                      // COMPLETED: Optional but if provided must be > today
                      {
                        validator: (_, value) => {
                          if (value && value.isBefore(dayjs(), 'day')) {
                            return Promise.reject(
                              new Error('Ngày kết thúc phải sau ngày hôm nay')
                            );
                          }
                          return Promise.resolve();
                        },
                      },
                    ]
              }
              tooltip={
                isCurrentlyExpired
                  ? 'Bắt buộc - Dự án hết hạn cần ngày kết thúc mới'
                  : 'Tùy chọn - Để trống nếu không cần gia hạn'
              }
            >
              <DatePicker
                style={{ width: '100%' }}
                format="DD/MM/YYYY"
                placeholder={
                  isCurrentlyExpired
                    ? 'Chọn ngày kết thúc mới (bắt buộc)'
                    : 'Chọn ngày kết thúc mới (tùy chọn)'
                }
                disabledDate={(current) =>
                  current && current < dayjs().startOf('day')
                }
                showToday
              />
            </Form.Item>
          </Form>

          {/* Thông tin sau khi tái kích hoạt */}
          {/* Info after reactivation */}
          <Alert
            message="Sau khi tái kích hoạt"
            description={
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  Dự án sẽ chuyển về trạng thái{' '}
                  <Tag color="green">Đang hoạt động</Tag>
                </li>
                <li>Tất cả thao tác chỉnh sửa sẽ được kích hoạt lại</li>
                <li>Thành viên có thể tiếp tục làm việc bình thường</li>
                {isCurrentlyExpired && (
                  <li>
                    <Text type="warning">
                      Ngày kết thúc sẽ được cập nhật theo lựa chọn của bạn
                    </Text>
                  </li>
                )}
              </ul>
            }
            type="info"
            showIcon
            style={{ marginTop: 8 }}
          />
        </>
      )}
    </Modal>
  );
};

export default StatusUpdateModal;