import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Card,
  Input,
  Button,
  Space,
  Typography,
  Avatar,
  Tag,
  Popconfirm,
  Spin,
  Divider,
  Empty,
  Badge,
  message,
  Pagination,
} from 'antd';
import {
  SendOutlined,
  DeleteOutlined,
  EditOutlined,
  ReloadOutlined,
  UserOutlined,
  CommentOutlined,
  MessageOutlined,
  CloseOutlined,
  CheckOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/vi';

import { useAuth } from '../../context/AuthContext';
import projectInteractionApi from '../../api/projectInteractionApi';
import useMentionSuggestions from '../../hooks/useMentionSuggestions';
import MentionAutoComplete from './MentionAutoComplete';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const { TextArea } = Input;
const { Text, Paragraph } = Typography;

/**
 * CommentSection Component - Component bình luận dùng chung cho Task và Project
 * Reusable comment section component for Task and Project discussions
 *
 * === TÍCH HỢP @MENTION ===
 * - Sử dụng useMentionSuggestions hook để fetch member list
 * - Sử dụng MentionAutoComplete component cho TextArea với autocomplete
 * - Khi user gõ '@' → hiện dropdown gợi ý members
 * - Chọn member → insert @email vào content
 * - Backend parse @email và gửi notification
 * 
 * 1. ProjectInteractionController:
 *    - Load comments: GET /api/v1/projects/tasks/{taskId}/comments
 *                     GET /api/v1/projects/{projectId}/comments
 *
 * 2. SỬA COMMENT:
 *    - API: PUT /api/v1/comments (CommentController.editComment)
 *    - Backend: CommentService.editComment() → status = UPDATED (2)
 *    - Chỉ chủ comment mới sửa được (isOwner check)
 *
 * 3. Response bây giờ là Page<CommentPageResponse>:
 *    { content: [...], totalElements, totalPages, number, size }
 *
 * 4. CommentPageResponse fields (từ CommentPageResponse.java):
 *    id, content, status (1=POSTED, 2=UPDATED, 3=DELETED),
 *    is_deleted (boolean), parent_comment_id,
 *    task_id, project_id, doc_id,
 *    user_id, user_email, user_full_name,
 *    created_at, updated_at 
 *
 * === MAPPING BACKEND APIs ===
 *
 * Load task comments:
 *   GET /api/v1/projects/tasks/{taskId}/comments?page=0&size=20&sort=createdAt,desc
 *   → ProjectInteractionController.getTaskComments()
 *   → CommentService.getTaskComments(taskId, pageable)
 *   → CommentRepository.findByTaskIdOrderByCreatedAtDesc(taskId, pageable)
 *
 * Load project comments:
 *   GET /api/v1/projects/{projectId}/comments?page=0&size=20&sort=createdAt,desc
 *   → ProjectInteractionController.getProjectComments()
 *   → CommentService.getProjectComments(projectId, pageable)
 *   → CommentRepository.findByProjectIdOrderByCreatedAtDesc(projectId, pageable)
 *
 * Add task comment:
 *   POST /api/v1/projects/tasks/{taskId}/comments
 *   → CommentService.addComment(request) [CASE 2]
 *   → notifyTaskAssignee()
 *
 * Add project comment:
 *   POST /api/v1/projects/{projectId}/comments
 *   → CommentService.addComment(request) [CASE 3]
 *   → notifyProjectMembersWithSettings()
 *
 * Edit comment:
 *   PUT /api/v1/comments
 *   → CommentController.editComment()
 *   → CommentService.editComment(request) → status = UPDATED (2)
 *
 * Delete comment (soft delete):
 *   DELETE /api/v1/projects/comments/{commentId}
 *   → CommentService.deleteComment() → status = DELETED (3)
 * 
 * Get mention suggestions:
 *   GET /api/v1/projects/{projectId}/members/mention-suggestions
 *   → ProjectController.getMentionSuggestions()
 *   → MentionService.getMentionSuggestions(projectId)
 *
 * === NOTIFICATION LOGIC (Backend tự xử lý) ===
 * - Comment vào Task: Notify assignee (nếu khác người comment)
 * - Comment vào Project: Notify theo cài đặt cá nhân (ALL / MENTION_ONLY / NONE)
 * - Hỗ trợ @mention: @email trong content → extract & notify
 * 
 * === DEEP LINK SCROLL + HIGHLIGHT ===
 * - Props mới: initialCommentId, onCommentScrolled
 * - Khi nhận initialCommentId:
 *   1. Tìm comment trong danh sách (có thể cần load page khác)
 *   2. Scroll đến comment đó
 *   3. Highlight comment trong 3 giây
 *   4. Gọi onCommentScrolled() để clear state parent
 *
 * @param {Object} props
 * @param {number} props.projectId - ID dự án (bắt buộc cho cả task và project comments)
 * @param {number} [props.taskId] - ID task (null nếu là comment dự án)
 * @param {boolean} props.disabled - Vô hiệu hóa bình luận (dự án không ACTIVE)
 * @param {number} [props.initialCommentId] - Comment ID để scroll đến (từ deep link)
 * @param {Function} [props.onCommentScrolled] - Callback sau khi đã scroll xong
 */
const CommentSection = ({
  projectId,
  taskId,
  disabled = false,
  initialCommentId = null,
  onCommentScrolled = null,
}) => {
  // ============================================================
  // REFS CHO SCROLL + HIGHLIGHT
  // ============================================================

  /**
   * Ref map: commentId -> DOM element
   * Map để lưu ref của từng comment item
   *
   * Dùng để scroll đến comment cụ thể khi có deep link
   */
  const commentRefsMap = useRef({});

  /**
   * Ref để track đã xử lý scroll chưa (tránh re-scroll)
   */
  const scrollProcessedRef = useRef(false);

  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Danh sách comments (flat từ API) - Comments list */
  const [comments, setComments] = useState([]);

  /** Loading khi lấy comments - Loading state */
  const [loading, setLoading] = useState(false);

  /** Nội dung comment mới - New comment content */
  const [newComment, setNewComment] = useState('');

  /** Đang gửi comment - Submitting comment */
  const [submitting, setSubmitting] = useState(false);

  /** ID comment đang reply (null nếu không reply) - Replying to comment ID */
  const [replyingTo, setReplyingTo] = useState(null);

  /** Nội dung reply - Reply content */
  const [replyContent, setReplyContent] = useState('');

  /** ID comment đang sửa (null nếu không sửa) - Editing comment ID */
  const [editingId, setEditingId] = useState(null);

  /** Nội dung đang sửa - Editing content */
  const [editContent, setEditContent] = useState('');

  /** Đang lưu sửa - Saving edit */
  const [savingEdit, setSavingEdit] = useState(false);

  /** Phân trang: trang hiện tại (0-based cho API) - Current page (0-based) */
  const [currentPage, setCurrentPage] = useState(0);

  /** Phân trang: tổng số elements - Total elements */
  const [totalElements, setTotalElements] = useState(0);

  /** Số bình luận mỗi trang - Page size */
  const PAGE_SIZE = 20;

  /** Auth context - lấy thông tin user hiện tại / Get current user info */
  const { user } = useAuth();

  /**
   * === BỔ SUNG MỚI ===
   * ID comment đang được highlight (sau khi scroll)
   *
   * Dùng để apply CSS highlight animation
   */
  const [highlightedCommentId, setHighlightedCommentId] = useState(null);

  // ============================================================
  // @MENTION HOOK INTEGRATION
  // ============================================================

  /**
   * Hook useMentionSuggestions để quản lý danh sách members cho @mention
   * useMentionSuggestions hook to manage member list for @mention
   *
   * Flow:
   * 1. Component mount → hook fetch members từ API
   * 2. API: GET /api/v1/projects/{projectId}/members/mention-suggestions
   * 3. Response được cache ở Backend Redis (TTL 5 phút)
   * 4. Hook cache locally trong React state (suggestions)
   * 5. Khi user gõ @abc → filterSuggestions('abc') → filter từ local cache
   *
   * Edge Cases Handled by Hook:
   * - projectId undefined/null → suggestions = []
   * - API error 403 → error message "Không có quyền..."
   * - API error 404 → error message "Dự án không tồn tại"
   * - Empty project → isEmpty = true
   */
  const {
    suggestions, // Danh sách đầy đủ members / Full member list
    filteredSuggestions, // Danh sách sau filter / Filtered list
    loading: mentionLoading, // Đang fetch từ API / Loading from API
    error: mentionError, // Lỗi fetch / Fetch error
    isEmpty: mentionIsEmpty, // Project không có member / No members
    filterSuggestions, // Filter function
    resetFilter, // Reset filter function
    fetchSuggestions, // Manual refetch
  } = useMentionSuggestions(projectId);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách comments từ API (ProjectInteractionController)
   * Fetch comments list from API (ProjectInteractionController)
   *
   * Gọi:
   * - Task: GET /api/v1/projects/tasks/{taskId}/comments
   * - Project: GET /api/v1/projects/{projectId}/comments
   *
   * Response format: Spring Boot Page<CommentPageResponse>
   * { content: [...], totalElements, totalPages, number, size }
   */
  const loadComments = useCallback(async () => {
    if (!projectId && !taskId) return;

    setLoading(true);
    try {
      const params = {
        page: currentPage,
        size: PAGE_SIZE,
        sort: 'createdAt,desc',
      };

      let response;

      if (taskId) {
        // Load task-level comments
        // API: GET /api/v1/projects/tasks/{taskId}/comments
        // Backend: CommentService.getTaskComments(taskId, pageable)
        response = await projectInteractionApi.getTaskComments(taskId, params);
      } else if (projectId) {
        // Load project-level comments (thảo luận chung)
        // API: GET /api/v1/projects/{projectId}/comments
        // Backend: CommentService.getProjectComments(projectId, pageable)
        response = await projectInteractionApi.getProjectComments(
          projectId,
          params
        );
      }

      /**
       * Response là Spring Boot Page object:
       * {
       *   content: [CommentPageResponse, ...],
       *   totalElements: number,
       *   totalPages: number,
       *   number: number (current page, 0-based),
       *   size: number (page size)
       * }
       *
       * CommentPageResponse fields:
       * id, content, status (1=POSTED, 2=UPDATED, 3=DELETED),
       * is_deleted, parent_comment_id, task_id, project_id, doc_id,
       * user_id, user_email, user_full_name, created_at, updated_at
       */
      const pageData = response?.data;
      if (pageData?.content) {
        setComments(pageData.content);
        setTotalElements(pageData.totalElements || 0);
      } else if (Array.isArray(pageData)) {
        // Fallback nếu backend trả về array thay vì Page
        // Fallback if backend returns array instead of Page
        setComments(pageData);
        setTotalElements(pageData.length);
      } else {
        setComments([]);
        setTotalElements(0);
      }

      console.debug(
        `[CommentSection] Loaded ${pageData.content?.length || 0} comments, total: ${pageData.totalElements}`
      );
    } catch (error) {
      console.error('[CommentSection] Load comments error:', error);
      message.error('Không thể tải danh sách bình luận.');
      setComments([]);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [projectId, taskId, currentPage]);

  /**
   * Load comments khi mount hoặc khi context/page thay đổi
   * Load comments on mount or when context/page changes
   */
  useEffect(() => {
    loadComments();
  }, [loadComments]);

  // ============================================================
  // DEEP LINK: SCROLL + HIGHLIGHT LOGIC
  // ============================================================

  /**
   * Effect: Xử lý scroll đến comment cụ thể khi có initialCommentId
   *
   * ===== FLOW =====
   * 1. Khi initialCommentId được set (từ URL deep link)
   * 2. Đợi comments load xong (loading = false)
   * 3. Tìm comment trong danh sách
   * 4. Nếu tìm thấy:
   *    - Scroll đến comment đó (smooth)
   *    - Highlight comment trong 3 giây
   *    - Gọi onCommentScrolled() callback
   * 5. Nếu không tìm thấy:
   *    - Có thể comment ở trang khác → hiện message
   *    - Hoặc comment đã bị xóa
   *
   * ===== EDGE CASES =====
   * - Comment ở trang khác: Hiện message hướng dẫn user (phức tạp hơn nếu auto-navigate)
   * - Comment đã xóa: Hiện message thông báo
   * - Multiple triggers: Dùng scrollProcessedRef để tránh re-scroll
   */
  useEffect(() => {
    // Guard: Không có initialCommentId hoặc đã xử lý rồi
    if (!initialCommentId || scrollProcessedRef.current) {
      return;
    }

    // Guard: Đang loading comments
    if (loading) {
      return;
    }

    // Guard: Chưa có comments (có thể do error hoặc empty)
    if (comments.length === 0) {
      console.debug(
        '[CommentSection] No comments loaded yet, waiting for initialCommentId:',
        initialCommentId
      );
      return;
    }

    // === STEP 1: Tìm comment trong danh sách hiện tại ===
    // Tìm cả top-level và replies
    const targetComment = comments.find((c) => c.id === initialCommentId);

    if (targetComment) {
      // === STEP 2: Scroll đến comment ===
      console.debug(
        '[CommentSection] Found target comment, scrolling to:',
        initialCommentId
      );

      // Đợi DOM render xong (trong trường hợp comments vừa load)
      setTimeout(() => {
        const commentElement = commentRefsMap.current[initialCommentId];

        if (commentElement) {
          // Scroll vào view với behavior smooth
          commentElement.scrollIntoView({
            behavior: 'smooth',
            block: 'center', // Đặt comment ở giữa màn hình / Center the comment
          });

          // === STEP 3: Highlight comment ===
          setHighlightedCommentId(initialCommentId);

          // Tắt highlight sau 3 giây
          setTimeout(() => {
            setHighlightedCommentId(null);
          }, 3000);

          // === STEP 4: Mark as processed ===
          scrollProcessedRef.current = true;

          // === STEP 5: Notify parent ===
          // Delay callback để đảm bảo scroll animation hoàn thành
          setTimeout(() => {
            onCommentScrolled?.();
            console.debug(
              '[CommentSection] Scroll completed, notified parent for commentId:',
              initialCommentId
            );
          }, 500);
        } else {
          console.warn(
            '[CommentSection] Comment element not found in DOM:',
            initialCommentId
          );
        }
      }, 300); // Delay để DOM render
    } else {
      // === Comment không tìm thấy trong page hiện tại ===
      console.debug(
        '[CommentSection] Target comment not found in current page:',
        initialCommentId
      );

      // Hiện message hướng dẫn user
      message.info(
        'Bình luận bạn tìm có thể ở trang khác hoặc đã bị xóa.',
        4
      );

      // Mark as processed để không retry liên tục
      scrollProcessedRef.current = true;

      // Notify parent
      onCommentScrolled?.();
    }
  }, [initialCommentId, loading, comments, onCommentScrolled]);

  /**
   * Effect: Reset scroll processed flag khi initialCommentId thay đổi
   *
   * Điều này cho phép scroll lại nếu user navigate đến comment khác
   */
  useEffect(() => {
    if (!initialCommentId) {
      scrollProcessedRef.current = false;
    }
  }, [initialCommentId]);

  /**
   * Helper: Gán ref cho comment item
   *
   * @param {number} commentId - ID của comment
   * @param {HTMLElement} element - DOM element
   */
  const setCommentRef = useCallback((commentId, element) => {
    if (element) {
      commentRefsMap.current[commentId] = element;
    } else {
      delete commentRefsMap.current[commentId];
    }
  }, []);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Gửi comment mới (top-level, không phải reply)
   * Submit new comment (top-level, not a reply)
   *
   * API (tùy context):
   * - Task: POST /api/v1/projects/tasks/{taskId}/comments
   *   → CommentService.addComment() [CASE 2: taskId]
   *   → notifyTaskAssignee() → assignee nhận thông báo
   *
   * - Project: POST /api/v1/projects/{projectId}/comments
   *   → CommentService.addComment() [CASE 3: projectId]
   *   → notifyProjectMembersWithSettings() → theo cài đặt ALL/MENTION_ONLY/NONE
   *
   * Body: { content: String }
   * 
   * @mention Processing (Backend):
   * - CommentService.extractMentionedUsers(content) → parse @email
   * - Gửi notification cho users được mention 
   * 
   */
  const handleSubmitComment = async () => {
    const trimmed = newComment.trim();
    if (!trimmed) {
      message.warning('Vui lòng nhập nội dung bình luận!');
      return;
    }

    setSubmitting(true);
    try {
      const commentData = { content: trimmed };

      if (taskId) {
        await projectInteractionApi.addTaskComment(taskId, commentData);
      } else if (projectId) {
        await projectInteractionApi.addProjectComment(projectId, commentData);
      }

      message.success('Đã gửi bình luận!');
      setNewComment('');
      // Quay về trang đầu để thấy comment mới nhất
      // Go back to first page to see newest comment
      setCurrentPage(0);
      loadComments();
    } catch (error) {
      console.error('[CommentSection] Submit comment error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể gửi bình luận.';
      message.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * Gửi reply cho một comment
   * Submit reply to a comment
   *
   * API: Cùng endpoint, nhưng thêm parentCommentId trong body
   * API: Same endpoint, but with parentCommentId in body
   *
   * Body: { content, parentCommentId: Long }
   *
   * Backend CommentService.addComment():
   * - Tìm parent comment bằng ID → set comment.parentComment = parent
   * - Notification vẫn hoạt động như bình thường
   *
   * @param {number} parentCommentId - ID comment cha
   */
  const handleSubmitReply = async (parentCommentId) => {
    const trimmed = replyContent.trim();
    if (!trimmed) {
      message.warning('Vui lòng nhập nội dung trả lời!');
      return;
    }

    setSubmitting(true);
    try {
      const replyData = {
        content: trimmed,
        parentCommentId: parentCommentId,
      };

      if (taskId) {
        await projectInteractionApi.addTaskComment(taskId, replyData);
      } else if (projectId) {
        await projectInteractionApi.addProjectComment(projectId, replyData);
      }

      message.success('Đã gửi trả lời!');
      setReplyContent('');
      setReplyingTo(null);
      loadComments();
    } catch (error) {
      console.error('[CommentSection] Submit reply error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể gửi trả lời.';
      message.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * Bắt đầu chế độ sửa comment - Start editing a comment
   *
   * Chỉ chủ comment mới thấy nút "Sửa" (check canEditComment)
   * Only comment owner sees "Edit" button (check canEditComment)
   *
   * @param {Object} comment - CommentPageResponse object
   */
  const handleStartEdit = (comment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
    // Tắt reply nếu đang mở
    // Close reply if open
    setReplyingTo(null);
    setReplyContent('');
  };

  /**
   * Hủy sửa comment - Cancel editing
   */
  const handleCancelEdit = () => {
    setEditingId(null);
    setEditContent('');
  };

  /**
   * Lưu comment đã sửa - Save edited comment
   *
   * API: PUT /api/v1/comments
   * Backend: CommentController.editComment()
   *   → CommentService.editComment(request)
   *
   * CommentService.editComment() logic:
   * 1. Lấy email hiện tại → userId
   * 2. Tìm comment by ID
   * 3. Check isOwner: comment.user.id == userId → nếu không throw ACCESS_DENIED
   * 4. Set content mới, updatedAt = now(), status = UPDATED (2)
   * 5. commentRepository.merge(comment)
   *
   * Body: CommentRequest { id: Long, content: String }
   *
   * @param {number} commentId - ID comment cần sửa
   */
  const handleSaveEdit = async (commentId) => {
    const trimmed = editContent.trim();
    if (!trimmed) {
      message.warning('Nội dung bình luận không được để trống!');
      return;
    }

    setSavingEdit(true);
    try {
      await projectInteractionApi.editComment({
        id: commentId,
        content: trimmed,
      });

      message.success('Đã cập nhật bình luận!');
      setEditingId(null);
      setEditContent('');
      loadComments();
    } catch (error) {
      console.error('[CommentSection] Edit comment error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể sửa bình luận.';
      message.error(errorMsg);
    } finally {
      setSavingEdit(false);
    }
  };

  /**
   * Xóa comment (soft delete)
   * Delete comment (soft delete)
   *
   * API: DELETE /api/v1/projects/comments/{commentId}
   * Backend: CommentService.deleteComment()
   * - Check isOwner || isLeader → else throw ACCESS_DENIED
   * - Set status = DELETED (3), updatedAt = now()
   * - commentRepository.merge(comment)
   *
   * @param {number} commentId - ID bình luận cần xóa
   */
  const handleDeleteComment = async (commentId) => {
    try {
      await projectInteractionApi.deleteComment(commentId);
      message.success('Đã xóa bình luận!');
      loadComments();
    } catch (error) {
      console.error('[CommentSection] Delete comment error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể xóa bình luận.';
      message.error(errorMsg);
    }
  };

  // ============================================================
  // HELPER: Kiểm tra quyền xóa comment
  // HELPER: Check delete permission
  // ============================================================

  /**
   * Kiểm tra user hiện tại có phải chủ comment không
   * Check if current user is the comment owner
   *
   * Dùng để hiện nút "Sửa" và "Xóa" trên UI
   * Used to show "Edit" and "Delete" buttons on UI
   *
   * So sánh bằng user_id (chính xác nhất) hoặc fallback sang email
   * Compare by user_id (most accurate) or fallback to email
   *
   * @param {Object} comment - CommentPageResponse
   * @returns {boolean}
   */
  const isCommentOwner = (comment) => {
    if (!user) return false;
    const currentUserId = user.id;
    const currentUserEmail = user.email;
    return (
      comment.user_id === currentUserId ||
      comment.user_email === currentUserEmail
    );
  };

  /**
   * Kiểm tra có quyền sửa comment không
   * Check if can edit comment
   *
   * Nghiệp vụ: Chỉ chủ comment + comment chưa DELETED mới sửa được
   * Business: Only owner + non-DELETED comment can be edited
   *
   * Backend CommentService.editComment() chỉ check isOwner
   * KHÔNG check isLeader (khác với delete)
   *
   * @param {Object} comment - CommentPageResponse
   * @returns {boolean}
   */
  const canEditComment = (comment) => {
    if (disabled) return false;
    if (comment.is_deleted) return false;
    return isCommentOwner(comment);
  };

  /**
   * Kiểm tra có quyền xóa comment không
   * Check if can delete comment
   *
   * Nghiệp vụ: Chủ comment HOẶC Leader dự án mới xóa được
   * Business: Comment owner OR project leader can delete
   *
   * Ở FE ta chỉ check sơ bộ (chủ comment), backend sẽ verify đầy đủ
   * On FE we only do preliminary check (owner), backend does full verify
   *
   * @param {Object} comment - CommentPageResponse
   * @returns {boolean}
   */
  const canDeleteComment = (comment) => {
    if (disabled) return false;
    if (comment.is_deleted) return false;
    // Hiện nút cho chủ comment; leader sẽ được backend cho phép dù FE không detect
    // Show button for owner; leader is allowed by backend even if FE doesn't detect
    return isCommentOwner(comment);
  };

  // ============================================================
  // HELPER: Tách danh sách comments thành tree (parent-children)
  // HELPER: Build comment tree (parent-children)
  // ============================================================

  /**
   * Tổ chức comments thành dạng tree: top-level + replies
   * Organize comments into tree structure: top-level + replies
   *
   * CommentPageResponse.parent_comment_id:
   * - null → top-level comment
   * - Long → reply to parent comment
   *
   * Lưu ý: API trả về theo createdAt DESC → top-level mới nhất trước
   * Note: API returns by createdAt DESC → newest top-level first
   */
  const buildCommentTree = () => {
    const topLevel = comments.filter(
      (c) => !c.parent_comment_id
    );
    const replies = comments.filter(
      (c) => c.parent_comment_id
    );

    // Group replies theo parent - Group replies by parent
    const replyMap = {};
    replies.forEach((reply) => {
      const parentId = reply.parent_comment_id;
      if (!replyMap[parentId]) {
        replyMap[parentId] = [];
      }
      replyMap[parentId].push(reply);
    });

    return { topLevel, replyMap };
  };

  const { topLevel, replyMap } = buildCommentTree();

  // ============================================================
  // RENDER: Phân trang
  // RENDER: Pagination
  // ============================================================

  /**
   * Xử lý đổi trang - Handle page change
   * Ant Pagination 1-based → API 0-based
   */
  const handlePageChange = (page) => {
    setCurrentPage(page - 1);
  };

  // ============================================================
  // RENDER: Một comment item
  // RENDER: Single comment item
  // ============================================================

  /**
   * Render một comment item (có thể là top-level hoặc reply)
   * Render a single comment item (can be top-level or reply)
   *
   * Xử lý 3 trạng thái:
   * 1. POSTED (1): Hiển thị bình thường
   * 2. UPDATED (2): Hiển thị bình thường + badge "đã sửa"
   * 3. DELETED (3): Hiển thị placeholder "_Bình luận đã bị xóa_"
   *
   * Handles 3 states:
   * 1. POSTED (1): Normal display
   * 2. UPDATED (2): Normal display + "edited" badge
   * 3. DELETED (3): Shows placeholder "_Comment has been deleted_"
   *
   * @param {Object} comment - CommentPageResponse
   * @param {boolean} isReply - Có phải reply không
   */
  const renderCommentItem = (comment, isReply = false) => {
    const commentReplies = replyMap[comment.id] || [];
    const isReplying = replyingTo === comment.id;
    const isEditing = editingId === comment.id;

    /**
     * Kiểm tra comment có đang được highlight không
     */
    const isHighlighted = highlightedCommentId === comment.id;

    /**
     * Lấy chữ cái đầu cho Avatar
     * Get first letter for Avatar
     */
    const getAvatarLetter = () => {
      const name = comment.user_full_name || comment.user_email || 'U';
      return name.charAt(0).toUpperCase();
    };

    /**
     * Format thời gian tạo - Format created time
     */
    const formatTime = (dateStr) => {
      if (!dateStr) return '';
      return dayjs(dateStr).fromNow();
    };

    /**
     * Render nội dung comment với @mention highlighting
     *
     * Hỗ trợ 2 loại patterns:
     * 1. @email@domain.com → highlight màu xanh
     * 2. @all (case insensitive) → highlight màu cam với icon team
     *
     * @param {string} content - Nội dung comment
     * @returns {JSX.Element[]} Array các phần tử đã được render
     */
    const renderContentWithMentions = (content) => {
      if (!content) return null;

      // === COMBINED PATTERN ===
      // Pattern 1: @all (case insensitive, phải đứng riêng - không phải phần của email)
      // Pattern 2: @email@domain.com
      //
      // Sử dụng combined regex với named groups hoặc sequential matching

      // Regex cho @all: phải có boundary (đầu string, whitespace, hoặc không phải word char)
      const allMentionPattern = /(?<=^|\s)@all(?=\s|$|[.,!?;:])/gi;

      // Regex cho @email
      const emailMentionPattern = /@([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;

      // === STEP 1: Collect all matches with positions ===
      const matches = [];

      // Find @all matches
      let match;

      while ((match = allMentionPattern.exec(content)) !== null) {
        matches.push({
          type: 'all',
          text: match[0], // "@all", "@ALL", etc.
          start: match.index,
          end: match.index + match[0].length,
        });
      }

      // Find @email matches
      while ((match = emailMentionPattern.exec(content)) !== null) {
        // Kiểm tra xem match này có overlap với @all match không
        const email = match[1];
        const fullMatch = match[0]; // "@email@domain.com"
        const start = match.index;
        const end = match.index + fullMatch.length;

        // Chỉ thêm nếu không overlap với @all
        const overlaps = matches.some(
          (m) =>
            m.type === 'all' &&
            ((start >= m.start && start < m.end) ||
              (end > m.start && end <= m.end))
        );

        if (!overlaps) {
          matches.push({
            type: 'email',
            text: fullMatch,
            email: email,
            start: start,
            end: end,
          });
        }
      }

      // Nếu không có matches, trả về content gốc
      if (matches.length === 0) {
        return content;
      }

      // Sort matches theo vị trí (ascending)
      matches.sort((a, b) => a.start - b.start);

      // === STEP 2: Build result array ===
      const parts = [];
      let lastIndex = 0;

      matches.forEach((m, idx) => {
        // Text trước match
        if (m.start > lastIndex) {
          parts.push(content.slice(lastIndex, m.start));
        }

        // Render match theo type
        if (m.type === 'all') {
          // === @ALL MENTION - ORANGE HIGHLIGHT với ICON ===
          parts.push(
            <Text
              key={`all-${idx}-${m.start}`}
              style={{
                color: '#fa8c16', // Orange color
                backgroundColor: '#fff7e6', // Light orange background
                padding: '0 6px',
                borderRadius: 4,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <TeamOutlined style={{ fontSize: 12 }} />
              @all
            </Text>
          );
        } else if (m.type === 'email') {
          // === EMAIL MENTION - BLUE HIGHLIGHT ===
          parts.push(
            <Text
              key={`email-${idx}-${m.start}`}
              style={{
                color: '#1890ff', // Blue color
                backgroundColor: '#e6f7ff', // Light blue background
                padding: '0 4px',
                borderRadius: 4,
                fontWeight: 500,
              }}
            >
              @{m.email}
            </Text>
          );
        }

        lastIndex = m.end;
      });

      // Text sau match cuối cùng
      if (lastIndex < content.length) {
        parts.push(content.slice(lastIndex));
      }

      return parts;
    };

    return (
      <div
        key={comment.id}
        /**
         * === ref callback để track DOM element ===
         */
        ref={(el) => setCommentRef(comment.id, el)}
        /**
         * === data attribute cho debugging ===
         */
        data-comment-id={comment.id}
        style={{
          marginLeft: isReply ? 40 : 0,
          marginBottom: 12,
          padding: '8px 12px',
          backgroundColor: isReply ? '#fafafa' : '#fff',
          borderRadius: 8,
          border: '1px solid #f0f0f0',
          /**
           * === Highlight style khi được scroll đến ===
           *
           * Dùng CSS transition để animate
           */
          ...(isHighlighted && {
            backgroundColor: '#fff7e6',
            borderColor: '#ffa940',
            boxShadow: '0 0 8px rgba(250, 140, 22, 0.4)',
            transition: 'all 0.3s ease-in-out',
          }),
        }}
        /**
         * === className cho CSS animation ===
         */
        className={isHighlighted ? 'comment-item-highlighted' : 'comment-item'}
      >
        {/* Header: Avatar + Name + Time */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <Avatar
            size={isReply ? 28 : 32}
            style={{ backgroundColor: '#1890ff', marginRight: 8 }}
          >
            {getAvatarLetter()}
          </Avatar>
          <div style={{ flex: 1 }}>
            <Text strong style={{ fontSize: isReply ? 12 : 13 }}>
              {comment.user_full_name || comment.user_email}
            </Text>
            <Text
              type="secondary"
              style={{ fontSize: 11, marginLeft: 8 }}
            >
              {formatTime(comment.created_at)}
            </Text>
            {/* Badge "đã sửa" nếu status = UPDATED (2) */}
            {comment.status === 2 && !comment.is_deleted && (
              <Text
                type="secondary"
                style={{ fontSize: 10, marginLeft: 8, fontStyle: 'italic' }}
              >
                (đã sửa)
              </Text>
            )}
          </div>

          {/* Action buttons */}
          {!comment.is_deleted && !isEditing && (
            <Space size="small">
              {/* Reply button */}
              {!disabled && (
                <Button
                  type="text"
                  size="small"
                  onClick={() => {
                    setReplyingTo(comment.id);
                    setEditingId(null);
                    setEditContent('');
                  }}
                  style={{ fontSize: 11, color: '#1890ff' }}
                >
                  Trả lời
                </Button>
              )}

              {/* Edit button - only for owner */}
              {canEditComment(comment) && (
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleStartEdit(comment)}
                  style={{ fontSize: 11 }}
                />
              )}

              {/* Delete button - only for owner/leader */}
              {canDeleteComment(comment) && (
                <Popconfirm
                  title="Xóa bình luận?"
                  description="Bình luận sẽ bị ẩn nhưng không xóa vĩnh viễn."
                  onConfirm={() => handleDeleteComment(comment.id)}
                  okText="Xóa"
                  cancelText="Hủy"
                >
                  <Button
                    type="text"
                    size="small"
                    icon={<DeleteOutlined />}
                    danger
                    style={{ fontSize: 11 }}
                  />
                </Popconfirm>
              )}
            </Space>
          )}
        </div>

        {/* Content */}
        {comment.is_deleted ? (
          // Deleted comment placeholder
          <Text
            type="secondary"
            italic
            style={{ fontSize: 12 }}
          >
            Bình luận đã bị xóa.
          </Text>
        ) : isEditing ? (
          // Edit mode with MentionAutoComplete
          <div>
            <MentionAutoComplete
              value={editContent}
              onChange={setEditContent}
              suggestions={suggestions}
              filteredSuggestions={filteredSuggestions}
              onFilter={filterSuggestions}
              onResetFilter={resetFilter}
              loading={mentionLoading}
              isEmpty={mentionIsEmpty}
              error={mentionError}
              placeholder="Chỉnh sửa bình luận..."
              rows={2}
              maxLength={1000}
              showCount
              autoFocus
            />
            <Space style={{ marginTop: 8 }}>
              <Button
                type="primary"
                size="small"
                icon={<CheckOutlined />}
                onClick={() => handleSaveEdit(comment.id)}
                loading={savingEdit}
                disabled={!editContent.trim()}
              >
                Lưu
              </Button>
              <Button
                size="small"
                icon={<CloseOutlined />}
                onClick={handleCancelEdit}
              >
                Hủy
              </Button>
            </Space>
          </div>
        ) : (
          // Normal content with @mention highlighting
          <Paragraph
            style={{
              margin: 0,
              fontSize: 13,
              whiteSpace: 'pre-wrap',
            }}
          >
            {renderContentWithMentions(comment.content)}
          </Paragraph>
        )}

        {/* Reply form with MentionAutoComplete */}
        {isReplying && !disabled && (
          <div
            style={{
              marginTop: 12,
              padding: '8px',
              backgroundColor: '#f5f5f5',
              borderRadius: 6,
            }}
          >
            <MentionAutoComplete
              value={replyContent}
              onChange={setReplyContent}
              suggestions={suggestions}
              filteredSuggestions={filteredSuggestions}
              onFilter={filterSuggestions}
              onResetFilter={resetFilter}
              loading={mentionLoading}
              isEmpty={mentionIsEmpty}
              error={mentionError}
              placeholder={`Trả lời ${comment.user_full_name || comment.user_email}... (Gõ @ để tag)`}
              rows={2}
              maxLength={500}
              showCount
              autoFocus
            />
            <Space style={{ marginTop: 8 }}>
              <Button
                type="primary"
                size="small"
                icon={<SendOutlined />}
                onClick={() => handleSubmitReply(comment.id)}
                loading={submitting}
                disabled={!replyContent.trim()}
              >
                Gửi
              </Button>
              <Button
                size="small"
                onClick={() => {
                  setReplyingTo(null);
                  setReplyContent('');
                }}
              >
                Hủy
              </Button>
            </Space>
          </div>
        )}

        {/* Render nested replies */}
        {commentReplies.length > 0 && (
          <div style={{ marginTop: 8 }}>
            {commentReplies.map((reply) => renderCommentItem(reply, true))}
          </div>
        )}
      </div>
    );
  };

  // ============================================================
  // MAIN RENDER
  // ============================================================

  return (
    <Card
      title={
        <Space>
          <CommentOutlined />
          <span>{taskId ? 'Bình luận công việc' : 'Thảo luận dự án'}</span>
          <Badge
            count={totalElements}
            showZero
            style={{ backgroundColor: '#1890ff' }}
          />
        </Space>
      }
      extra={
        <Space>
          {/* Reload mention suggestions nếu bị lỗi */}
          {mentionError && (
            <Button
              size="small"
              onClick={fetchSuggestions}
              loading={mentionLoading}
            >
              Tải lại @mention
            </Button>
          )}
          <Button
            icon={<ReloadOutlined />}
            size="small"
            onClick={loadComments}
            loading={loading}
          >
            Tải lại
          </Button>
        </Space>
      }
      size="small"
      bodyStyle={{ padding: '12px 16px' }}
    >
      {/* ============================================================ */}
      {/* Form viết comment mới - New comment form                     */}
      {/* ============================================================ */}
      {!disabled ? (
        <div style={{ marginBottom: 16 }}>
          <MentionAutoComplete
            value={newComment}
            onChange={setNewComment}
            suggestions={suggestions}
            filteredSuggestions={filteredSuggestions}
            onFilter={filterSuggestions}
            onResetFilter={resetFilter}
            loading={mentionLoading}
            isEmpty={mentionIsEmpty}
            error={mentionError}
            placeholder={
              taskId
                ? 'Viết bình luận về công việc... (Gõ @ để tag thành viên)'
                : 'Viết bình luận thảo luận chung... (Gõ @ để tag thành viên)'
            }
            rows={3}
            maxLength={1000}
            showCount
          />
          <div style={{ marginTop: 22, textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSubmitComment}
              loading={submitting}
              disabled={!newComment.trim()}
            >
              Gửi bình luận
            </Button>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: '#fffbe6',
            border: '1px solid #ffe58f',
            borderRadius: 6,
            marginBottom: 16,
          }}
        >
          <Text type="secondary">
            Dự án không ở trạng thái ACTIVE. Không thể thêm bình luận mới.
          </Text>
        </div>
      )}

      <Divider style={{ margin: '8px 0 12px' }} />

      {/* ============================================================ */}
      {/* Danh sách comments - Comments list                           */}
      {/* ============================================================ */}
      <Spin spinning={loading}>
        {topLevel.length > 0 ? (
          <div>
            {topLevel.map((comment) => renderCommentItem(comment, false))}
          </div>
        ) : (
          <Empty
            description="Chưa có bình luận nào"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        )}
      </Spin>

      {/* ============================================================ */}
      {/* Phân trang - Pagination                                      */}
      {/* ============================================================ */}
      {totalElements > PAGE_SIZE && (
        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <Pagination
            current={currentPage + 1}
            total={totalElements}
            pageSize={PAGE_SIZE}
            onChange={handlePageChange}
            showTotal={(tot, range) =>
              `${range[0]}-${range[1]} / ${tot} bình luận`
            }
            size="small"
            showSizeChanger={false}
          />
        </div>
      )}

      {/* ============================================================ */}
      {/* CSS cho highlight animation                                  */}
      {/* ============================================================ */}
      <style>{`
        /* Highlight animation khi scroll đến comment */
        .comment-item-highlighted {
          animation: commentHighlightPulse 0.5s ease-in-out 3;
        }

        @keyframes commentHighlightPulse {
          0% {
            box-shadow: 0 0 8px rgba(250, 140, 22, 0.4);
          }
          50% {
            box-shadow: 0 0 16px rgba(250, 140, 22, 0.8);
          }
          100% {
            box-shadow: 0 0 8px rgba(250, 140, 22, 0.4);
          }
        }

        /* Transition cho normal state */
        .comment-item {
          transition: background-color 0.3s ease, 
                      border-color 0.3s ease, 
                      box-shadow 0.3s ease;
        }
      `}</style>
    </Card>
  );
};

export default CommentSection;