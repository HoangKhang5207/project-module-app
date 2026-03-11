import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, DatePicker, message, Switch, Space, Typography } from 'antd';
import dayjs from 'dayjs';
import { projectApi } from '../../api';
import { DATE_FORMAT } from '../../constants';

const { TextArea } = Input;
const { RangePicker } = DatePicker;
const { Text } = Typography;


/**
 * UpdateProjectModal Component - Modal cập nhật thông tin dự án
 * Modal for updating project information
 *
 * Maps to: PUT /api/v1/projects/{projectId} → ProjectService.updateProject()
 *
 * Business Rules (từ Backend):
 * - Chỉ Leader hoặc role có quyền projects:update mới được gọi API
 *   (Backend check qua @PreAuthorize + CustomPermissionEvaluator)
 * - Không sửa được nếu COMPLETED/EXPIRED/DELETED
 *   (Backend check qua ABAC trong hasProjectPermission)
 * - Cho phép chuyển ACTIVE → COMPLETED qua field status
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {Object} props.project - Dữ liệu dự án hiện tại (ProjectResponse)
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi cập nhật thành công
 */
const UpdateProjectModal = ({ visible, project, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [markAsCompleted, setMarkAsCompleted] = useState(false);

  /**
   * Populate form khi mở modal hoặc project data thay đổi
   * Auto-fill form with current project data
   */
  useEffect(() => {
    if (visible && project) {
      form.setFieldsValue({
        name: project.name,
        description: project.description || '',
        dateRange: [
          project.start_date ? dayjs(project.start_date) : null,
          project.end_date ? dayjs(project.end_date) : null,
        ],
      });
      // Reset trạng thái hoàn thành khi mở modal
      setMarkAsCompleted(false);
    }
  }, [visible, project, form]);

  /**
   * Xử lý submit form cập nhật
   * Handle form submission for updating project
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      // Chuẩn hóa dữ liệu theo ProjectUpdateRequest DTO
      // Normalize data according to ProjectUpdateRequest DTO
      // Status: 1 = ACTIVE, 2 = COMPLETED
      const payload = {
        name: values.name.trim(),
        description: values.description?.trim() || null,
        start_date: values.dateRange[0].startOf('day').format(DATE_FORMAT.API),
        end_date: values.dateRange[1].endOf('day').format(DATE_FORMAT.API),
        status: markAsCompleted ? 2 : project.status,
      };

      const response = await projectApi.updateProject(project.id, payload);

      message.success(
        markAsCompleted 
          ? 'Dự án đã được đánh dấu hoàn thành!' 
          : 'Cập nhật dự án thành công!'
      );
      onSuccess(response.data);
    } catch (error) {
      if (error.errorFields) return; // AntD validation error

      const apiError = error.response?.data;
      if (apiError?.message && error.response?.status !== 403) {
        message.error(apiError.message);
      }
      console.error('Update project error:', error);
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

  /**
   * Custom validator cho date range
   * Custom date range validator
   */
  const validateDateRange = (_, value) => {
    if (!value || value.length !== 2) {
      return Promise.reject(new Error('Vui lòng chọn khoảng thời gian'));
    }

    const [start, end] = value;

    if (!end.isAfter(start)) {
      return Promise.reject(new Error('Ngày kết thúc phải sau ngày bắt đầu'));
    }

    return Promise.resolve();
  };

  /**
   * Kiểm tra xem có thể chuyển sang hoàn thành không
   * Chỉ cho phép khi status hiện tại là ACTIVE (1)
   */
  const canMarkAsCompleted = project?.status === 1;

  return (
    <Modal
      title="Cập nhật thông tin dự án"
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Cập nhật"
      cancelText="Hủy"
      width={600}
      maskClosable={false}
    >
      <Form form={form} layout="vertical" requiredMark="optional">
        {/* Tên dự án - Project Name */}
        <Form.Item
          label="Tên dự án"
          name="name"
          rules={[
            { required: true, message: 'Vui lòng nhập tên dự án' },
            { max: 255, message: 'Tên dự án tối đa 255 ký tự' },
          ]}
        >
          <Input
            placeholder="Ví dụ: Dự án triển khai hệ thống ABC"
            maxLength={255}
            showCount
          />
        </Form.Item>

        {/* Mô tả - Description */}
        <Form.Item
          label="Mô tả"
          name="description"
          rules={[{ max: 1000, message: 'Mô tả tối đa 1000 ký tự' }]}
        >
          <TextArea
            placeholder="Mô tả về dự án..."
            rows={4}
            maxLength={1000}
            showCount
          />
        </Form.Item>

        {/* Khoảng thời gian - Date Range */}
        <Form.Item
          label="Thời gian thực hiện"
          name="dateRange"
          rules={[
            { required: true, message: 'Vui lòng chọn thời gian' },
            { validator: validateDateRange },
          ]}
          tooltip="Lưu ý: Dự án sẽ tự động chuyển sang 'Hết hạn' khi qua ngày kết thúc"
        >
          <RangePicker
            style={{ width: '100%' }}
            format="DD/MM/YYYY"
            placeholder={['Ngày bắt đầu', 'Ngày kết thúc']}
          />
        </Form.Item>

        {/* Chuyển trạng thái sang Hoàn thành - Mark as Completed */}
        {canMarkAsCompleted && (
          <Form.Item
            label="Trạng thái dự án"
            tooltip="Khi đánh dấu hoàn thành, dự án sẽ không thể chỉnh sửa nữa"
          >
            <Space>
              <Switch
                checked={markAsCompleted}
                onChange={setMarkAsCompleted}
                checkedChildren="Hoàn thành"
                unCheckedChildren="Đang thực hiện"
              />
              {markAsCompleted && (
                <Text type="warning">
                  ⚠️ Dự án sẽ được đánh dấu là hoàn thành
                </Text>
              )}
            </Space>
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default UpdateProjectModal;