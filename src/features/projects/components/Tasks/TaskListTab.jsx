import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Typography,
  Tooltip,
  Card,
  Row,
  Col,
  Select,
  message,
  Badge,
  Input,
} from 'antd';
import {
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  SearchOutlined,
  FilterOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { projectTaskApi } from '../../api';
import CreateTaskModal from './CreateTaskModal';
import UpdateTaskModal from './UpdateTaskModal';
import TaskDetailDrawer from './TaskDetailDrawer';
import TaskStatusSelect from './TaskStatusSelect';
import {
  PROJECT_STATUS,
  TASK_STATUS,
  TASK_STATUS_LABEL,
  TASK_STATUS_COLOR,
  DATE_FORMAT,
  PAGINATION,
} from '../../constants';

const { Title, Text } = Typography;
const { Option } = Select;

/**
 * TaskListTab Component - Tab quản lý công việc (Task) trong dự án
 * Task management tab within a project detail page
 *
 * Maps to các API trong ProjectController.java:
 * - POST   /api/v1/projects/tasks                  → createTask()
 * - GET    /api/v1/projects/{projectId}/tasks       → getTasks()
 * - GET    /api/v1/projects/tasks/{taskId}          → getTaskDetail()
 * - PUT    /api/v1/projects/tasks/{taskId}          → updateTaskDetails()
 * - PUT    /api/v1/projects/tasks/{taskId}/status   → updateTaskStatus()
 *
 * RBAC Permissions (kiểm tra bởi Backend - CustomPermissionEvaluator):
 * - projects:task:create       → Tạo task
 * - projects:task:read         → Xem danh sách task
 * - projects:task:detail       → Xem chi tiết task
 * - projects:task:update       → Cập nhật nội dung task
 * - projects:task:update-status → Cập nhật trạng thái task
 * 
 * ===== DEEP LINK SUPPORT (BỔ SUNG) =====
 * Props mới:
 * - initialTaskId: Task ID từ URL deep link để auto-open drawer
 * - initialTaskTab: Tab trong drawer cần switch đến ('info' | 'comments')
* - initialCommentId: Comment ID để scroll đến trong CommentSection
 * - onDeepLinkProcessed: Callback sau khi xử lý xong deep link
 *
 * Flow:
 * 1. ProjectDetailPage parse URL params
 * 2. Truyền initialTaskId, initialTaskTab xuống TaskListTab
 * 3. TaskListTab auto-open TaskDetailDrawer
 * 4. TaskDetailDrawer switch đến tab tương ứng
 * 5. Gọi onDeepLinkProcessed để clear URL
 *
 * @param {Object} props
 * @param {Object} props.project - Dữ liệu dự án hiện tại (ProjectResponse)
 * @param {Function} props.onProjectChanged - Callback reload dữ liệu dự án
 * @param {number} [props.initialTaskId] - Task ID để auto-open (từ deep link)
 * @param {string} [props.initialTaskTab] - Tab trong drawer ('info' | 'comments')
 * @param {number} [props.initialCommentId] - Comment ID để scroll đến
 * @param {Function} [props.onDeepLinkProcessed] - Callback sau khi xử lý deep link
 */
const TaskListTab = ({
  project,
  onProjectChanged,
  initialTaskId = null,
  initialTaskTab = null,
  initialCommentId = null,
  onDeepLinkProcessed,
}) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Danh sách task từ API (paginated) - Task list from API */
  const [tasks, setTasks] = useState([]);

  /** Tổng số task (cho phân trang) - Total task count for pagination */
  const [totalTasks, setTotalTasks] = useState(0);

  /** Trạng thái loading bảng - Table loading state */
  const [loading, setLoading] = useState(false);

  /** Bộ lọc trạng thái task - Task status filter */
  const [statusFilter, setStatusFilter] = useState(undefined);

  /** Từ khóa tìm kiếm cục bộ (client-side) - Local search keyword */
  const [searchText, setSearchText] = useState('');

  /** Tham số phân trang - Pagination params */
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: PAGINATION.DEFAULT_SIZE,
  });

  /** Tham số sắp xếp - Sort params */
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  /** Trạng thái modal tạo task - Create task modal visibility */
  const [createModalVisible, setCreateModalVisible] = useState(false);

  /** Trạng thái modal cập nhật task - Update task modal visibility */
  const [updateModalVisible, setUpdateModalVisible] = useState(false);

  /** Task đang được chọn để cập nhật - Selected task for update */
  const [selectedTaskForUpdate, setSelectedTaskForUpdate] = useState(null);

  /** Trạng thái drawer chi tiết task - Task detail drawer visibility */
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);

  /** ID task đang xem chi tiết - Selected task ID for detail view */
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  // ===== STATE MỚI CHO DEEP LINK =====
  /**
   * Tab trong drawer cần switch đến khi auto-open
   *
   * Lưu tạm và truyền xuống TaskDetailDrawer
   */
  const [drawerInitialTab, setDrawerInitialTab] = useState(null);

  /**
   * Comment ID để scroll đến trong CommentSection của drawer
   */
  const [drawerInitialCommentId, setDrawerInitialCommentId] = useState(null);

  /**
   * Flag để track đã xử lý deep link chưa (tránh re-trigger)
   */
  const [deepLinkProcessed, setDeepLinkProcessed] = useState(false);

  // ============================================================
  // DEEP LINK EFFECT
  // ============================================================

  /**
   * Effect: Auto-open TaskDetailDrawer từ deep link
   *
   * Trigger khi initialTaskId thay đổi và component đã mount
   * Bây giờ cũng truyền initialCommentId xuống drawer
   */
  useEffect(() => {
    if (initialTaskId && !deepLinkProcessed) {
      console.debug(
        `[TaskListTab] Deep link detected: taskId=${initialTaskId}, tab=${initialTaskTab}`
      );

      // Set state để open drawer
      setSelectedTaskId(initialTaskId);
      setDrawerInitialTab(initialTaskTab || 'comments'); // Default to comments tab
      setDrawerInitialCommentId(initialCommentId);

      setDetailDrawerVisible(true);

      // Mark as processed
      setDeepLinkProcessed(true);

      // Notify parent để clear URL params
      // Delay để drawer có thời gian render và scroll
      setTimeout(() => {
        onDeepLinkProcessed?.();
      }, 1000); // Tăng delay để đảm bảo scroll + highlight hoàn thành
    }
  }, [initialTaskId, initialTaskTab, initialCommentId, deepLinkProcessed, onDeepLinkProcessed]);

  /**
   * Effect: Reset deep link flag khi initialTaskId clear
   */
  useEffect(() => {
    if (!initialTaskId) {
      setDeepLinkProcessed(false);
    }
  }, [initialTaskId]);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách task từ API với phân trang và lọc
   * Fetch task list from API with pagination and filtering
   *
   * API: GET /api/v1/projects/{projectId}/tasks
   * Backend: ProjectService.getTasksByProject(projectId, status, pageable)
   *   → Trả về Page<ProjectTaskResponse>
   *
   * Query params:
   * - status (optional): Lọc theo trạng thái (1=TODO, 2=IN_PROGRESS, 3=IN_REVIEW, 4=COMPLETED)
   * - page: Trang hiện tại (Spring Pageable bắt đầu từ 0)
   * - size: Số lượng mỗi trang
   * - sort: Sắp xếp (e.g., "createdAt,desc")
   *
   * RBAC: Cần quyền projects:task:read
   */
  const loadTasks = useCallback(async () => {
    if (!project?.id) return;

    setLoading(true);
    try {
      const params = {
        page: pagination.current - 1, // Spring Pageable bắt đầu từ 0 / Pageable starts from 0
        size: pagination.pageSize,
        sort: `${sortField},${sortOrder}`,
      };

      // Chỉ thêm filter status nếu user chọn - Only add status filter if selected
      if (statusFilter !== undefined && statusFilter !== null) {
        params.status = statusFilter;
      }

      const response = await projectTaskApi.getTasks(project.id, params);

      /**
       * Response từ Spring Boot Page object có cấu trúc:
       * { content: [], totalElements, totalPages, number, size, ... }
       *
       * Response from Spring Boot Page object structure:
       * { content: [], totalElements, totalPages, number, size, ... }
       */
      const pageData = response.data;
      setTasks(pageData.content || []);
      setTotalTasks(pageData.totalElements || 0);
    } catch (error) {
      console.error('Load tasks error:', error);
      message.error('Không thể tải danh sách công việc.');
    } finally {
      setLoading(false);
    }
  }, [project?.id, pagination.current, pagination.pageSize, statusFilter, sortField, sortOrder]);

  /**
   * Load tasks khi component mount hoặc dependencies thay đổi
   * Load tasks on mount or when dependencies change
   */
  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý thay đổi phân trang / sắp xếp từ Ant Design Table
   * Handle pagination and sort changes from Ant Design Table
   *
   * @param {Object} pag - Ant Design pagination object
   * @param {Object} _filters - Column filters (không dùng) / unused
   * @param {Object} sorter - Ant Design sorter object
   */
  const handleTableChange = (pag, _filters, sorter) => {
    setPagination({
      current: pag.current,
      pageSize: pag.pageSize,
    });

    // Xử lý sắp xếp - Handle sorting
    if (sorter.field) {
      setSortField(sorter.field);
      setSortOrder(sorter.order === 'ascend' ? 'asc' : 'desc');
    }
  };

  /**
   * Xử lý thay đổi filter trạng thái
   * Handle status filter change
   * Reset về trang 1 khi lọc
   *
   * @param {number|undefined} value - Giá trị trạng thái hoặc undefined (tất cả)
   */
  const handleStatusFilterChange = (value) => {
    setStatusFilter(value);
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  /**
   * Mở modal cập nhật task
   * Open update task modal
   *
   * @param {Object} task - ProjectTaskResponse cần cập nhật
   */
  const handleOpenUpdateModal = (task) => {
    setSelectedTaskForUpdate(task);
    setUpdateModalVisible(true);
  };

  /**
   * Mở drawer xem chi tiết task
   * Reset drawerInitialTab khi user chủ động click
   *
   * @param {number} taskId - ID task cần xem
   */
  const handleViewTaskDetail = (taskId) => {
    setSelectedTaskId(taskId);
    setDrawerInitialTab(null); // Reset để dùng default tab ('info')
    setDrawerInitialCommentId(null);
    setDetailDrawerVisible(true);
  };

  /**
   * Callback sau khi tạo task thành công
   * Callback after successful task creation
   */
  const handleCreateTaskSuccess = () => {
    setCreateModalVisible(false);
    loadTasks();
    onProjectChanged?.();
  };

  /**
   * Callback sau khi cập nhật task thành công
   * Callback after successful task update
   */
  const handleUpdateTaskSuccess = () => {
    setUpdateModalVisible(false);
    setSelectedTaskForUpdate(null);
    loadTasks();
  };

  /**
   * Callback sau khi đổi trạng thái task thành công
   * Callback after successful task status change
   */
  const handleStatusChangeSuccess = () => {
    loadTasks();
  };

  /**
   * Làm mới danh sách task - Refresh task list
   */
  const handleRefresh = () => {
    setPagination({ current: 1, pageSize: PAGINATION.DEFAULT_SIZE });
    setStatusFilter(undefined);
    setSearchText('');
    setSortField('createdAt');
    setSortOrder('desc');
  };

  /**
   * Handler đóng drawer
   *
   * Clear tất cả initial props khi đóng
   */
  const handleCloseDrawer = () => {
    setDetailDrawerVisible(false);
    setSelectedTaskId(null);
    setDrawerInitialTab(null);
    setDrawerInitialCommentId(null);
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra dự án có đang ACTIVE không (cho phép tạo/sửa task)
   * Check if project is ACTIVE (enable create/edit actions)
   */
  const isProjectActive = project?.status === PROJECT_STATUS.ACTIVE;

  /**
   * Lọc task client-side theo từ khóa tìm kiếm
   * Client-side task filtering by search keyword
   *
   * Tìm theo: tiêu đề, mô tả, assignee name
   * Search by: title, description, assignee name
   */
  const filteredTasks = useMemo(() => {
    if (!searchText.trim()) return tasks;
    const keyword = searchText.toLowerCase().trim();
    return tasks.filter(
      (task) =>
        (task.title || '').toLowerCase().includes(keyword) ||
        (task.description || '').toLowerCase().includes(keyword) ||
        (task.assigneeName || '').toLowerCase().includes(keyword)
    );
  }, [tasks, searchText]);

  /**
   * Thống kê số lượng task theo trạng thái (dùng cho badges)
   * Task count statistics by status (for badge display)
   */
  const statusCounts = useMemo(() => {
    const counts = { total: totalTasks };
    // Client-side counts sẽ không chính xác khi phân trang
    // Nên chỉ dùng totalTasks từ API
    return counts;
  }, [totalTasks]);

  // ============================================================
  // TABLE COLUMNS DEFINITION
  // ============================================================

  /**
   * Định nghĩa cột bảng task
   * Define task table columns
   *
   * ProjectTaskResponse fields (từ ProjectTaskMapper.java):
   * - id: Long
   * - title: String
   * - description: String
   * - status: String (e.g., "TODO", "IN_PROGRESS")
   * - statusCode: Integer (1=TODO, 2=IN_PROGRESS, 3=IN_REVIEW, 4=COMPLETED)
   * - dueDate: LocalDateTime
   * - projectId: Long
   * - projectName: String
   * - assigneeId: Long (nullable)
   * - assigneeName: String ("Unassigned" nếu null)
   * - createdBy: String
   * - createdAt: LocalDateTime
   */
  const columns = [
    {
      title: '#',
      key: 'index',
      width: 50,
      align: 'center',
      render: (_text, _record, index) =>
        (pagination.current - 1) * pagination.pageSize + index + 1,
    },
    {
      title: 'Tiêu đề / Title',
      dataIndex: 'title',
      key: 'title',
      width: 250,
      ellipsis: true,
      sorter: true,
      render: (text, record) => (
        <Button
          type="link"
          style={{ padding: 0, textAlign: 'left', whiteSpace: 'normal', height: 'auto' }}
          onClick={() => handleViewTaskDetail(record.id)}
        >
          {text || 'Không có tiêu đề'}
        </Button>
      ),
    },
    {
      title: 'Trạng thái / Status',
      dataIndex: 'statusCode',
      key: 'statusCode',
      width: 160,
      align: 'center',
      render: (statusCode, record) => {
        /**
         * Nếu dự án ACTIVE → hiển thị TaskStatusSelect cho phép đổi status inline
         * Nếu không ACTIVE → hiển thị Tag tĩnh
         *
         * If ACTIVE → show TaskStatusSelect for inline status change
         * If not ACTIVE → show static Tag
         */
        if (isProjectActive) {
          return (
            <TaskStatusSelect
              taskId={record.id}
              currentStatus={statusCode}
              onSuccess={handleStatusChangeSuccess}
            />
          );
        }
        return (
          <Tag color={TASK_STATUS_COLOR[statusCode] || 'default'}>
            {TASK_STATUS_LABEL[statusCode] || record.status || 'N/A'}
          </Tag>
        );
      },
    },
    {
      title: 'Người thực hiện / Assignee',
      dataIndex: 'assigneeName',
      key: 'assigneeName',
      width: 170,
      ellipsis: true,
      render: (name) => (
        <Text type={name === 'Unassigned' ? 'secondary' : undefined}>
          {name || 'Chưa giao'}
        </Text>
      ),
    },
    {
      title: 'Hạn / Due Date',
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 150,
      sorter: true,
      render: (dueDate) => {
        if (!dueDate) return <Text type="secondary">Không có</Text>;

        const due = dayjs(dueDate);
        const now = dayjs();
        const isOverdue = due.isBefore(now) && due.isValid();

        return (
          <Text type={isOverdue ? 'danger' : undefined}>
            {due.format(DATE_FORMAT.DISPLAY_DATETIME)}
            {isOverdue && ' (Quá hạn)'}
          </Text>
        );
      },
    },
    {
      title: 'Ngày tạo / Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      sorter: true,
      defaultSortOrder: 'descend',
      render: (createdAt) =>
        createdAt ? dayjs(createdAt).format(DATE_FORMAT.DISPLAY_DATETIME) : 'N/A',
    },
    {
      title: 'Thao tác / Actions',
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_text, record) => (
        <Space size="small">
          {/* Nút xem chi tiết - View detail button */}
          <Tooltip title="Xem chi tiết">
            <Button
              type="link"
              icon={<EyeOutlined />}
              onClick={() => handleViewTaskDetail(record.id)}
            />
          </Tooltip>

          {/* Nút chỉnh sửa - Edit button (chỉ khi ACTIVE) */}
          {/* Edit button - only when project is ACTIVE */}
          {isProjectActive && (
            <Tooltip title="Chỉnh sửa">
              <Button
                type="link"
                icon={<EditOutlined />}
                onClick={() => handleOpenUpdateModal(record)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div>
      {/* ============================================================ */}
      {/* HEADER: Tiêu đề + Bộ lọc + Actions                         */}
      {/* HEADER: Title + Filters + Action buttons                     */}
      {/* ============================================================ */}
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: '12px 16px' }}>
        <Row gutter={[16, 12]} align="middle" justify="space-between">
          {/* Tiêu đề + Tổng số - Title + Total count */}
          <Col>
            <Space>
              <Title level={5} style={{ margin: 0 }}>
                Danh sách công việc
              </Title>
              <Badge count={totalTasks} showZero overflowCount={999} style={{ backgroundColor: '#1890ff' }} />
            </Space>
          </Col>

          {/* Các bộ lọc và actions - Filters and action buttons */}
          <Col>
            <Space wrap>
              {/* Ô tìm kiếm cục bộ - Local search input */}
              <Input
                placeholder="Tìm tiêu đề, mô tả..."
                prefix={<SearchOutlined />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                style={{ width: 220 }}
              />

              {/* Bộ lọc trạng thái - Status filter */}
              <Select
                placeholder="Lọc trạng thái"
                value={statusFilter}
                onChange={handleStatusFilterChange}
                allowClear
                style={{ width: 160 }}
                suffixIcon={<FilterOutlined />}
              >
                <Option value={TASK_STATUS.TODO}>
                  <Tag color={TASK_STATUS_COLOR[TASK_STATUS.TODO]}>{TASK_STATUS_LABEL[TASK_STATUS.TODO]}</Tag>
                </Option>
                <Option value={TASK_STATUS.IN_PROGRESS}>
                  <Tag color={TASK_STATUS_COLOR[TASK_STATUS.IN_PROGRESS]}>{TASK_STATUS_LABEL[TASK_STATUS.IN_PROGRESS]}</Tag>
                </Option>
                <Option value={TASK_STATUS.IN_REVIEW}>
                  <Tag color={TASK_STATUS_COLOR[TASK_STATUS.IN_REVIEW]}>{TASK_STATUS_LABEL[TASK_STATUS.IN_REVIEW]}</Tag>
                </Option>
                <Option value={TASK_STATUS.COMPLETED}>
                  <Tag color={TASK_STATUS_COLOR[TASK_STATUS.COMPLETED]}>{TASK_STATUS_LABEL[TASK_STATUS.COMPLETED]}</Tag>
                </Option>
              </Select>

              {/* Nút làm mới - Refresh button */}
              <Tooltip title="Làm mới">
                <Button icon={<ReloadOutlined />} onClick={handleRefresh} />
              </Tooltip>

              {/* Nút tạo task - Create task button (chỉ khi ACTIVE) */}
              {isProjectActive && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setCreateModalVisible(true)}
                >
                  Tạo công việc
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      {/* ============================================================ */}
      {/* BẢNG TASK - TASK TABLE                                       */}
      {/* ============================================================ */}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={filteredTasks}
        loading={loading}
        onChange={handleTableChange}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: totalTasks,
          showSizeChanger: true,
          pageSizeOptions: PAGINATION.SIZE_OPTIONS,
          showTotal: (total, range) =>
            `${range[0]}-${range[1]} / ${total} công việc`,
        }}
        bordered
        size="middle"
        locale={{
          emptyText: statusFilter !== undefined
            ? 'Không có công việc nào với trạng thái đã chọn.'
            : 'Chưa có công việc nào trong dự án.',
        }}
        /**
         * Row class name: highlight overdue tasks
         * Tô đậm hàng cho các task quá hạn
         */
        rowClassName={(record) => {
          if (
            record.dueDate &&
            dayjs(record.dueDate).isBefore(dayjs()) &&
            record.statusCode !== TASK_STATUS.COMPLETED
          ) {
            return 'ant-table-row-overdue';
          }
          return '';
        }}
      />

      {/* ============================================================ */}
      {/* MODALS & DRAWERS                                             */}
      {/* ============================================================ */}

      {/* Modal tạo task mới - Create task modal */}
      <CreateTaskModal
        visible={createModalVisible}
        projectId={project?.id}
        project={project}
        onCancel={() => setCreateModalVisible(false)}
        onSuccess={handleCreateTaskSuccess}
      />

      {/* Modal cập nhật nội dung task - Update task modal */}
      <UpdateTaskModal
        visible={updateModalVisible}
        task={selectedTaskForUpdate}
        project={project}
        onCancel={() => {
          setUpdateModalVisible(false);
          setSelectedTaskForUpdate(null);
        }}
        onSuccess={handleUpdateTaskSuccess}
      />

      {/* Drawer chi tiết task - Task detail drawer */}
      <TaskDetailDrawer
        visible={detailDrawerVisible}
        taskId={selectedTaskId}
        project={project}
        onClose={handleCloseDrawer}
        onTaskChanged={loadTasks}
        // Props cho deep link
        initialTab={drawerInitialTab}
        initialCommentId={drawerInitialCommentId}
      />

      {/* Custom CSS for overdue rows */}
      <style>{`
        .ant-table-row-overdue {
          background-color: #fff2f0 !important;
        }
        .ant-table-row-overdue:hover > td {
          background-color: #ffccc7 !important;
        }
      `}</style>
    </div>
  );
};

export default TaskListTab;