import React, { useMemo } from 'react';
import { Form, Input, Select, DatePicker, Button, Row, Col, Space, Switch, Tooltip } from 'antd';
import { SearchOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons';
import {
  PROJECT_STATUS,
  PROJECT_STATUS_LABEL,
  FILTERABLE_STATUS_DEFAULT,
  FILTERABLE_STATUS_ADMIN,
} from '../../constants';

const { RangePicker } = DatePicker;
const { Option } = Select;

/**
 * ProjectSearchBar Component - Thanh tìm kiếm và lọc dự án
 * Search and filter bar for projects list
 *
 * Features:
 * - Tìm kiếm theo tên (ILIKE)
 * - Lọc theo trạng thái (dropdown)
 * - Lọc theo khoảng thời gian (RangePicker)
 * - [ORG MANAGER] Toggle hiển thị dự án đã xóa
 * - Reset tất cả filters
 *
 * @param {Object} props
 * @param {Function} props.onSearch - Callback khi submit search (nhận params object)
 * @param {Function} props.onReset - Callback khi reset filters
 * @param {boolean} props.loading - Trạng thái đang tìm kiếm
 * @param {boolean} props.isOrgManager - Có phải Organization Manager không
 * @param {boolean} props.showDeleted - Đang hiển thị dự án đã xóa không
 * @param {Function} props.onShowDeletedChange - Callback khi toggle hiển thị dự án đã xóa
 */
const ProjectSearchBar = ({ onSearch, onReset, loading = false, isOrgManager = false, showDeleted = false, onShowDeletedChange }) => {
  const [form] = Form.useForm();

  /**
   * Danh sách status có thể lọc dựa trên quyền và trạng thái showDeleted
   * Available status options based on permissions and showDeleted state
   */
  const availableStatuses = useMemo(() => {
    if (isOrgManager && showDeleted) {
      return FILTERABLE_STATUS_ADMIN;
    }
    return FILTERABLE_STATUS_DEFAULT;
  }, [isOrgManager, showDeleted]);

  /**
   * Xử lý submit form tìm kiếm
   * Handle search form submission
   */
  const handleSearch = (values) => {
    // Chuẩn hóa dữ liệu trước khi gửi lên API
    // Normalize data before sending to API
    const params = {
      name: values.name?.trim() || undefined, // Loại bỏ khoảng trắng thừa
      status: values.status !== undefined ? values.status : undefined,
      // Chuyển đổi date range thành fromDate/toDate (ISO 8601)
      // Convert date range to fromDate/toDate (ISO 8601)
      fromDate: values.dateRange?.[0]
        ? values.dateRange[0].startOf('day').toISOString()
        : undefined,
      toDate: values.dateRange?.[1]
        ? values.dateRange[1].endOf('day').toISOString()
        : undefined,
      // Thêm flag includeDeleted cho backend (nếu cần)
      // Add includeDeleted flag for backend (if needed)
      includeDeleted: isOrgManager && showDeleted ? true : undefined,
    };

    // Loại bỏ các field undefined để tránh gửi params rỗng
    // Remove undefined fields to avoid sending empty params
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined)
    );

    onSearch(cleanParams);
  };

  /**
   * Xử lý reset toàn bộ filters
   * Handle reset all filters
   */
  const handleReset = () => {
    form.resetFields();
    onReset();
  };

  /**
   * Xử lý khi toggle hiển thị dự án đã xóa
   * Handle toggle show deleted projects
   */
  const handleShowDeletedToggle = (checked) => {
    // Reset status filter khi toggle vì danh sách status thay đổi
    form.setFieldValue('status', undefined);
    onShowDeletedChange(checked);
  };

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSearch}
      initialValues={{
        name: '',
        status: undefined,
        dateRange: undefined,
      }}
    >
      <Row gutter={16}>
        {/* Tìm kiếm theo tên - Search by name */}
        <Col xs={24} sm={12} md={8} lg={6}>
          <Form.Item
            label="Tên dự án"
            name="name"
            tooltip="Tìm kiếm gần đúng, không phân biệt hoa thường"
          >
            <Input
              placeholder="Nhập tên dự án cần tìm..."
              allowClear
              prefix={<SearchOutlined />}
              onPressEnter={() => form.submit()}
            />
          </Form.Item>
        </Col>

        {/* Lọc theo trạng thái - Filter by status */}
        <Col xs={24} sm={12} md={8} lg={6}>
          <Form.Item
            label="Trạng thái"
            name="status"
            tooltip="Lọc dự án theo trạng thái hoạt động"
          >
             <Select
              placeholder="Chọn trạng thái"
              allowClear
            >
              {availableStatuses.map((statusValue) => (
                <Option key={statusValue} value={statusValue}>
                  {PROJECT_STATUS_LABEL[statusValue]}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>

        {/* Lọc theo khoảng thời gian - Filter by date range */}
        <Col xs={24} sm={24} md={8} lg={6}>
          <Form.Item
            label="Khoảng thời gian"
            name="dateRange"
            tooltip="Lọc dự án theo ngày bắt đầu hoặc ngày kết thúc"
          >
            <RangePicker
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
              placeholder={['Từ ngày', 'Đến ngày']}
              allowClear
            />
          </Form.Item>
        </Col>

        {/* Nút Tìm kiếm và Reset - Search and Reset buttons */}
        <Col xs={24} sm={24} md={24} lg={6}>
          <Form.Item label=" "> {/* Empty label để align với các field khác */}
            <Space wrap>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SearchOutlined />}
                loading={loading}
              >
                Tìm kiếm
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleReset}
                disabled={loading}
              >
                Làm mới
              </Button>
            </Space>
          </Form.Item>
        </Col>
      </Row>

      {/* Toggle hiển thị dự án đã xóa - Chỉ cho Org Manager */}
      {/* Toggle show deleted projects - Only for Org Manager */}
      {isOrgManager && (
        <Row style={{ marginTop: -8, marginBottom: 8 }}>
          <Col>
            <Space>
              <Tooltip title="Bật để xem và lọc các dự án đã xóa (soft delete)">
                <Switch
                  checked={showDeleted}
                  onChange={handleShowDeletedToggle}
                  checkedChildren={<DeleteOutlined />}
                  unCheckedChildren={<DeleteOutlined />}
                  size="small"
                />
              </Tooltip>
              <span style={{ fontSize: 13, color: showDeleted ? '#ff4d4f' : '#999' }}>
                {showDeleted ? 'Đang hiển thị dự án đã xóa' : 'Hiển thị dự án đã xóa'}
              </span>
            </Space>
          </Col>
        </Row>
      )}
    </Form>
  );
};

export default ProjectSearchBar;