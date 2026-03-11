import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Button,
  Space,
  message,
  Breadcrumb,
  Row,
  Col,
  Statistic,
  Tag,
  Modal,
  DatePicker,
  Form,
  Typography,
  Alert,
} from 'antd';
import {
  PlusOutlined,
  ProjectOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

import { projectApi } from '../../api';
import ProjectSearchBar from './ProjectSearchBar';
import ProjectTable from './ProjectTable';
import CreateProjectModal from './CreateProjectModal';
import { PROJECT_STATUS, PROJECT_STATUS_LABEL, PAGINATION } from '../../constants';
import { useAuth } from '../../context/AuthContext';

const { Text } = Typography;

/**
 * ProjectListPage Component - Trang danh sách dự án (ĐÃ CẬP NHẬT PHẦN 2)
 * Main page for projects list/management (UPDATED PART 2)
 *
 * FEATURES MỚI (PHẦN 2):
 * - Org Manager có thể toggle xem dự án đã xóa
 * - Nút Khôi phục (Restore) cho dự án DELETED
 * - Nút Tái kích hoạt (Reactivate) cho dự án COMPLETED/EXPIRED
 * - Modal chọn ngày kết thúc mới khi reactivate dự án EXPIRED
 * - Thống kê bao gồm số dự án đã xóa (khi bật toggle)
 *
 * QUAN TRỌNG - Về phân quyền (RBAC):
 * - Backend đã check đầy đủ quyền qua CustomPermissionEvaluator + @PreAuthorize
 * - Frontend KHÔNG duplicate logic RBAC, chỉ hiển thị UI đầy đủ
 * - Khi user gọi API mà không có quyền → Backend trả 403 → Axios interceptor xử lý hiển thị lỗi
 * - FE dựa vào user.organizationManager để hiển thị/ẩn một số nút (UX improvement)
 *
 * QUY TẮC:
 * - Backend là "single source of truth" cho phân quyền
 * - Frontend chỉ là UX improvement, KHÔNG thay thế backend security
 */
const ProjectListPage = () => {
  const navigate = useNavigate();

  // Lấy thông tin user từ AuthContext để check role
  // Get user info from AuthContext to check role
  const { user } = useAuth();

  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  const [projects, setProjects] = useState([]); // Danh sách dự án
  const [loading, setLoading] = useState(false); // Trạng thái loading table
  const [searchParams, setSearchParams] = useState({}); // Params tìm kiếm hiện tại
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: PAGINATION.DEFAULT_SIZE,
    total: 0,
  });

  // Modal states
  const [createModalVisible, setCreateModalVisible] = useState(false);

  // Toggle hiển thị dự án đã xóa (chỉ Org Manager)
  // Toggle show deleted projects (Org Manager only)
  const [showDeleted, setShowDeleted] = useState(false);

  // Statistics - Thống kê nhanh
  const [statistics, setStatistics] = useState({
    total: 0,
    active: 0,
    completed: 0,
    deleted: 0,
  });

  /** State cho modal Reactivate - Reactivate modal state */
  const [reactivateModalVisible, setReactivateModalVisible] = useState(false);
  const [projectToReactivate, setProjectToReactivate] = useState(null);
  const [reactivateLoading, setReactivateLoading] = useState(false);
  const [reactivateForm] = Form.useForm();

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra user có phải Org Manager không
   * Check if current user is Organization Manager
   * Dựa trên user profile từ AuthContext (user.organizationManager)
   * Based on user profile from AuthContext (user.organizationManager)
   */
  const isOrgManager = useCallback(() => {
    if (!user) return false;
    
    return (user.organizationManager === true);
  }, [user]);

  // ============================================================
  // LOAD DATA
  // ============================================================

  /**
   * Load danh sách dự án từ API
   * Fetch projects list from API
   *
   * Phân quyền: Backend tự xử lý (ProjectService.getProjects):
   * - Org Manager → thấy tất cả dự án trong org
   * - User thường → chỉ thấy dự án mình tham gia
   */
  const loadProjects = useCallback(async (params = {}) => {
    setLoading(true);
    try {
      const response = await projectApi.getProjects({
        ...params,
        page: params.page !== undefined ? params.page : PAGINATION.DEFAULT_PAGE,
        size: params.size || PAGINATION.DEFAULT_SIZE,
        // Gửi includeDeleted=true để backend trả về cả dự án đã xóa
        includeDeleted: params.includeDeleted || undefined,
      });

      const { content, totalElements, number, size } = response.data;

      setProjects(content || []);
      setPagination({
        current: number + 1, // Convert Spring page (0-based) to Ant Design (1-based)
        pageSize: size,
        total: totalElements,
      });

      // Cập nhật thống kê nhanh từ toàn bộ page response
      // Update quick statistics from total page response
      const activeCount = (content || []).filter((p) => p.status === PROJECT_STATUS.ACTIVE).length;
      const completedCount = (content || []).filter((p) => p.status === PROJECT_STATUS.COMPLETED).length;
      const deletedCount = (content || []).filter((p) => p.status === PROJECT_STATUS.DELETED).length;

      setStatistics({
        total: totalElements,
        active: activeCount,
        completed: completedCount,
        deleted: deletedCount,
      });
    } catch (error) {
      message.error('Không thể tải danh sách dự án.');
      console.error('Load projects error:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Load data khi component mount hoặc showDeleted thay đổi
   * Load data on component mount or when showDeleted changes
   */
  useEffect(() => {
    const params = {
      ...searchParams,
      page: 0,
      includeDeleted: showDeleted || undefined,
    };
    loadProjects(params);
  }, [showDeleted]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Load data lần đầu khi component mount
   * Load data on component mount
   */
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý tìm kiếm - Handle search
   */
  const handleSearch = (params) => {
    setSearchParams(params);
    loadProjects({ ...params, page: 0 });
  };

  /**
   * Xử lý reset filters - Handle reset filters
   */
  const handleReset = () => {
    setSearchParams({});
    loadProjects({ page: 0, includeDeleted: showDeleted || undefined });
  };

  /**
   * Xử lý thay đổi toggle hiển thị dự án đã xóa
   * Handle toggle show deleted projects change
   */
  const handleShowDeletedChange = (checked) => {
    setShowDeleted(checked);
    // Reset search params khi toggle để tránh conflict
    setSearchParams({});
  };

  /**
   * Xử lý thay đổi trang/size - Handle pagination change
   */
  const handlePageChange = ({ page, size, sort }) => {
    loadProjects({ 
      ...searchParams, 
      page, 
      size, 
      sort,
      includeDeleted: showDeleted || undefined,
    });
  };

  // ============================================================
  // EVENT HANDLERS - CRUD ACTIONS
  // ============================================================

  /**
   * Xử lý xem chi tiết dự án - Navigate to project detail
   */
  const handleView = (projectId) => {
    navigate(`/projects/${projectId}`);
  };

  /**
   * Xử lý sửa dự án - Navigate to project detail (edit mode)
   * Sẽ chuyển sang trang detail với edit state, vì UpdateProjectModal
   * sẽ được đặt trong ProjectDetailPage
   */
  const handleEdit = (project) => {
    navigate(`/projects/${project.id}`, { state: { openEditModal: true } });
  };

  /**
   * Xử lý xóa dự án (soft delete)
   * Handle delete project (soft delete)
   *
   * Maps to: DELETE /api/v1/projects/{projectId}
   * Backend: ProjectController.deleteProject() → ProjectService.deleteProject()
   *
   * Backend check quyền:
   * - Chỉ Org Manager mới được xóa
   * - Nếu không có quyền → 403 → interceptor hiển thị lỗi tự động
   */
  const handleDelete = async (projectId) => {
    try {
      await projectApi.deleteProject(projectId);
      message.success('Xóa dự án thành công!');
      // Reload lại trang hiện tại
      loadProjects({ 
        ...searchParams, 
        page: pagination.current - 1,
        includeDeleted: showDeleted || undefined,
      });
    } catch (error) {
      // Lỗi 403/404 đã được interceptor xử lý
      // Chỉ xử lý thêm lỗi cụ thể từ response body (nếu có)
      const apiError = error.response?.data;
      if (apiError?.message && error.response?.status !== 403) {
        message.error(apiError.message);
      }
      console.error('Delete project error:', error);
    }
  };

  /**
   * Xử lý khôi phục dự án đã xóa (DELETED → ACTIVE)
   * Handle restore deleted project (DELETED → ACTIVE)
   *
   * Maps to: PATCH /api/v1/projects/{projectId}/restore
   * Backend: ProjectController.restoreProject() → ProjectService.restoreProject()
   *
   * Business Rules:
   * - Chỉ Org Manager cùng tổ chức mới được khôi phục
   * - Chỉ áp dụng cho dự án DELETED
   * - Endpoint bypass ABAC check thông thường
   */
  const handleRestore = async (projectId) => {
    try {
      const response = await projectApi.restoreProject(projectId);
      const restoredProject = response.data;

      message.success(
        `Đã khôi phục dự án "${restoredProject.name}" về trạng thái Đang hoạt động!`
      );

      // Reload lại danh sách
      loadProjects({
        ...searchParams,
        page: pagination.current - 1,
        includeDeleted: showDeleted || undefined,
      });
    } catch (error) {
      const apiError = error.response?.data;
      if (apiError?.message) {
        message.error(apiError.message);
      } else {
        message.error('Không thể khôi phục dự án. Vui lòng thử lại.');
      }
      console.error('Restore project error:', error);
    }
  };

  /**
   * Mở modal tái kích hoạt dự án (COMPLETED/EXPIRED → ACTIVE)
   * Open reactivate project modal (COMPLETED/EXPIRED → ACTIVE)
   *
   * Phân biệt:
   * - EXPIRED: Bắt buộc phải chọn ngày kết thúc mới
   * - COMPLETED: Ngày kết thúc mới là optional
   */
  const handleOpenReactivateModal = (project) => {
    setProjectToReactivate(project);
    setReactivateModalVisible(true);

    // Pre-fill form với ngày kết thúc hiện tại + 30 ngày (suggestion)
    // Pre-fill form with current end date + 30 days (suggestion)
    const suggestedEndDate = dayjs().add(30, 'day');
    reactivateForm.setFieldsValue({
      newEndDate: suggestedEndDate,
    });
  };

  /**
   * Đóng modal tái kích hoạt
   * Close reactivate modal
   */
  const handleCloseReactivateModal = () => {
    setReactivateModalVisible(false);
    setProjectToReactivate(null);
    reactivateForm.resetFields();
  };

  /**
   * Xử lý submit tái kích hoạt dự án
   * Handle submit reactivate project
   *
   * Maps to: PATCH /api/v1/projects/{projectId}/reactivate
   * Backend: ProjectController.reactivateProject() → ProjectService.reactivateProject()
   *
   * Business Rules:
   * - Chỉ Org Manager cùng tổ chức mới được tái kích hoạt
   * - EXPIRED: newEndDate bắt buộc
   * - COMPLETED: newEndDate optional
   */
  const handleReactivateSubmit = async () => {
    if (!projectToReactivate) return;

    try {
      // Validate form nếu là EXPIRED (bắt buộc có newEndDate)
      // Validate form if EXPIRED (newEndDate is required)
      const isExpired = projectToReactivate.status === PROJECT_STATUS.EXPIRED;

      let newEndDate = null;
      if (isExpired) {
        const values = await reactivateForm.validateFields();
        newEndDate = values.newEndDate?.endOf('day').toISOString();
      } else {
        // COMPLETED: lấy newEndDate nếu có, không bắt buộc
        // COMPLETED: get newEndDate if provided, not required
        const values = reactivateForm.getFieldsValue();
        if (values.newEndDate) {
          newEndDate = values.newEndDate.endOf('day').toISOString();
        }
      }

      setReactivateLoading(true);

      const response = await projectApi.reactivateProject(
        projectToReactivate.id,
        newEndDate
      );
      const reactivatedProject = response.data;

      message.success(
        `Đã tái kích hoạt dự án "${reactivatedProject.name}" thành công!`
      );

      handleCloseReactivateModal();

      // Reload lại danh sách
      loadProjects({
        ...searchParams,
        page: pagination.current - 1,
        includeDeleted: showDeleted || undefined,
      });
    } catch (error) {
      if (error.errorFields) {
        // AntD validation error - form sẽ hiển thị lỗi
        return;
      }

      const apiError = error.response?.data;
      if (apiError?.message) {
        message.error(apiError.message);
      } else {
        message.error('Không thể tái kích hoạt dự án. Vui lòng thử lại.');
      }
      console.error('Reactivate project error:', error);
    } finally {
      setReactivateLoading(false);
    }
  };

  /**
   * Xử lý sau khi tạo dự án thành công
   * Handle after create project success
   */
  const handleCreateSuccess = () => {
    setCreateModalVisible(false);
    loadProjects({ page: 0, includeDeleted: showDeleted || undefined });
  };

  // ============================================================
  // RENDER
  // ============================================================

  const orgManager = isOrgManager();
  const isExpiredProject =
    projectToReactivate?.status === PROJECT_STATUS.EXPIRED;

  return (
    <div style={{ padding: '24px' }}>
      {/* Breadcrumb - Đường dẫn */}
      <Breadcrumb style={{ marginBottom: 16 }}>
        <Breadcrumb.Item>Trang chủ</Breadcrumb.Item>
        <Breadcrumb.Item>
          <ProjectOutlined /> Quản lý dự án
        </Breadcrumb.Item>
      </Breadcrumb>

      {/* Statistics Cards - Thống kê nhanh */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={showDeleted ? 6 : 8}>
          <Card>
            <Statistic
              title="Tổng số dự án"
              value={statistics.total}
              prefix={<ProjectOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={showDeleted ? 6 : 8}>
          <Card>
            <Statistic
              title="Đang hoạt động"
              value={statistics.active}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={showDeleted ? 6 : 8}>
          <Card>
            <Statistic
              title="Đã hoàn thành"
              value={statistics.completed}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        {/* Hiển thị thống kê dự án đã xóa khi bật toggle */}
        {showDeleted && (
          <Col xs={24} sm={6}>
            <Card>
              <Statistic
                title="Đã xóa"
                value={statistics.deleted}
                prefix={<DeleteOutlined />}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
        )}
      </Row>

      {/* Main Card - Card chính chứa search + table */}
      <Card
        title={
          <Space>
            <span>Danh sách dự án</span>
            {showDeleted && (
              <Tag color="red" icon={<DeleteOutlined />}>
                Đang hiển thị dự án đã xóa. Vui lòng chọn bộ lọc trạng thái để xem các dự án đã xóa.
              </Tag>
            )}
          </Space>
        }
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setCreateModalVisible(true)}
          >
            Tạo dự án mới
          </Button>
        }
      >
        {/* Search Bar - Thanh tìm kiếm */}
        <ProjectSearchBar
          onSearch={handleSearch}
          onReset={handleReset}
          loading={loading}
          isOrgManager={orgManager}
          showDeleted={showDeleted}
          onShowDeletedChange={handleShowDeletedChange}
        />

        {/* Projects Table - Bảng dữ liệu */}
        <div style={{ marginTop: 16 }}>
          <ProjectTable
            data={projects}
            loading={loading}
            pagination={pagination}
            onPageChange={handlePageChange}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onRestore={handleRestore}
            onReactivate={handleOpenReactivateModal}
            showDeleted={showDeleted}
            isOrgManager={orgManager}
          />
        </div>
      </Card>

      {/* Create Project Modal */}
      <CreateProjectModal
        visible={createModalVisible}
        organizationId={user?.organizationId}
        onCancel={() => setCreateModalVisible(false)}
        onSuccess={handleCreateSuccess}
      />

      {/* REACTIVATE PROJECT MODAL                                     */}
      {/* Modal để tái kích hoạt dự án COMPLETED/EXPIRED               */}
      <Modal
        title={
          <Space>
            <ExclamationCircleOutlined style={{ color: '#faad14' }} />
            <span>Tái kích hoạt dự án</span>
          </Space>
        }
        open={reactivateModalVisible}
        onOk={handleReactivateSubmit}
        onCancel={handleCloseReactivateModal}
        confirmLoading={reactivateLoading}
        okText="Tái kích hoạt"
        cancelText="Hủy"
        width={500}
        maskClosable={false}
      >
        {projectToReactivate && (
          <>
            {/* Thông tin dự án - Project info */}
            <div style={{ marginBottom: 16 }}>
              <Text strong>Dự án: </Text>
              <Text>{projectToReactivate.name}</Text>
              <br />
              <Text strong>Trạng thái hiện tại: </Text>
              <Tag
                color={
                  isExpiredProject
                    ? PROJECT_STATUS_LABEL[PROJECT_STATUS.EXPIRED]
                    : 'blue'
                }
              >
                {PROJECT_STATUS_LABEL[projectToReactivate.status]}
              </Tag>
            </div>

            {/* Cảnh báo cho EXPIRED - Warning for EXPIRED */}
            {isExpiredProject && (
              <Alert
                message="Dự án đã hết hạn"
                description="Bạn cần chọn ngày kết thúc mới (trong tương lai) để tái kích hoạt dự án này."
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}

            {/* Form chọn ngày kết thúc mới - New end date form */}
            <Form form={reactivateForm} layout="vertical">
              <Form.Item
                label="Ngày kết thúc mới"
                name="newEndDate"
                rules={
                  isExpiredProject
                    ? [
                        {
                          required: true,
                          message: 'Vui lòng chọn ngày kết thúc mới',
                        },
                        {
                          validator: (_, value) => {
                            if (value && value.isBefore(dayjs(), 'day')) {
                              return Promise.reject(
                                new Error(
                                  'Ngày kết thúc phải sau ngày hôm nay'
                                )
                              );
                            }
                            return Promise.resolve();
                          },
                        },
                      ]
                    : []
                }
                tooltip={
                  isExpiredProject
                    ? 'Bắt buộc cho dự án hết hạn'
                    : 'Không bắt buộc cho dự án đã hoàn thành'
                }
              >
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  placeholder="Chọn ngày kết thúc mới"
                  disabledDate={(current) =>
                    current && current < dayjs().startOf('day')
                  }
                />
              </Form.Item>
            </Form>

            {/* Thông tin sau khi tái kích hoạt - After reactivation info */}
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
                </ul>
              }
              type="info"
              showIcon
            />
          </>
        )}
      </Modal>
    </div>
  );
};

export default ProjectListPage;