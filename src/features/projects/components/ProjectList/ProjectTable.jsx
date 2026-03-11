import React from 'react';
import { Table, Tag, Space, Button, Tooltip, Popconfirm } from 'antd';
import {
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  UserOutlined,
  CalendarOutlined,
  FileOutlined,
  UndoOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  PROJECT_STATUS,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_COLOR,
  DATE_FORMAT,
} from '../../constants';

/**
 * ProjectTable Component - Bảng hiển thị danh sách dự án (CẬP NHẬT)
 * Table component for displaying projects list (UPDATED)
 *
 * FEATURES:
 * - Hiển thị danh sách dự án với phân trang, sắp xếp
 * - Nút Xem chi tiết: Luôn hiển thị cho tất cả dự án
 * - Nút Sửa/Xóa: Chỉ hiển thị cho dự án ACTIVE
 * - Nút Khôi phục (Restore): Cho dự án DELETED
 * - Nút Tái kích hoạt (Reactivate): Cho dự án COMPLETED/EXPIRED
 * - Style khác biệt cho dự án không ACTIVE
 *
 * PHÂN BIỆT RESTORE vs REACTIVATE:
 * - Restore: DELETED → ACTIVE (soft-delete recovery)
 * - Reactivate: COMPLETED/EXPIRED → ACTIVE (business reopening)
 * 
 * IMPORTANT - Phân quyền:
 * - Hiển thị tất cả actions (xem, sửa, xóa) cho dự án ACTIVE
 * - Backend sẽ check quyền khi user thực sự gọi API
 * - Nếu backend trả 403 → interceptor tự hiển thị lỗi
 * - Ẩn nút sửa/xóa cho dự án COMPLETED/EXPIRED/DELETED (vì BE chắc chắn từ chối)
 *
 * @param {Object} props
 * @param {Array} props.data - Mảng dữ liệu dự án (ProjectResponse[])
 * @param {boolean} props.loading - Trạng thái đang load
 * @param {Object} props.pagination - Pagination config
 * @param {Function} props.onPageChange - Callback khi đổi trang/size
 * @param {Function} props.onView - Callback khi click Xem chi tiết
 * @param {Function} props.onEdit - Callback khi click Sửa
 * @param {Function} props.onDelete - Callback khi xác nhận Xóa
 * @param {Function} props.onRestore - Callback khi khôi phục dự án DELETED
 * @param {Function} props.onReactivate - Callback khi tái kích hoạt dự án COMPLETED/EXPIRED
 * @param {boolean} props.showDeleted - Đang ở chế độ hiển thị dự án đã xóa
 * @param {boolean} props.isOrgManager - User hiện tại có phải Org Manager không
 */
const ProjectTable = ({
  data = [],
  loading = false,
  pagination = { current: 1, pageSize: 10, total: 0 },
  onPageChange,
  onView,
  onEdit,
  onDelete,
  onRestore,
  onReactivate,
  isOrgManager = false,
}) => {
  // ============================================================
  // HELPER FUNCTIONS - Các hàm kiểm tra trạng thái
  // ============================================================

  /**
   * Kiểm tra xem dự án có đang ở trạng thái cho phép chỉnh sửa không
   * Check if project is in an editable state
   *
   * Lưu ý: Đây KHÔNG phải check quyền (backend lo),
   * chỉ là check trạng thái nghiệp vụ (COMPLETED/EXPIRED/DELETED thì không sửa được)
   * Note: This is NOT permission check (backend handles that),
   * just business state check (non-active projects can't be edited)
   */
  const isEditable = (status) => status === PROJECT_STATUS.ACTIVE;

  /**
   * Kiểm tra xem dự án đã bị xóa (DELETED) chưa
   * Check if project is DELETED
   */
  const isDeleted = (status) => status === PROJECT_STATUS.DELETED;

  /**
   * Kiểm tra xem dự án có thể tái kích hoạt không (COMPLETED hoặc EXPIRED)
   * Check if project can be reactivated (COMPLETED or EXPIRED)
   */
  const canReactivate = (status) =>
    status === PROJECT_STATUS.COMPLETED || status === PROJECT_STATUS.EXPIRED;

  /**
   * Kiểm tra xem dự án có ở trạng thái EXPIRED không
   * Check if project is EXPIRED
   */
  const isExpired = (status) => status === PROJECT_STATUS.EXPIRED;

  /**
   * Định nghĩa các cột của bảng
   * Define table columns
   */
  const columns = [
    {
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'center',
      fixed: 'left',
      render: (_, __, index) =>
        (pagination.current - 1) * pagination.pageSize + index + 1,
    },
    {
      title: 'Tên dự án',
      dataIndex: 'name',
      key: 'name',
      width: 250,
      fixed: 'left',
      ellipsis: { showTitle: false },
      render: (name, record) => (
        <Tooltip title={name}>
          <a
            onClick={() => onView(record.id)}
            style={{ 
              fontWeight: 500, 
              color: !isEditable(record.status) ? '#999' : '#1890ff',
              textDecoration: isDeleted(record.status) ? 'line-through' : 'none',
            }}
          >
            {name}
          </a>
        </Tooltip>
      ),
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      width: 300,
      ellipsis: { showTitle: false },
      render: (description, record) => (
        <Tooltip title={description || 'Không có mô tả'}>
          <span
            style={{
              color: description
                ? !isEditable(record.status)
                  ? '#bbb'
                  : '#333'
                : '#999',
              textDecoration: isDeleted(record.status) ? 'line-through' : 'none',
            }}
          >
            {description || 'Không có mô tả'}
          </span>
        </Tooltip>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      align: 'center',
      render: (status) => (
        <Tag color={PROJECT_STATUS_COLOR[status]}>
          {PROJECT_STATUS_LABEL[status]}
        </Tag>
      ),
    },
    {
      title: 'Thời gian',
      key: 'timeRange',
      width: 220,
      render: (_, record) => (
        <div style={{ opacity: isDeleted(record.status) ? 0.6 : 1 }}>
          <div>
            <CalendarOutlined style={{ marginRight: 5, color: '#52c41a' }} />
            <span style={{ fontSize: 12 }}>
              Từ: {dayjs(record.start_date).format(DATE_FORMAT.DISPLAY)}
            </span>
          </div>
          <div>
            <CalendarOutlined style={{ marginRight: 5, color: '#ff4d4f' }} />
            <span style={{ fontSize: 12 }}>
              Đến: {dayjs(record.end_date).format(DATE_FORMAT.DISPLAY)}
            </span>
          </div>
        </div>
      ),
    },
    {
      title: 'Thành viên',
      dataIndex: 'member_count',
      key: 'memberCount',
      width: 110,
      align: 'center',
      sorter: true,
      render: (count, record) => (
        <Tag
          icon={<UserOutlined />}
          color={!isEditable(record.status) ? 'default' : 'blue'}
        >
          {count || 0} người
        </Tag>
      ),
    },
    {
      title: 'Tài liệu',
      dataIndex: 'document_count',
      key: 'documentCount',
      width: 110,
      align: 'center',
      sorter: true,
      render: (count, record) => (
        <Tag
          icon={<FileOutlined />}
          color={!isEditable(record.status) ? 'default' : 'green'}
        >
          {count || 0} file
        </Tag>
      ),
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'created_at',
      key: 'createdAt',
      width: 150,
      sorter: true,
      render: (createdAt) =>
        createdAt ? dayjs(createdAt).format(DATE_FORMAT.DISPLAY_DATETIME) : '-',
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 200,
      align: 'center',
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          {/* Xem chi tiết - View Details (luôn hiển thị) */}
          <Tooltip title="Xem chi tiết">
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => onView(record.id)}
            />
          </Tooltip>

          {/*
            Sửa/Xóa chỉ hiển thị khi dự án ACTIVE
            Đây là check TRẠNG THÁI nghiệp vụ, không phải check quyền
            Backend chắc chắn reject nếu COMPLETED/EXPIRED/DELETED
          */}
          {isEditable(record.status) && (
            <>
              <Tooltip title="Chỉnh sửa">
                <Button
                  type="link"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => onEdit(record)}
                />
              </Tooltip>

              <Popconfirm
                title="Xác nhận xóa dự án?"
                description={
                  <>
                    Bạn có chắc muốn xóa dự án "<strong>{record.name}</strong>"?
                    <br />
                    Dự án sẽ được đánh dấu đã xóa và có thể khôi phục sau.
                  </>
                }
                onConfirm={() => onDelete(record.id)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Tooltip title="Xóa dự án">
                  <Button
                    type="link"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                  />
                </Tooltip>
              </Popconfirm>
            </>
          )}

          {/* KHÔI PHỤC - RESTORE (cho dự án DELETED, chỉ Org Manager)    */}
          {/* Maps to: PATCH /api/v1/projects/{projectId}/restore          */}
          {isDeleted(record.status) && isOrgManager && onRestore && (
            <Popconfirm
              title="Khôi phục dự án?"
              description={
                <>
                  Bạn có chắc muốn khôi phục dự án "<strong>{record.name}</strong>"?
                  <br />
                  Dự án sẽ được chuyển về trạng thái <Tag color="green">Đang hoạt động</Tag>
                </>
              }
              onConfirm={() => onRestore(record.id)}
              okText="Khôi phục"
              cancelText="Hủy"
            >
              <Tooltip title="Khôi phục dự án đã xóa">
                <Button
                  type="link"
                  size="small"
                  style={{ color: '#52c41a' }}
                  icon={<UndoOutlined />}
                />
              </Tooltip>
            </Popconfirm>
          )}

          {/* TÁI KÍCH HOẠT - REACTIVATE (cho COMPLETED/EXPIRED, Org Manager) */}
          {/* Maps to: PATCH /api/v1/projects/{projectId}/reactivate       */}
          {canReactivate(record.status) && isOrgManager && onReactivate && (
            <Tooltip
              title={
                isExpired(record.status)
                  ? 'Tái kích hoạt dự án hết hạn (cần gia hạn ngày kết thúc)'
                  : 'Tái kích hoạt dự án đã hoàn thành'
              }
            >
              <Button
                type="link"
                size="small"
                style={{ color: '#1890ff' }}
                icon={<PlayCircleOutlined />}
                onClick={() => onReactivate(record)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý thay đổi bảng (pagination, filters, sorter)
   * Handle table change events
   */
  const handleTableChange = (newPagination, _filters, sorter) => {
    let sortParam = undefined;
    if (sorter.field && sorter.order) {
      const direction = sorter.order === 'ascend' ? 'asc' : 'desc';
      sortParam = `${sorter.field},${direction}`;
    }

    onPageChange({
      page: newPagination.current - 1,
      size: newPagination.pageSize,
      sort: sortParam,
    });
  };

  /**
   * Custom row className cho dự án không ACTIVE
   * Custom row className for non-ACTIVE projects
   */
  const getRowClassName = (record) => {
    if (isDeleted(record.status)) {
      return 'deleted-project-row';
    }
    if (canReactivate(record.status)) {
      return 'inactive-project-row';
    }
    return '';
  };

  return (
    <>
      {/* CSS cho row dự án đã xóa */}
      <style>
        {`
          /* Row cho dự án đã xóa (DELETED) - màu đỏ nhạt */
          .deleted-project-row {
            background-color: #fff2f0 !important;
          }
          .deleted-project-row:hover > td {
            background-color: #ffebe8 !important;
          }
          
          /* Row cho dự án không active (COMPLETED/EXPIRED) - màu xám nhạt */
          .inactive-project-row {
            background-color: #fafafa !important;
          }
          .inactive-project-row:hover > td {
            background-color: #f5f5f5 !important;
          }
        `}
      </style>
      <Table
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showQuickJumper: true,
          pageSizeOptions: ['10', '20', '50', '100'],
          showTotal: (total) => `Tổng ${total} dự án`,
        }}
        onChange={handleTableChange}
        scroll={{ x: 1500 }}
        size="middle"
        bordered
        rowClassName={getRowClassName}
      />
    </>
  );
};

export default ProjectTable;