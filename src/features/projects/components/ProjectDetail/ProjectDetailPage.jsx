import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Tabs,
  Spin,
  Result,
  Button,
  Space,
  Typography,
  Breadcrumb,
  Badge,
  Empty,
} from 'antd';
import {
  TeamOutlined,
  SafetyOutlined,
  CheckSquareOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
  FolderOutlined,
  CommentOutlined,
  BellOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { projectApi } from '../../api';
import ProjectInfoCard from './ProjectInfoCard';
import UpdateProjectModal from './UpdateProjectModal';
import StatusUpdateModal from './StatusUpdateModal';

// Các tab components sẽ được implement ở PHẦN 4, 5, 6
// These tab components will be implemented in PART 4, 5, 6
import MemberListTab from '../Members/MemberListTab';
import RoleListTab from '../Roles/RoleListTab';
import TaskListTab from '../Tasks/TaskListTab';
import ProjectDocumentTab from '../Documents/ProjectDocumentTab';
import CommentSection from '../Interactions/CommentSection';
import NotificationSettingTab from '../Settings/NotificationSettingTab';

import { PROJECT_STATUS } from '../../constants';

const { Title, Text } = Typography;

/**
 * ProjectDetailPage Component - Trang chi tiết dự án
 * Project detail page component
 *
 * Maps to Backend:
 * - GET /api/v1/projects/{projectId}
 *   → ProjectController.getProjectById()
 *   → ProjectService.getProjectById(projectId)
 *   → Returns ProjectResponse (with members, roles, memberCount, documentCount)
 *
 * Tabs:
 * 1. Thành viên (Members) → MemberListTab
 * 2. Vai trò (Roles) → RoleListTab
 * 3. Công việc (Tasks) → TaskListTab
 * 4. Tài liệu (Documents) → ProjectDocumentTab (BỔ SUNG)
 * 5. Thảo luận (Discussion) → CommentSection (BỔ SUNG)
 * 6. Thông báo (Notifications) → NotificationSettingTab
 *
 * Features:
 * - Breadcrumb navigation
 * - Project info card (editable by Leader/OrgManager)
 * - Status update modal (OrgManager only)
 * - Tab-based navigation with badge counts
 * - Lazy tab rendering (destroyInactiveTabPane)
 * 
 * ===== DEEP LINK SUPPORT =====
 * Hỗ trợ deep link từ notification với commentId:
 * - /projects/{id}#tasks?taskId={taskId}&tab=comments&commentId={commentId}
 *   → Auto-open TaskDetailDrawer, switch to comments tab, scroll to comment
 * - /projects/{id}#discussions?commentId={commentId}
 *   → Switch to discussions tab, scroll to comment
 *
 * Flow:
 * 1. useEffect parse hash + query params
 * 2. Set activeTab theo hash
 * 3. Truyền initialTaskId, initialTaskTab, initialCommentId xuống components
 * 4. CommentSection scroll đến comment và highlight
 *
 * @returns {JSX.Element} ProjectDetailPage
 */
const ProjectDetailPage = () => {
  // ============================================================
  // PARAMS & NAVIGATION
  // ============================================================

  const { projectId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Dữ liệu dự án từ API - Project data from API */
  const [project, setProject] = useState(null);

  /** Trạng thái loading khi lấy dự án - Loading state when fetching project */
  const [loading, setLoading] = useState(false);

  /** Lỗi khi load dự án - Error when loading project */
  const [error, setError] = useState(null);

  /** Tab đang active - Currently active tab */
  const [activeTab, setActiveTab] = useState('members');

  /** Hiển thị modal chỉnh sửa dự án - Show edit project modal */
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  /** Hiển thị modal đổi trạng thái - Show status update modal */
  const [showStatusModal, setShowStatusModal] = useState(false);

  // ===== DEEP LINK STATE =====
  /**
   * Task ID từ URL để auto-open TaskDetailDrawer
   *
   * Format URL: /projects/{projectId}#tasks?taskId={taskId}
   */
  const [initialTaskId, setInitialTaskId] = useState(null);

  /**
   * Tab trong TaskDetailDrawer cần switch đến
   *
   * Format URL: /projects/{projectId}#tasks?taskId={taskId}&tab=comments
   * Values: 'info' | 'comments'
   */
  const [initialTaskTab, setInitialTaskTab] = useState(null);

  /**
   * Comment ID from URL to scroll to and highlight
   *
   * Dùng cho cả:
   * - Task comments: /projects/{id}#tasks?taskId={taskId}&tab=comments&commentId={commentId}
   * - Project comments: /projects/{id}#discussions?commentId={commentId}
   */
  const [initialCommentId, setInitialCommentId] = useState(null);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Lấy chi tiết dự án từ Backend
   * Fetch project detail from Backend
   *
   * API: GET /api/v1/projects/{projectId}
   * Backend: ProjectController.getProjectById()
   *   → ProjectService.getProjectById(projectId)
   *   → projectRepository.findByIdWithDetails(projectId) (fetch eager members/roles)
   *   → projectMapper.toProjectResponse(project)
   *
   * Response: ProjectResponse {
   *   id, name, description, start_date, end_date, status,
   *   organization_id, member_count, document_count,
   *   members: Set<ProjectMemberResponse>,
   *   roles: Set<ProjectRoleResponse>
   * }
   */
  const loadProject = useCallback(async () => {
    if (!projectId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await projectApi.getProjectById(projectId);
      setProject(response.data);
    } catch (err) {
      console.error('Load project error:', err);
      if (err.response?.status === 404) {
        setError('Dự án không tồn tại hoặc đã bị xóa.');
      } else if (err.response?.status === 403) {
        setError('Bạn không có quyền xem dự án này.');
      } else {
        setError('Không thể tải thông tin dự án. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  /**
   * Load dự án khi mount hoặc projectId thay đổi
   * Load project on mount or when projectId changes
   */
  useEffect(() => {
    loadProject();
  }, [loadProject]);

  /**
   * ===== PARSE URL HASH VÀ QUERY PARAMS =====
   * Parse URL hash and query params for deep linking
   *
   * Supported formats:
   * - /projects/1#tasks → Switch to tasks tab
   * - /projects/1#tasks?taskId=123 → + auto-open task 123
   * - /projects/1#tasks?taskId=123&tab=comments → + switch to comments tab
   * - /projects/1#tasks?taskId=123&tab=comments&commentId=456 → + scroll to comment 456
   * - /projects/1#discussions → Switch to discussions tab
   * - /projects/1#discussions?commentId=456 → + scroll to comment 456
   *
   * Flow:
   * 1. Extract hash (e.g., "tasks")
   * 2. Extract search params từ sau hash (e.g., "?taskId=123&tab=comments")
   * 3. Set state tương ứng
   */
  useEffect(() => {
    // location.hash format: "#tasks?taskId=123&tab=comments&commentId=456"
    const fullHash = location.hash || '';

    if (!fullHash) {
      // Reset deep link state khi không có hash
      setInitialTaskId(null);
      setInitialTaskTab(null);
      setInitialCommentId(null);
      return;
    }

    // Tách hash và query string
    // Ví dụ: "#discussions?commentId=123" → hashPart = "discussions", queryPart = "commentId=123"
    const [hashPart, queryPart] = fullHash.replace('#', '').split('?');

    // Danh sách tabs hợp lệ
    const validTabs = [
      'members',
      'roles',
      'tasks',
      'documents',
      'discussions',
      'notifications',
    ];

    // Set active tab nếu hợp lệ
    if (hashPart && validTabs.includes(hashPart)) {
      setActiveTab(hashPart);

      // Parse query params
      if (queryPart) {
        const searchParams = new URLSearchParams(queryPart);

        // === Parse commentId (DÙNG CHO CẢ tasks VÀ discussions) ===
        const commentIdParam = searchParams.get('commentId');
        if (commentIdParam) {
          const parsedCommentId = parseInt(commentIdParam, 10);
          if (!isNaN(parsedCommentId)) {
            setInitialCommentId(parsedCommentId);
            console.debug(
              `[ProjectDetailPage] Deep link: commentId=${parsedCommentId}`
            );
          }
        }

        // === Parse task-specific params (chỉ khi tab = tasks) ===
        if (hashPart === 'tasks') {
          // Parse taskId
          const taskIdParam = searchParams.get('taskId');
          if (taskIdParam) {
            const parsedTaskId = parseInt(taskIdParam, 10);
            if (!isNaN(parsedTaskId)) {
              setInitialTaskId(parsedTaskId);
              console.debug(
                `[ProjectDetailPage] Deep link: taskId=${parsedTaskId}`
              );
            }
          }

          // Parse tab trong drawer
          const tabParam = searchParams.get('tab');
          if (tabParam && ['info', 'comments'].includes(tabParam)) {
            setInitialTaskTab(tabParam);
            console.debug(
              `[ProjectDetailPage] Deep link: drawer tab=${tabParam}`
            );
          }
        }
      }
    }
  }, [location.hash]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Callback sau khi cập nhật dự án thành công (từ modal)
   * Callback after successful project update (from modal)
   */
  const handleProjectUpdated = () => {
    setShowUpdateModal(false);
    setShowStatusModal(false);
    loadProject(); // Reload lại dữ liệu mới
  };

  /**
   * Callback khi dữ liệu con thay đổi (member/role/task/document)
   * Callback when child data changes (triggers project reload for updated counts)
   *
   * Dùng để cập nhật memberCount, documentCount trên ProjectInfoCard
   * Used to update memberCount, documentCount on ProjectInfoCard
   */
  const handleDataChanged = () => {
    loadProject();
  };

  /**
   * Xử lý đổi tab - Handle tab change
   * Cập nhật URL hash để support deep-linking
   * Updates URL hash to support deep-linking
   *
   * @param {string} key - Tab key
   */
  const handleTabChange = (key) => {
    setActiveTab(key);

    // Clear deep link state khi user chủ động đổi tab
    setInitialTaskId(null);
    setInitialTaskTab(null);
    setInitialCommentId(null);

    // Cập nhật URL hash (CHỈ hash, không có query params)
    window.history.replaceState(null, '', `#${key}`);
  };

   /**
   * Callback khi TaskListTab đã xử lý xong deep link
   *
   * Clear URL params để tránh re-trigger
   */
  const handleDeepLinkProcessed = useCallback(() => {
    setInitialTaskId(null);
    setInitialTaskTab(null);
    setInitialCommentId(null);

    // Clear URL params nhưng giữ hash
    window.history.replaceState(null, '', `#tasks`);

    console.debug('[ProjectDetailPage] Deep link processed, URL cleaned');
  }, []);

  /**
   * ===== MỚI: Callback khi CommentSection (discussions) đã xử lý xong deep link =====
   */
  const handleDiscussionCommentProcessed = useCallback(() => {
    setInitialCommentId(null);

    // Clear URL params nhưng giữ hash
    window.history.replaceState(null, '', `#discussions`);

    console.debug('[ProjectDetailPage] Discussion comment deep link processed');
  }, []);

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra dự án có đang ACTIVE không (dùng cho enable/disable UI)
   * Check if project is ACTIVE (used for enable/disable UI)
   */
  const isProjectActive =
    project?.status === PROJECT_STATUS.ACTIVE;

  // ============================================================
  // TAB CONFIGURATION
  // ============================================================

  /**
   * Cấu hình các tabs trong trang chi tiết dự án
   * Tab configuration for project detail page
   *
   * Mỗi tab map tới 1 component con:
   * Each tab maps to a child component:
   * - members → MemberListTab (PHẦN 4)
   * - roles → RoleListTab (PHẦN 5)
   * - tasks → TaskListTab (PHẦN 6)
   * - documents → ProjectDocumentTab (PHẦN 7.3) ← BỔ SUNG
   * - discussions → CommentSection (PHẦN 7.3) ← BỔ SUNG
   * - notifications → NotificationSettingTab (PHẦN 7.4)
   */
  const tabItems = [
    {
      key: 'members',
      label: (
        <span>
          <TeamOutlined />
          Thành viên
          {project?.member_count > 0 && (
            <Badge
              count={project.member_count}
              size="small"
              style={{ marginLeft: 6 }}
              overflowCount={99}
            />
          )}
        </span>
      ),
      children: (
        <MemberListTab
          project={project}
          onProjectChanged={handleDataChanged}
        />
      ),
    },
    {
      key: 'roles',
      label: (
        <span>
          <SafetyOutlined />
          Vai trò
        </span>
      ),
      children: (
        <RoleListTab
          projectId={project?.id}
          project={project}
          onDataChanged={handleDataChanged}
        />
      ),
    },
    {
      key: 'tasks',
      label: (
        <span>
          <CheckSquareOutlined />
          Công việc
        </span>
      ),
      children: (
        <TaskListTab
          project={project}
          onProjectChanged={handleDataChanged}
          // ===== PROPS MỚI CHO DEEP LINK =====
          initialTaskId={initialTaskId}
          initialTaskTab={initialTaskTab}
          initialCommentId={initialCommentId}
          onDeepLinkProcessed={handleDeepLinkProcessed}
        />
      ),
    },
    {
      key: 'documents',
      label: (
        <span>
          <FolderOutlined />
          Tài liệu
          {project?.document_count > 0 && (
            <Badge
              count={project.document_count}
              size="small"
              style={{ marginLeft: 6 }}
              overflowCount={99}
            />
          )}
        </span>
      ),
      children: (
        <ProjectDocumentTab
          project={project}
          onProjectChanged={handleDataChanged}
        />
      ),
    },
    {
      key: 'discussions',
      label: (
        <span>
          <CommentOutlined />
          Thảo luận
        </span>
      ),
      children: (
        <Card>
          <div style={{ marginBottom: 16 }}>
            <Title level={5} style={{ margin: 0 }}>
              <CommentOutlined style={{ marginRight: 8 }} />
              Kênh thảo luận chung
            </Title>
            <Text type="secondary">
              Trao đổi ý kiến, cập nhật tiến độ và thảo luận chung về dự án.
              Bạn có thể sử dụng <Text code>@email</Text> để tag thành viên.
            </Text>
          </div>

          {/* CommentSection ở cấp dự án (project-level) */}
          <CommentSection
            projectId={project?.id}
            taskId={null}
            disabled={!isProjectActive}
            // === MỚI: Props cho deep link scroll ===
            initialCommentId={activeTab === 'discussions' ? initialCommentId : null}
            onCommentScrolled={handleDiscussionCommentProcessed}
          />
        </Card>
      ),
    },
    {
      key: 'notifications',
      label: (
        <span>
          <BellOutlined />
          Thông báo
        </span>
      ),
      children: <NotificationSettingTab project={project} />,
    },
  ];

  // ============================================================
  // RENDER
  // ============================================================

  // Loading state - Hiển thị spinner khi đang tải
  if (loading && !project) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" tip="Đang tải thông tin dự án..." />
      </div>
    );
  }

  // Error state - Hiển thị lỗi nếu không tải được
  if (error) {
    return (
      <Result
        status={error.includes('quyền') ? '403' : '404'}
        title={error.includes('quyền') ? 'Không có quyền truy cập' : 'Không tìm thấy dự án'}
        subTitle={error}
        extra={
          <Space>
            <Button type="primary" onClick={() => navigate('/projects')}>
              <ArrowLeftOutlined /> Quay lại danh sách
            </Button>
            <Button onClick={loadProject} icon={<ReloadOutlined />}>
              Thử lại
            </Button>
          </Space>
        }
      />
    );
  }

  // No data state - Dự án chưa load xong
  if (!project) {
    return <Empty description="Không có dữ liệu dự án" />;
  }

  return (
    <div>
      {/* ============================================================ */}
      {/* BREADCRUMB NAVIGATION                                        */}
      {/* ============================================================ */}
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          {
            title: (
              <a onClick={() => navigate('/projects')}>Danh sách dự án</a>
            ),
          },
          { title: project.name },
        ]}
      />

      {/* ============================================================ */}
      {/* PROJECT INFO CARD + Actions                                   */}
      {/* ============================================================ */}
      <ProjectInfoCard
        project={project}
        onEdit={() => setShowUpdateModal(true)}
        onStatusChange={() => setShowStatusModal(true)}
      />

      {/* ============================================================ */}
      {/* TABS - Các tab chức năng chính                               */}
      {/* TABS - Main feature tabs                                      */}
      {/* ============================================================ */}
      <Card style={{ marginTop: 16 }}>
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          items={tabItems}
          destroyInactiveTabPane={false}
          size="large"
          tabBarStyle={{ marginBottom: 0 }}
        />
      </Card>

      {/* ============================================================ */}
      {/* MODALS                                                        */}
      {/* ============================================================ */}

      {/* Modal cập nhật thông tin dự án - Update project modal */}
      <UpdateProjectModal
        visible={showUpdateModal}
        project={project}
        onCancel={() => setShowUpdateModal(false)}
        onSuccess={handleProjectUpdated}
      />

      {/* Modal đổi trạng thái dự án - Status update modal */}
      <StatusUpdateModal
        visible={showStatusModal}
        project={project}
        onCancel={() => setShowStatusModal(false)}
        onSuccess={handleProjectUpdated}
      />
    </div>
  );
};

export default ProjectDetailPage;