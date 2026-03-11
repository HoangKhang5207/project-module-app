import React, { useState, useEffect, useCallback } from 'react';
import {
  Drawer,
  Descriptions,
  Tag,
  Button,
  Space,
  Spin,
  Result,
  Typography,
  Divider,
  List,
  Popconfirm,
  Tooltip,
  Tabs,
  message,
  Empty,
} from 'antd';
import {
  DeleteOutlined,
  PaperClipOutlined,
  PlusOutlined,
  FileOutlined,
  CalendarOutlined,
  UserOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
  CommentOutlined,
  InfoCircleOutlined,
  ExclamationCircleFilled,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { projectTaskApi, projectInteractionApi } from '../../api';
import TaskStatusSelect from './TaskStatusSelect';
import AttachDocumentModal from './AttachDocumentModal';
import CommentSection from '../Interactions/CommentSection';
import {
  PROJECT_STATUS,
  TASK_STATUS_LABEL,
  TASK_STATUS_COLOR,
  DATE_FORMAT,
} from '../../constants';

const { Title, Text, Paragraph } = Typography;

/**
 * TaskDetailDrawer Component - Drawer hiển thị chi tiết task
 *
 * Maps to Backend:
 * - GET /api/v1/projects/tasks/{taskId}
 *   → ProjectController.getTaskDetail()
 *   → ProjectService.getTaskDetail(taskId)
 *   → ProjectTaskMapper.toResponse(task) (includes attachments)
 *
 * - DELETE /api/v1/projects/tasks/{taskId}/documents/{documentId}
 *   → ProjectInteractionController.detachDocumentFromTask()
 *   → ProjectInteractionService.detachDocumentFromTask(taskId, documentId)
 *
 * Response: ProjectTaskResponse {
 *   id, title, description, status (String), statusCode (Integer),
 *   dueDate, projectId, projectName, assigneeId, assigneeName,
 *   createdBy, createdAt,
 *   attachments: [{ id, title, type, originalFilename, status, storageUnit, createdAt, createdBy }]
 * }
 *
 * Bổ sung CommentSection: Tích hợp tab bình luận task
 *
 * CommentSection maps to:
 * - GET /api/v1/projects/tasks/{taskId}/comments
 * - POST /api/v1/projects/tasks/{taskId}/comments
 * - DELETE /api/v1/projects/comments/{commentId}
 * 
 * ===== DEEP LINK SUPPORT (BỔ SUNG) =====
 * Props mới:
 * - initialTab: Tab cần switch đến khi drawer mở ('info' | 'comments')
 * - initialCommentId: Comment ID để scroll đến trong CommentSection
 *
 * Flow:
 * 1. Drawer mở với initialTab từ deep link
 * 2. useEffect switch activeTab theo initialTab
 * 3. User có thể tự do switch tab sau đó
 *
 * @param {Object} props
 * @param {boolean} props.visible - Drawer hiển thị hay không
 * @param {number} props.taskId - ID task cần xem chi tiết
 * @param {Object} props.project - ProjectResponse (dự án chứa task)
 * @param {Function} props.onClose - Callback đóng drawer
 * @param {Function} props.onTaskChanged - Callback khi task thay đổi (status, attachments, ...)
 * @param {string} [props.initialTab] - Tab khởi tạo ('info' | 'comments')
 * @param {number} [props.initialCommentId] - Comment ID để scroll đến
 */
const TaskDetailDrawer = ({
  visible,
  taskId,
  project,
  onClose,
  onTaskChanged,
  initialTab = null,
  initialCommentId = null,
}) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Dữ liệu task chi tiết - Task detail data */
  const [task, setTask] = useState(null);

  /** Loading khi lấy task - Loading state */
  const [loading, setLoading] = useState(false);

  /** Lỗi khi load task - Error state */
  const [error, setError] = useState(null);

  /** Hiển thị modal đính kèm tài liệu - Show attach document modal */
  const [showAttachModal, setShowAttachModal] = useState(false);

  /** Tab đang active (info / comments) - Active tab */
  const [activeTab, setActiveTab] = useState('info');

  /**
   * Comment ID để truyền xuống CommentSection (chỉ dùng 1 lần khi mở drawer)
   */
  const [commentIdForSection, setCommentIdForSection] = useState(null);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Lấy chi tiết task từ Backend
   * Fetch task detail from Backend
   *
   * API: GET /api/v1/projects/tasks/{taskId}
   * Backend: ProjectService.getTaskDetail(taskId)
   *   → ProjectTaskMapper.toResponse(task)
   *     → Bao gồm mapAttachments: Set<DocumentEntity> → List<TaskAttachmentDto>
   *
   * RBAC: Cần quyền projects:task:detail
   */
  const loadTaskDetail = useCallback(async () => {
    if (!taskId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await projectTaskApi.getTaskDetail(taskId);
      setTask(response.data);
    } catch (err) {
      console.error('Load task detail error:', err);
      setError('Không thể tải chi tiết công việc.');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  /**
   * Load task khi drawer mở hoặc taskId thay đổi
   * Load task when drawer opens or taskId changes
   */
  useEffect(() => {
    if (visible && taskId) {
      loadTaskDetail();
    }
  }, [visible, taskId, loadTaskDetail]);

  /**
   * Effect: Handle initialTab và initialCommentId từ deep link
   *
   * Khi drawer mở với initialTab/initialCommentId, xử lý chúng
   */
  useEffect(() => {
    if (visible && taskId) {
      // Handle initialTab
      if (initialTab && ['info', 'comments'].includes(initialTab)) {
        setActiveTab(initialTab);
        console.debug(`[TaskDetailDrawer] Deep link: switching to tab '${initialTab}'`);
      } else {
        setActiveTab('info');
      }

      // === Handle initialCommentId ===
      // Set commentIdForSection để CommentSection scroll đến
      if (initialCommentId) {
        setCommentIdForSection(initialCommentId);
        console.debug(`[TaskDetailDrawer] Deep link: will scroll to commentId=${initialCommentId}`);
      } else {
        setCommentIdForSection(null);
      }
    }
  }, [visible, taskId, initialTab, initialCommentId]);

  /**
   * Callback khi CommentSection đã xử lý xong scroll
   *
   * Clear commentIdForSection để tránh re-scroll khi user thao tác
   */
  const handleCommentScrolled = useCallback(() => {
    setCommentIdForSection(null);
    console.debug('[TaskDetailDrawer] Comment scroll completed, cleared commentIdForSection');
  }, []);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý gỡ tài liệu khỏi task
   * Handle detach document from task
   *
   * API: DELETE /api/v1/projects/tasks/{taskId}/documents/{documentId}
   * Backend: ProjectInteractionService.detachDocumentFromTask()
   *
   * RBAC: Cần quyền projects:task:update
   *
   * @param {number} documentId - ID tài liệu cần gỡ
   */
  const handleDetachDocument = async (documentId) => {
    try {
      await projectInteractionApi.detachDocument(taskId, documentId);
      message.success('Đã gỡ tài liệu khỏi công việc.');
      loadTaskDetail();
      if (onTaskChanged) onTaskChanged();
    } catch (err) {
      console.error('Detach document error:', err);
      const errorMsg =
        err.response?.data?.message || 'Không thể gỡ tài liệu.';
      message.error(errorMsg);
    }
  };

  /**
   * Callback sau khi đính kèm tài liệu thành công
   * Callback after successful document attachment
   */
  const handleAttachSuccess = () => {
    setShowAttachModal(false);
    loadTaskDetail();
    if (onTaskChanged) onTaskChanged();
  };

  /**
   * Callback sau khi thay đổi trạng thái task thành công
   * Callback after successful task status change
   */
  const handleStatusChanged = () => {
    loadTaskDetail();
    if (onTaskChanged) onTaskChanged();
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /** Dự án có active không - Is project active */
  const isProjectActive =
    project?.status === PROJECT_STATUS.ACTIVE;

  /** Danh sách tài liệu đính kèm - Attachments list */
  const attachments = task?.attachments || [];

  /** Kiểm tra task có quá hạn không - Check if task is overdue */
  const isOverdue =
    task?.dueDate &&
    dayjs(task.dueDate).isBefore(dayjs()) &&
    task?.statusCode !== 4; // Không phải COMPLETED

  // ============================================================
  // TAB CONFIGURATION
  // ============================================================

  /**
   * Cấu hình tabs trong drawer: Thông tin + Bình luận
   * Tab configuration in drawer: Info + Comments
   */
  const drawerTabs = [
    {
      key: 'info',
      label: (
        <span>
          <InfoCircleOutlined />
          Thông tin
        </span>
      ),
      children: renderInfoTab(),
    },
    {
      key: 'comments',
      label: (
        <span>
          <CommentOutlined />
          Bình luận
        </span>
      ),
      children: renderCommentsTab(),
    },
  ];

  // ============================================================
  // RENDER: INFO TAB (Tab thông tin chi tiết task)
  // ============================================================

  /**
   * Render tab thông tin chi tiết task
   * Render task detail info tab
   *
   * Bao gồm:
   * - Thông tin cơ bản (title, description, status, assignee, dates)
   * - Danh sách tài liệu đính kèm (attachments)
   */
  function renderInfoTab() {
    return (
      <div>
        {/* ---- Thông tin cơ bản task ---- */}
        <Descriptions
          bordered
          column={1}
          size="small"
          labelStyle={{ width: 140, fontWeight: 500 }}
        >
          <Descriptions.Item label="Tiêu đề">
            <Text strong>{task?.title || 'N/A'}</Text>
          </Descriptions.Item>

          <Descriptions.Item label="Trạng thái">
            <Space>
              <Tag color={TASK_STATUS_COLOR[task?.status] || 'default'}>
                {TASK_STATUS_LABEL[task?.status] || task?.status || 'N/A'}
              </Tag>
              {/* Cho phép đổi status ngay trong drawer */}
              {/* Allow changing status directly in drawer */}
              {isProjectActive && (
                <TaskStatusSelect
                  taskId={taskId}
                  currentStatus={task?.statusCode}
                  onSuccess={handleStatusChanged}
                  disabled={!isProjectActive}
                />
              )}
            </Space>
          </Descriptions.Item>

          <Descriptions.Item label="Mô tả">
            <Paragraph
              style={{ margin: 0 }}
              ellipsis={{ rows: 4, expandable: true, symbol: 'Xem thêm' }}
            >
              {task?.description || 'Không có mô tả'}
            </Paragraph>
          </Descriptions.Item>

          <Descriptions.Item label="Người thực hiện">
            <Space>
              <UserOutlined />
              <Text>{task?.assigneeName || 'Chưa giao'}</Text>
            </Space>
          </Descriptions.Item>

          <Descriptions.Item label="Hạn hoàn thành">
            <Space>
              <CalendarOutlined />
              {task?.dueDate ? (
                <Text type={isOverdue ? 'danger' : undefined}>
                  {dayjs(task.dueDate).format(DATE_FORMAT.DISPLAY_DATETIME)}
                  {isOverdue && (
                    <Tag color="red" style={{ marginLeft: 8 }}>
                      <ExclamationCircleFilled /> Quá hạn
                    </Tag>
                  )}
                </Text>
              ) : (
                <Text type="secondary">Không có hạn</Text>
              )}
            </Space>
          </Descriptions.Item>

          <Descriptions.Item label="Dự án">
            {task?.projectName || 'N/A'}
          </Descriptions.Item>

          <Descriptions.Item label="Người tạo">
            {task?.createdBy || 'N/A'}
          </Descriptions.Item>

          <Descriptions.Item label="Ngày tạo">
            <Space>
              <ClockCircleOutlined />
              {task?.createdAt
                ? dayjs(task.createdAt).format(DATE_FORMAT.DISPLAY_DATETIME)
                : 'N/A'}
            </Space>
          </Descriptions.Item>
        </Descriptions>

        {/* ---- Tài liệu đính kèm (Attachments) ---- */}
        <Divider orientation="left">
          <Space>
            <PaperClipOutlined />
            <Text strong>
              Tài liệu đính kèm ({attachments.length})
            </Text>
          </Space>
        </Divider>

        {/* Nút thêm tài liệu - Add document button */}
        {isProjectActive && (
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            onClick={() => setShowAttachModal(true)}
            style={{ marginBottom: 12, width: '100%' }}
          >
            Đính kèm tài liệu
          </Button>
        )}

        {/* Danh sách attachments - Attachment list */}
        {attachments.length > 0 ? (
          <List
            size="small"
            bordered
            dataSource={attachments}
            renderItem={(doc) => (
              <List.Item
                actions={
                  isProjectActive
                    ? [
                        <Popconfirm
                          key="detach"
                          title="Gỡ tài liệu?"
                          description="Tài liệu sẽ bị gỡ khỏi công việc này (không bị xóa khỏi hệ thống)."
                          onConfirm={() => handleDetachDocument(doc.id)}
                          okText="Gỡ"
                          cancelText="Hủy"
                          okButtonProps={{ danger: true }}
                        >
                          <Tooltip title="Gỡ tài liệu khỏi task">
                            <Button
                              size="small"
                              type="text"
                              danger
                              icon={<DeleteOutlined />}
                            />
                          </Tooltip>
                        </Popconfirm>,
                      ]
                    : []
                }
              >
                <List.Item.Meta
                  avatar={
                    <FileOutlined
                      style={{ fontSize: 20, color: '#1890ff' }}
                    />
                  }
                  title={
                    <Text strong style={{ fontSize: 13 }}>
                      {doc.title || doc.originalFilename || 'Tài liệu'}
                    </Text>
                  }
                  description={
                    <Space size="small" wrap>
                      {doc.type && (
                        <Tag color="blue" style={{ fontSize: 11 }}>
                          {doc.type.toUpperCase()}
                        </Tag>
                      )}
                      {doc.storageUnit && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {doc.storageUnit}
                        </Text>
                      )}
                      {doc.createdBy && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          bởi {doc.createdBy}
                        </Text>
                      )}
                      {doc.createdAt && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {dayjs(doc.createdAt).format(DATE_FORMAT.DISPLAY_DATETIME)}
                        </Text>
                      )}
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có tài liệu đính kèm"
          />
        )}
      </div>
    );
  }

  // ============================================================
  // RENDER: COMMENTS TAB (Tab bình luận task)
  // ============================================================

  /**
   * Render tab bình luận task
   * Render task comments tab
   *
   * Tích hợp CommentSection component:
   * - Truyền taskId để load/post comment cho task cụ thể
   * - Truyền projectId = project?.id || null (comment cấp task, không phải project)
   * - disabled = true nếu dự án không ACTIVE
   */
  function renderCommentsTab() {
    return (
      <div>
        <div style={{ marginBottom: 12 }}>
          <Text type="secondary">
            Trao đổi, thảo luận về công việc này. Người được giao (assignee) sẽ
            nhận thông báo khi có bình luận mới. Sử dụng{' '}
            <Text code>@email</Text> để tag thành viên.
          </Text>
        </div>

        <CommentSection
          projectId={project?.id || null}
          taskId={taskId}
          disabled={!isProjectActive}
          // === Props cho deep link scroll ===
          initialCommentId={commentIdForSection}
          onCommentScrolled={handleCommentScrolled}
        />
      </div>
    );
  }

  // ============================================================
  // MAIN RENDER
  // ============================================================

  return (
    <>
      <Drawer
        title={
          <Space>
            <FileOutlined />
            <span>Chi tiết công việc</span>
            {task?.title && (
              <Text type="secondary" style={{ fontSize: 14 }}>
                — {task.title}
              </Text>
            )}
          </Space>
        }
        placement="right"
        width={680}
        open={visible}
        onClose={onClose}
        destroyOnClose
        extra={
          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={loadTaskDetail}
            loading={loading}
          >
            Tải lại
          </Button>
        }
      >
        {/* Loading state */}
        {loading && !task && (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" tip="Đang tải chi tiết công việc..." />
          </div>
        )}

        {/* Error state */}
        {error && (
          <Result
            status="warning"
            title={error}
            extra={
              <Button onClick={loadTaskDetail} icon={<ReloadOutlined />}>
                Thử lại
              </Button>
            }
          />
        )}

        {/* Content: Tabs (Info + Comments) */}
        {task && !error && (
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={drawerTabs}
            size="small"
          />
        )}
      </Drawer>

      {/* Modal đính kèm tài liệu - Attach document modal */}
      <AttachDocumentModal
        visible={showAttachModal}
        taskId={taskId}
        projectId={project?.id}
        onCancel={() => setShowAttachModal(false)}
        onSuccess={handleAttachSuccess}
      />
    </>
  );
};

export default TaskDetailDrawer;