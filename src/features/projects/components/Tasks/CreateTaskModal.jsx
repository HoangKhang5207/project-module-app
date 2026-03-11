import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  Form,
  Input,
  DatePicker,
  Select,
  message,
  Space,
  Typography,
  Alert,
  Spin,
} from 'antd';
import { PlusOutlined, FileTextOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { projectTaskApi, projectMemberApi } from '../../api';
import { DATE_FORMAT } from '../../constants';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

/**
 * CreateTaskModal Component - Modal tạo công việc mới trong dự án
 * Modal for creating a new task in the project
 *
 * Maps to: POST /api/v1/projects/tasks
 * Backend: ProjectController.createTask() → ProjectService.createTask()
 *
 * Request body (ProjectTaskCreateRequest):
 * - project_id: Long (bắt buộc) - ID dự án
 * - title: String (bắt buộc) - Tiêu đề task
 * - description: String (tùy chọn) - Mô tả chi tiết
 * - due_date: LocalDateTime (tùy chọn) - Hạn hoàn thành
 * - assignee_id: Long (tùy chọn) - ID user được giao việc
 *
 * Business Rules (từ ProjectService.createTask):
 * - Task khởi tạo trạng thái TODO (0)
 * - dueDate phải nằm trong khoảng start_date → end_date của dự án
 * - Assignee (nếu có) phải là thành viên active trong dự án
 * - Dự án phải ACTIVE
 * RBAC: Cần quyền projects:task:create
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án
 * @param {Object} props.project - ProjectResponse (để lấy start_date, end_date)
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi tạo task thành công
 */
const CreateTaskModal = ({ visible, projectId, project, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  /** Danh sách thành viên dự án (để chọn assignee) - Project members for assignee selection */
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách thành viên dự án khi mở modal
   * Fetch project members when modal opens (for assignee dropdown)
   *
   * API: GET /api/v1/projects/{projectId}/members
   * Backend: ProjectService.getProjectMembers() → List<ProjectMemberResponse>
   */
  useEffect(() => {
    if (visible && projectId) {
      loadMembers();
    }
  }, [visible, projectId]);

  const loadMembers = async () => {
    setLoadingMembers(true);
    try {
      const response = await projectMemberApi.getMembers(projectId);
      setMembers(response.data || []);
    } catch (error) {
      console.error('Load members for task creation error:', error);
      message.error('Không thể tải danh sách thành viên.');
    } finally {
      setLoadingMembers(false);
    }
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Giới hạn ngày cho DatePicker dựa trên thời gian dự án
   * DatePicker date range limits based on project timeline
   *
   * Business Rule (từ ProjectService.createTask):
   * - dueDate không được trước start_date của dự án
   * - dueDate không được sau end_date của dự án
   */
  const disabledDate = useMemo(() => {
    return (current) => {
      if (!current) return false;

      // Không cho chọn ngày trong quá khứ (trước hôm nay)
      // Disable dates in the past
      if (current.isBefore(dayjs().startOf('day'))) return true;

      // Không cho chọn ngày ngoài khoảng dự án
      // Disable dates outside project range
      if (project?.startDate && current.isBefore(dayjs(project.startDate).startOf('day'))) {
        return true;
      }
      if (project?.endDate && current.isAfter(dayjs(project.endDate).endOf('day'))) {
        return true;
      }

      return false;
    };
  }, [project?.startDate, project?.endDate]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý submit form tạo task
   * Handle form submission for task creation
   *
   * API: POST /api/v1/projects/tasks
   * Body: ProjectTaskCreateRequest
   * {
   *   "projectId": 1,
   *   "title": "...",
   *   "description": "...",
   *   "dueDate": "2025-06-15T23:59:59",
   *   "assigneeId": 5
   * }
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      setLoading(true);

      // Chuẩn bị payload mapping chính xác với ProjectTaskCreateRequest
      // Prepare payload matching ProjectTaskCreateRequest exactly
      const payload = {
        projectId: projectId,
        title: values.title.trim(),
        description: values.description?.trim() || null,
        dueDate: values.dueDate
          ? values.dueDate.format(DATE_FORMAT.API)
          : null,
        assigneeId: values.assigneeId || null,
      };

      await projectTaskApi.createTask(payload);
      message.success('Đã tạo công việc thành công!');
      form.resetFields();
      onSuccess?.();
    } catch (error) {
      if (error.errorFields) {
        // Form validation error - Lỗi validate form localUI
        return;
      }
      console.error('Create task error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể tạo công việc.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset form khi đóng
   * Handle modal close - Reset form on close
   */
  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Modal
      title={
        <Space>
          <FileTextOutlined />
          <span>Tạo công việc mới</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Tạo công việc"
      cancelText="Hủy"
      width={600}
      destroyOnClose
      maskClosable={false}
    >
      {/* Thông báo hướng dẫn - Instruction alert */}
      <Alert
        type="info"
        showIcon
        message="Lưu ý khi tạo công việc"
        description={
          <div>
            <div>• Trạng thái khởi tạo luôn là <Text strong>"Cần làm" (TODO)</Text>.</div>
            <div>
              • Hạn hoàn thành phải nằm trong khoảng thời gian dự án
              {project?.startDate && project?.endDate && (
                <span>
                  : <Text code>{dayjs(project.startDate).format(DATE_FORMAT.DISPLAY)}</Text>
                  {' → '}
                  <Text code>{dayjs(project.endDate).format(DATE_FORMAT.DISPLAY)}</Text>
                </span>
              )}
              .
            </div>
            <div>• Người thực hiện phải là thành viên đang hoạt động trong dự án.</div>
          </div>
        }
        style={{ marginBottom: 16 }}
      />

      <Spin spinning={loadingMembers}>
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
        >
          {/* Tiêu đề task - Task title (bắt buộc / required) */}
          <Form.Item
            name="title"
            label="Tiêu đề / Title"
            rules={[
              { required: true, message: 'Vui lòng nhập tiêu đề công việc!' },
              { max: 255, message: 'Tiêu đề không được vượt quá 255 ký tự!' },
              {
                whitespace: true,
                message: 'Tiêu đề không được chỉ chứa khoảng trắng!',
              },
            ]}
          >
            <Input
              placeholder="Nhập tiêu đề công việc..."
              maxLength={255}
              showCount
            />
          </Form.Item>

          {/* Mô tả task - Task description (tùy chọn / optional) */}
          <Form.Item
            name="description"
            label="Mô tả / Description"
            rules={[
              { max: 2000, message: 'Mô tả không được vượt quá 2000 ký tự!' },
            ]}
          >
            <TextArea
              placeholder="Mô tả chi tiết công việc cần làm..."
              rows={4}
              maxLength={2000}
              showCount
            />
          </Form.Item>

          {/* Hạn hoàn thành - Due date (tùy chọn / optional) */}
          <Form.Item
            name="dueDate"
            label="Hạn hoàn thành / Due Date"
          >
            <DatePicker
              showTime={{ format: 'HH:mm' }}
              format={DATE_FORMAT.DISPLAY_DATETIME}
              placeholder="Chọn hạn hoàn thành..."
              style={{ width: '100%' }}
              disabledDate={disabledDate}
            />
          </Form.Item>

          {/* Người thực hiện - Assignee (tùy chọn / optional) */}
          <Form.Item
            name="assigneeId"
            label="Người thực hiện / Assignee"
          >
            <Select
              placeholder="Chọn người thực hiện (không bắt buộc)..."
              allowClear
              showSearch
              optionFilterProp="label"
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              notFoundContent={
                loadingMembers ? <Spin size="small" /> : 'Không tìm thấy thành viên'
              }
            >
              {members.map((member) => (
                <Option
                  key={member.user_id}
                  value={member.user_id}
                  label={`${member.user_full_name} ${member.user_email}`}
                >
                  <Space>
                    <UserOutlined />
                    <span>{member.user_full_name || 'N/A'}</span>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      ({member.user_email})
                    </Text>
                  </Space>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Spin>
    </Modal>
  );
};

export default CreateTaskModal;