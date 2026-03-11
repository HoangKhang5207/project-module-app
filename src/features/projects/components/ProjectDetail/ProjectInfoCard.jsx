import React from 'react';
import {
  Card,
  Descriptions,
  Tag,
  Space,
  Button,
  Typography,
  Tooltip,
  Progress,
  Row,
  Col,
  Statistic,
  Divider,
  Alert,
} from 'antd';
import {
  EditOutlined,
  SwapOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  UserOutlined,
  FileOutlined,
  CalendarOutlined,
  ExclamationCircleOutlined,
  PlayCircleOutlined,
  StopOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  PROJECT_STATUS,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_COLOR,
  DATE_FORMAT,
} from '../../constants';

const { Title, Text, Paragraph } = Typography;

/**
 * ProjectInfoCard Component - Card hiển thị thông tin tổng quan dự án
 * Overview information card for project detail page
 *
 * Hiển thị:
 * - Thông tin cơ bản: tên, mô tả, trạng thái, thời gian
 * - Trưởng dự án
 * - Thống kê: số thành viên, số tài liệu
 * - Thanh tiến độ thời gian (tính % thời gian đã trôi qua)
 * - Actions: Sửa thông tin, Đổi trạng thái, Tái kích hoạt
 *
 * ==========================================================================
 * BUSINESS RULES (Quy tắc nghiệp vụ):
 * ==========================================================================
 *
 * Trạng thái ACTIVE:
 * - Hiển thị nút "Sửa" và "Đổi trạng thái"
 * - Tất cả thao tác được phép
 *
 * Trạng thái COMPLETED:
 * - Hiển thị Alert thông báo dự án đã hoàn thành
 * - Hiển thị nút "Tái kích hoạt" (gọi onStatusChange để mở StatusUpdateModal)
 * - Không hiển thị nút "Sửa" (backend reject)
 *
 * Trạng thái EXPIRED:
 * - Hiển thị Alert cảnh báo dự án hết hạn
 * - Hiển thị nút "Tái kích hoạt" (gọi onStatusChange)
 * - Không hiển thị nút "Sửa" (backend reject)
 *
 * Trạng thái DELETED:
 * - Hiển thị Alert đỏ thông báo dự án đã xóa
 * - Không hiển thị action nào (dùng Restore ở ProjectListPage)
 *
 * ==========================================================================
 *
 * @param {Object} props
 * @param {Object} props.project - ProjectResponse data từ API
 * @param {Function} props.onEdit - Callback mở modal sửa thông tin
 * @param {Function} props.onStatusChange - Callback mở modal đổi trạng thái
 */
const ProjectInfoCard = ({ project, onEdit, onStatusChange }) => {
  if (!project) return null;

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Tính toán phần trăm thời gian đã trôi qua (time progress)
   * Calculate time elapsed percentage
   */
  const calculateTimeProgress = () => {
    if (!project.start_date || !project.end_date) return 0;

    const start = dayjs(project.start_date);
    const end = dayjs(project.end_date);
    const now = dayjs();

    // Nếu chưa bắt đầu → 0%
    if (now.isBefore(start)) return 0;
    // Nếu đã kết thúc → 100%
    if (now.isAfter(end)) return 100;

    const totalDuration = end.diff(start, 'day');
    const elapsed = now.diff(start, 'day');

    if (totalDuration <= 0) return 100;
    return Math.round((elapsed / totalDuration) * 100);
  };

  /**
   * Tính số ngày còn lại
   * Calculate remaining days
   */
  const calculateRemainingDays = () => {
    if (!project.end_date) return null;
    const end = dayjs(project.end_date);
    const now = dayjs();
    const diff = end.diff(now, 'day');
    return diff;
  };

  const timeProgress = calculateTimeProgress();
  const remainingDays = calculateRemainingDays();
  
  /**
   * Kiểm tra các trạng thái dự án
   * Check project status states
   */
  const isActive = project.status === PROJECT_STATUS.ACTIVE;
  const isCompleted = project.status === PROJECT_STATUS.COMPLETED;
  const isExpired = project.status === PROJECT_STATUS.EXPIRED;
  const isDeleted = project.status === PROJECT_STATUS.DELETED;

  /**
   * Kiểm tra xem dự án có thể tái kích hoạt không
   * Check if project can be reactivated
   * - COMPLETED hoặc EXPIRED → có thể tái kích hoạt
   * - COMPLETED or EXPIRED → can be reactivated
   */
  const canReactivate = isCompleted || isExpired;

  /**
   * Lấy trạng thái thanh tiến độ thời gian
   * Get progress bar status based on remaining time
   */
  const getProgressStatus = () => {
    if (isCompleted) return 'success';
    if (isExpired || isDeleted) return 'exception';
    if (remainingDays !== null && remainingDays <= 7) return 'exception'; // Sắp hết hạn
    if (timeProgress > 80) return 'active'; // Gần hết
    return 'active';
  };

  /**
   * Tìm leader từ danh sách members
   * Find leader from members list
   */
  const leader = project.members?.find(
    (m) => m.project_role_name === 'Trưởng dự án'
  );

  // ============================================================
  // RENDER HELPERS
  // ============================================================

  /**
   * Render Alert banner dựa trên trạng thái dự án
   * Render status-based Alert banner
   *
   * - ACTIVE: Không hiển thị alert (hoạt động bình thường)
   * - COMPLETED: Alert info với icon CheckCircle
   * - EXPIRED: Alert warning với icon Stop
   * - DELETED: Alert error với icon Delete
   */
  const renderStatusAlert = () => {
    if (isActive) return null;

    if (isCompleted) {
      return (
        <Alert
          message="Dự án đã hoàn thành"
          description="Dự án này đã được đánh dấu hoàn thành. Hầu hết thao tác chỉnh sửa đã bị vô hiệu hóa. Bạn có thể tái kích hoạt nếu cần tiếp tục."
          type="info"
          showIcon
          icon={<CheckCircleOutlined />}
          style={{ marginBottom: 16 }}
          action={
            <Button
              size="small"
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={onStatusChange}
            >
              Tái kích hoạt
            </Button>
          }
        />
      );
    }

    if (isExpired) {
      return (
        <Alert
          message="Dự án đã hết hạn"
          description="Dự án này đã quá thời hạn kết thúc. Tất cả thao tác chỉnh sửa đã bị vô hiệu hóa. Để tiếp tục, hãy tái kích hoạt và gia hạn ngày kết thúc."
          type="warning"
          showIcon
          icon={<StopOutlined />}
          style={{ marginBottom: 16 }}
          action={
            <Button
              size="small"
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={onStatusChange}
            >
              Tái kích hoạt
            </Button>
          }
        />
      );
    }

    if (isDeleted) {
      return (
        <Alert
          message="Dự án đã bị xóa"
          description="Dự án này đã được đánh dấu xóa và bị ẩn khỏi danh sách mặc định. Để khôi phục, vui lòng sử dụng chức năng 'Khôi phục' từ trang danh sách dự án (bật chế độ hiển thị dự án đã xóa)."
          type="error"
          showIcon
          icon={<DeleteOutlined />}
          style={{ marginBottom: 16 }}
        />
      );
    }

    return null;
  };

  /**
   * Render action buttons dựa trên trạng thái
   * Render action buttons based on status
   *
   * - ACTIVE: "Sửa" + "Đổi trạng thái"
   * - COMPLETED/EXPIRED: "Tái kích hoạt"
   * - DELETED: Không có action
   */
  const renderActionButtons = () => {
    // Dự án đã xóa: Không hiển thị action ở đây
    // Deleted project: No actions here
    if (isDeleted) {
      return null;
    }

    // Dự án ACTIVE: Hiển thị đầy đủ "Sửa" + "Đổi trạng thái"
    // ACTIVE project: Show full "Edit" + "Change Status"
    if (isActive) {
      return (
        <Space>
          <Button
            type="primary"
            ghost
            icon={<EditOutlined />}
            onClick={onEdit}
          >
            Sửa
          </Button>
          <Button
            icon={<SwapOutlined />}
            onClick={onStatusChange}
          >
            Đổi trạng thái
          </Button>
        </Space>
      );
    }

    // Dự án COMPLETED/EXPIRED: Chỉ hiển thị "Đổi trạng thái" (sẽ mở modal tái kích hoạt)
    // COMPLETED/EXPIRED project: Only show "Change Status" (will open reactivate modal)
    // Lưu ý: Alert đã có nút "Tái kích hoạt", nhưng thêm ở đây để nhất quán UI
    // Note: Alert already has "Reactivate" button, but adding here for UI consistency
    if (canReactivate) {
      return (
        <Space>
          <Tooltip title="Mở modal để tái kích hoạt dự án">
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={onStatusChange}
            >
              Tái kích hoạt
            </Button>
          </Tooltip>
        </Space>
      );
    }

    return null;
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Card
      title={
        <Space>
          <CalendarOutlined />
          <span>Thông tin dự án</span>
        </Space>
      }
      extra={renderActionButtons()}
    >
      {/* ============================================================ */}
      {/* STATUS ALERT BANNER                                          */}
      {/* Hiển thị cảnh báo khi dự án không ở trạng thái ACTIVE        */}
      {/* ============================================================ */}
      {renderStatusAlert()}

      {/* ============================================================ */}
      {/* THÔNG TIN CHI TIẾT - DETAILED INFORMATION                    */}
      {/* ============================================================ */}
      <Descriptions
        bordered
        column={{ xxl: 3, xl: 3, lg: 2, md: 2, sm: 1, xs: 1 }}
        size="middle"
      >
        {/* Tên dự án - Project Name */}
        <Descriptions.Item label="Tên dự án" span={2}>
          <Title level={5} style={{ margin: 0 }}>
            {project.name}
          </Title>
        </Descriptions.Item>

        {/* Trạng thái - Status */}
        <Descriptions.Item label="Trạng thái">
          <Tag
            color={PROJECT_STATUS_COLOR[project.status]}
            style={{ fontSize: 14 }}
          >
            {PROJECT_STATUS_LABEL[project.status]}
          </Tag>
        </Descriptions.Item>

        {/* Mô tả - Description */}
        <Descriptions.Item label="Mô tả" span={3}>
          <Paragraph
            ellipsis={{ rows: 3, expandable: true, symbol: 'Xem thêm' }}
            style={{ margin: 0 }}
          >
            {project.description || 'Không có mô tả'}
          </Paragraph>
        </Descriptions.Item>

        {/* Trưởng dự án - Project Leader */}
        <Descriptions.Item label="Trưởng dự án">
          <Space>
            <UserOutlined style={{ color: '#1890ff' }} />
            <Text strong>{leader?.user_full_name || 'Chưa có'}</Text>
          </Space>
          {leader?.user_email && (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {leader.user_email}
              </Text>
            </div>
          )}
        </Descriptions.Item>

        {/* Ngày bắt đầu - Start Date */}
        <Descriptions.Item label="Ngày bắt đầu">
          <Space>
            <CalendarOutlined style={{ color: '#52c41a' }} />
            <span>
              {project.start_date
                ? dayjs(project.start_date).format(DATE_FORMAT.DISPLAY)
                : 'Chưa xác định'}
            </span>
          </Space>
        </Descriptions.Item>

        {/* Ngày kết thúc - End Date */}
        <Descriptions.Item label="Ngày kết thúc">
          <Space>
            <CalendarOutlined style={{ color: '#ff4d4f' }} />
            <span>
              {project.end_date
                ? dayjs(project.end_date).format(DATE_FORMAT.DISPLAY)
                : 'Chưa xác định'}
            </span>
            {/* Cảnh báo sắp hết hạn - Expiry warning */}
            {/* Chỉ hiển thị khi ACTIVE và còn <= 7 ngày */}
            {/* Only show when ACTIVE and <= 7 days remaining */}
            {isActive &&
              remainingDays !== null &&
              remainingDays >= 0 &&
              remainingDays <= 7 && (
                <Tooltip title={`Còn ${remainingDays} ngày nữa là hết hạn`}>
                  <ExclamationCircleOutlined style={{ color: '#faad14' }} />
                </Tooltip>
              )}
            {/* Icon hết hạn cho EXPIRED */}
            {/* Expired icon for EXPIRED status */}
            {isExpired && (
              <Tooltip title="Dự án đã quá thời hạn kết thúc">
                <StopOutlined style={{ color: '#ff4d4f' }} />
              </Tooltip>
            )}
          </Space>
        </Descriptions.Item>

        {/* Ngày tạo - Created At */}
        <Descriptions.Item label="Ngày tạo">
          {project.created_at
            ? dayjs(project.created_at).format(DATE_FORMAT.DISPLAY_DATETIME)
            : '-'}
        </Descriptions.Item>

        {/* Ngày cập nhật - Updated At */}
        <Descriptions.Item label="Cập nhật lần cuối">
          {project.updated_at
            ? dayjs(project.updated_at).format(DATE_FORMAT.DISPLAY_DATETIME)
            : '-'}
        </Descriptions.Item>
      </Descriptions>

      <Divider />

      {/* ============================================================ */}
      {/* STATISTICS ROW + TIME PROGRESS                               */}
      {/* Thống kê + Thanh tiến độ thời gian                           */}
      {/* ============================================================ */}
      <Row gutter={24}>
        <Col xs={24} sm={8}>
          <Statistic
            title="Thành viên"
            value={project.member_count || project.members?.length || 0}
            prefix={<UserOutlined />}
            suffix="người"
          />
        </Col>
        <Col xs={24} sm={8}>
          <Statistic
            title="Tài liệu"
            value={project.document_count || 0}
            prefix={<FileOutlined />}
            suffix="file"
          />
        </Col>
        <Col xs={24} sm={8}>
          <div>
            <Text type="secondary">Tiến độ thời gian</Text>
            <Progress
              percent={timeProgress}
              status={getProgressStatus()}
              format={(percent) => {
                // Trạng thái đặc biệt
                // Special status
                if (isCompleted) return 'Hoàn thành';
                if (isDeleted) return 'Đã xóa';

                // Hiển thị số ngày còn lại
                // Show remaining days
                if (remainingDays !== null) {
                  if (remainingDays < 0) return 'Đã hết hạn';
                  if (remainingDays === 0) return 'Hôm nay hết hạn';
                  return `Còn ${remainingDays} ngày`;
                }
                return `${percent}%`;
              }}
            />
          </div>
        </Col>
      </Row>
    </Card>
  );
};

export default ProjectInfoCard;