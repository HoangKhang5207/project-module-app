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
  Spin,
  Tag,
  Descriptions,
} from 'antd';
import { EditOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { projectTaskApi, projectMemberApi } from '../../api';
import {
  DATE_FORMAT,
  TASK_STATUS_LABEL,
  TASK_STATUS_COLOR,
} from '../../constants';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

/**
 * UpdateTaskModal Component - Modal cập nhật NỘI DUNG task
 * Modal for updating task DETAILS (NOT status)
 *
 * Maps to: PUT /api/v1/projects/tasks/{taskId}
 * Backend: ProjectController.updateTaskDetails()
 *   → ProjectService.updateTaskDetails(taskId, ProjectTaskUpdateRequest)
 *
 * Request body (ProjectTaskUpdateRequest):
 * - title: String (tùy chọn) - Tiêu đề mới
 * - description: String (tùy chọn) - Mô tả mới
 * - due_date: LocalDateTime (tùy chọn) - Hạn mới
 * - assignee_id: Long (tùy chọn) - Assignee mới
 *
 * Business Rules (từ ProjectService.updateTaskDetails):
 * - KHÔNG xử lý status ở API này (dùng updateTaskStatus riêng)
 * - Chỉ Leader hoặc role có quyền projects:task:update
 * - Dự án phải ACTIVE
 * RBAC: Cần quyền projects:task:update
 *
 * Lưu ý quan trọng: Modal này KHÔNG cho phép đổi status.
 * Status được đổi inline qua TaskStatusSelect component.
 * Important: This modal does NOT allow status changes.
 * Status is changed inline via TaskStatusSelect component.
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {Object} props.task - ProjectTaskResponse (task cần cập nhật)
 * @param {Object} props.project - ProjectResponse (để lấy danh sách thành viên + giới hạn ngày)
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi cập nhật thành công
 */
const UpdateTaskModal = ({ visible, task, project, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  /** Danh sách thành viên dự án (để chọn assignee mới) - Project members for assignee selection */
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // ============================================================
  // DATA LOADING & FORM INITIALIZATION
  // ============================================================

  /**
   * Load thành viên dự án và khởi tạo form khi mở modal
   * Load project members and initialize form when modal opens
   */
  useEffect(() => {
    if (visible && task && project?.id) {
      loadMembers();
      initializeForm();
    }
  }, [visible, task, project?.id]);

  /**
   * Lấy danh sách thành viên dự án
   * Fetch project members for the assignee dropdown
   *
   * API: GET /api/v1/projects/{projectId}/members
   */
  const loadMembers = async () => {
    setLoadingMembers(true);
    try {
      const response = await projectMemberApi.getMembers(project.id);
      setMembers(response.data || []);
    } catch (error) {
      console.error('Load members for task update error:', error);
    } finally {
      setLoadingMembers(false);
    }
  };

  /**
   * Khởi tạo giá trị form từ task hiện tại
   * Initialize form values from current task data
   *
   * Mapping ProjectTaskResponse fields → Form fields:
   * - title → title
   * - description → description
   * - dueDate → dueDate (convert to dayjs)
   * - assigneeId → assigneeId
   */
  const initializeForm = () => {
    if (!task) return;

    form.setFieldsValue({
      title: task.title || '',
      description: task.description || '',
      dueDate: task.dueDate ? dayjs(task.dueDate) : null,
      assigneeId: task.assigneeId || undefined,
    });
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Giới hạn ngày cho DatePicker dựa trên thời gian dự án
   * DatePicker date limits based on project timeline
   *
   * Giống CreateTaskModal: dueDate phải nằm trong [start_date, end_date]
   * Same as CreateTaskModal: dueDate must be within [start_date, end_date]
   */
  const disabledDate = useMemo(() => {
    return (current) => {
      if (!current) return false;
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
   * Xử lý submit form cập nhật task
   * Handle form submission for task update
   *
   * API: PUT /api/v1/projects/tasks/{taskId}
   * Body: ProjectTaskUpdateRequest
   * {
   *   "title": "...",
   *   "description": "...",
   *   "dueDate": "2025-06-20T23:59:59",
   *   "assigneeId": 5
   * }
   *
   * Lưu ý: Backend KHÔNG xử lý status trong API này
   * Note: Backend does NOT process status in this API
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      setLoading(true);

      // Chuẩn bị payload mapping chính xác với ProjectTaskUpdateRequest
      // Prepare payload matching ProjectTaskUpdateRequest exactly
      const payload = {
        title: values.title.trim(),
        description: values.description?.trim() || null,
        dueDate: values.dueDate
          ? values.dueDate.format(DATE_FORMAT.API)
          : null,
        assigneeId: values.assigneeId || null,
      };

      await projectTaskApi.updateTaskDetails(task.id, payload);
      message.success('Đã cập nhật công việc thành công!');
      onSuccess?.();
    } catch (error) {
      if (error.errorFields) {
        // Form validation error
        return;
      }
      console.error('Update task error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể cập nhật công việc.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset form
   * Handle modal close - Reset form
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
          <EditOutlined />
          <span>Cập nhật công việc</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Cập nhật"
      cancelText="Hủy"
      width={620}
      destroyOnClose
      maskClosable={false}
    >
      {/* Thông tin task hiện tại (readonly) - Current task info (readonly) */}
      {task && (
        <Descriptions
          bordered
          column={2}
          size="small"
          style={{ marginBottom: 16 }}
        >
          <Descriptions.Item label="ID Task">{task.id}</Descriptions.Item>
          <Descriptions.Item label="Trạng thái hiện tại">
            <Tag color={TASK_STATUS_COLOR[task.statusCode] || 'default'}>
              {TASK_STATUS_LABEL[task.statusCode] || task.status || 'N/A'}
            </Tag>
            <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
              (Đổi trạng thái ở cột "Trạng thái" trong bảng)
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="Người tạo" span={2}>
            {task.createdBy || 'N/A'}
          </Descriptions.Item>
        </Descriptions>
      )}

      <Spin spinning={loadingMembers}>
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
        >
          {/* Tiêu đề task - Task title */}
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

          {/* Mô tả task - Task description */}
          <Form.Item
            name="description"
            label="Mô tả / Description"
            rules={[
              { max: 2000, message: 'Mô tả không được vượt quá 2000 ký tự!' },
            ]}
          >
            <TextArea
              placeholder="Mô tả chi tiết công việc..."
              rows={4}
              maxLength={2000}
              showCount
            />
          </Form.Item>

          {/* Hạn hoàn thành - Due date */}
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

          {/* Người thực hiện - Assignee */}
          <Form.Item
            name="assigneeId"
            label="Người thực hiện / Assignee"
          >
            <Select
              placeholder="Chọn người thực hiện..."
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
                      ({member.user_email}) – {member.project_role_name}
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

export default UpdateTaskModal;