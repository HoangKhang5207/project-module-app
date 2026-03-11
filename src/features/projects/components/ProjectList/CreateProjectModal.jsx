import React, { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  DatePicker,
  Select,
  message,
  Spin,
} from 'antd';
import { UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { projectApi } from '../../api';
import axiosInstance from '../../api/axiosInstance';
import { DATE_FORMAT } from '../../constants';

const { TextArea } = Input;
const { RangePicker } = DatePicker;
const { Option } = Select;

/**
 * CreateProjectModal Component - Modal tạo dự án mới
 * Modal for creating a new project/time-bound group
 *
 * Features:
 * - Form validation theo business rules
 * - Auto-load danh sách users trong organization để chọn Leader
 * - Validation: tên unique, end_date > start_date >= hiện tại
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi tạo thành công (nhận ProjectResponse)
 */
const CreateProjectModal = ({ visible, organizationId, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]); // Danh sách users để chọn Leader
  const [loadingUsers, setLoadingUsers] = useState(false);

  /**
   * Load danh sách users khi mở modal
   * Load users list when modal opens
   */
  useEffect(() => {
    if (visible && organizationId) {
      loadUsers();
    }
  }, [visible, organizationId]);

  /**
   * Lấy danh sách users trong organization
   * Fetch users in current organization
   *
   * API: GET /api/v1/users (hoặc organization-specific endpoint)
   * Lọc chỉ những user active trong org hiện tại
   */
  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      // Gọi API lấy danh sách users
      // Call API to get users list
      const response = await axiosInstance.get(`/api/v1/users/${organizationId}`);

      setUsers(response.data || []);
    } catch (error) {
      message.error('Không thể tải danh sách người dùng.');
      console.error('Load users error:', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  /**
   * Xử lý submit form tạo dự án
   * Handle form submission
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      setLoading(true);

      // Chuẩn hóa dữ liệu theo ProjectCreateRequest DTO
      // Normalize data according to ProjectCreateRequest DTO
      const payload = {
        name: values.name.trim(),
        description: values.description?.trim() || null,
        start_date: values.dateRange[0].startOf('day').format(DATE_FORMAT.API),
        end_date: values.dateRange[1].endOf('day').format(DATE_FORMAT.API),
        leader_id: values.leader_id,
      };

      // Gọi API tạo dự án
      // Call create project API
      const response = await projectApi.createProject(payload);

      message.success(`Tạo dự án "${values.name}" thành công!`);
      form.resetFields();
      onSuccess(response.data); // Trả về ProjectResponse cho parent
    } catch (error) {
      // Xử lý lỗi validate hoặc API error
      // Handle validation or API errors
      if (error.errorFields) {
        // Validation error từ Ant Design
        return;
      }

      const apiError = error.response?.data;
      if (apiError?.message) {
        message.error(apiError.message);
      } else {
        message.error('Có lỗi xảy ra khi tạo dự án.');
      }
      console.error('Create project error:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý khi đóng modal
   * Handle modal close
   */
  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  /**
   * Validation: endDate phải sau startDate ít nhất 1 ngày
   * Custom validator: end date must be after start date by at least 1 day
   */
  const validateDateRange = (_, value) => {
    if (!value || value.length !== 2) {
      return Promise.reject(new Error('Vui lòng chọn khoảng thời gian'));
    }

    const [start, end] = value;
    const now = dayjs().startOf('day');

    // Kiểm tra start_date >= hiện tại
    // Check start_date >= current date
    if (start.isBefore(now)) {
      return Promise.reject(new Error('Ngày bắt đầu phải >= ngày hiện tại'));
    }

    // Kiểm tra end_date > start_date
    // Check end_date > start_date
    if (!end.isAfter(start)) {
      return Promise.reject(new Error('Ngày kết thúc phải sau ngày bắt đầu'));
    }

    return Promise.resolve();
  };

  return (
    <Modal
      title="Tạo dự án mới"
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Tạo dự án"
      cancelText="Hủy"
      width={600}
      maskClosable={false} // Không đóng khi click ngoài
    >
      <Spin spinning={loadingUsers} tip="Đang tải danh sách người dùng...">
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
        >
          {/* Tên dự án - Project Name */}
          <Form.Item
            label="Tên dự án"
            name="name"
            rules={[
              { required: true, message: 'Vui lòng nhập tên dự án' },
              { max: 255, message: 'Tên dự án tối đa 255 ký tự' },
              {
                pattern: /^(?!\s).*(?<!\s)$/,
                message: 'Tên không được bắt đầu/kết thúc bằng khoảng trắng',
              },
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
            rules={[
              { max: 1000, message: 'Mô tả tối đa 1000 ký tự' },
            ]}
          >
            <TextArea
              placeholder="Mô tả ngắn gọn về mục đích, phạm vi của dự án..."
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
            tooltip="Dự án sẽ tự động chuyển sang trạng thái 'Hết hạn' khi qua ngày kết thúc"
          >
            <RangePicker
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
              placeholder={['Ngày bắt đầu', 'Ngày kết thúc']}
              disabledDate={(current) =>
                current && current < dayjs().startOf('day')
              }
            />
          </Form.Item>

          {/* Trưởng dự án - Project Leader */}
          <Form.Item
            label="Trưởng dự án"
            name="leader_id"
            rules={[
              { required: true, message: 'Vui lòng chọn Trưởng dự án' },
            ]}
            tooltip="Trưởng dự án sẽ có toàn quyền quản lý dự án này"
          >
            <Select
              placeholder="Chọn người làm Trưởng dự án"
              showSearch
              optionFilterProp="label"
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              notFoundContent={
                loadingUsers ? <Spin size="small" /> : 'Không tìm thấy người dùng'
              }
              options={users.map((user) => ({
                value: user.id,
                label: `${user.firstName + ' ' + user.lastName || user.lastName + ' ' + user.firstName} (${user.email})`,
              }))}
              suffixIcon={<UserOutlined />}
            />
          </Form.Item>
        </Form>
      </Spin>
    </Modal>
  );
}; 

export default CreateProjectModal;