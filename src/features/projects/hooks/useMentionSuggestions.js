import { useState, useEffect, useCallback, useRef } from 'react';
import projectMemberApi from '../api/projectMemberApi';

/**
 * Custom Hook để quản lý @mention suggestions
 * Custom Hook for managing @mention suggestions
 *
 * Features:
 * - Fetch member list từ API (có cache ở Backend Redis)
 * - Local cache trong React state để instant filtering
 * - Filter suggestions theo query (email hoặc tên)
 * - Handle loading, error, empty states
 *
 * Flow:
 * 1. Component mount → fetchSuggestions()
 * 2. API call: GET /api/v1/projects/{projectId}/members/mention-suggestions
 * 3. Cache response trong local state (suggestions)
 * 4. Khi user gõ @abc → filterSuggestions('abc') → filter từ local cache
 *
 * @param {number} projectId - ID dự án
 * @returns {Object} Hook state và methods
 */
const useMentionSuggestions = (projectId) => {
  // ============================================================
  // STATE
  // ============================================================

  /**
   * Danh sách tất cả members (cache từ API)
   * All members list (cached from API)
   * Structure: MentionSuggestionResponse[]
   */
  const [suggestions, setSuggestions] = useState([]);

  /**
   * Danh sách members sau khi filter theo query
   * Filtered members list based on query
   */
  const [filteredSuggestions, setFilteredSuggestions] = useState([]);

  /**
   * Loading state khi đang fetch từ API
   * Loading state while fetching from API
   */
  const [loading, setLoading] = useState(false);

  /**
   * Error message nếu fetch thất bại
   * Error message if fetch fails
   */
  const [error, setError] = useState(null);

  /**
   * Flag đánh dấu đã fetch lần đầu chưa
   * Flag indicating if initial fetch completed
   */
  const [initialized, setInitialized] = useState(false);

  /**
   * Ref để track projectId thay đổi (tránh stale closure)
   * Ref to track projectId changes (avoid stale closure)
   */
  const projectIdRef = useRef(projectId);

  // ============================================================
  // FETCH SUGGESTIONS FROM API
  // ============================================================

  /**
   * Fetch danh sách members từ API
   * Fetch members list from API
   *
   * API: GET /api/v1/projects/{projectId}/members/mention-suggestions
   * Backend: MentionService.getMentionSuggestions()
   *
   * Response đã được cache ở Redis (TTL 5 phút), nên gọi API này
   * sẽ rất nhanh nếu cache hit (< 50ms).
   *
   * Response is cached in Redis (TTL 5 mins), so API call is fast
   * if cache hit (< 50ms).
   */
  const fetchSuggestions = useCallback(async () => {
    if (!projectId) {
      setSuggestions([]);
      setFilteredSuggestions([]);
      setInitialized(true);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await projectMemberApi.getMentionSuggestions(projectId);

      /**
       * Response structure: { data: MentionSuggestionResponse[] }
       * MentionSuggestionResponse: {
       *   user_id: Long,
       *   email: String,
       *   full_name: String,
       *   role_name: String,
       *   avatar_url: String (nullable)
       * }
       */
      const data = response?.data || [];

      // Validate và normalize data
      // Validate and normalize data
      const normalizedData = data.map((item) => ({
        userId: item.user_id,
        email: item.email || '',
        fullName: item.full_name || item.email || 'Unknown',
        roleName: item.role_name || '',
        avatarUrl: item.avatar_url || null,
        // Thêm searchText để optimize filter
        // Add searchText for optimized filtering
        searchText: `${item.email || ''} ${item.full_name || ''}`.toLowerCase(),
      }));

      setSuggestions(normalizedData);
      setFilteredSuggestions(normalizedData);
      setInitialized(true);

      console.debug(
        `[useMentionSuggestions] Fetched ${normalizedData.length} members for project ${projectId}`
      );
    } catch (err) {
      console.error('[useMentionSuggestions] Fetch error:', err);

      // Phân loại lỗi để hiển thị message phù hợp
      // Categorize error for appropriate message display
      const errorMessage =
        err.response?.status === 403
          ? 'Bạn không có quyền truy cập danh sách thành viên.'
          : err.response?.status === 404
            ? 'Dự án không tồn tại.'
            : 'Không thể tải danh sách thành viên.';

      setError(errorMessage);
      setSuggestions([]);
      setFilteredSuggestions([]);
      setInitialized(true);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // ============================================================
  // FILTER SUGGESTIONS LOCALLY
  // ============================================================

  /**
   * Filter suggestions theo query string
   * Filter suggestions by query string
   *
   * Tìm kiếm trong email VÀ full_name (case-insensitive)
   * Search in email AND full_name (case-insensitive)
   *
   * Được gọi mỗi khi user thay đổi text sau @
   * Called whenever user changes text after @
   *
   * @param {string} query - Text sau @ (VD: gõ @abc thì query = 'abc')
   */
  const filterSuggestions = useCallback(
    (query) => {
      if (!query || query.trim() === '') {
        // Query rỗng → hiển thị tất cả
        // Empty query → show all
        setFilteredSuggestions(suggestions);
        return;
      }

      const lowerQuery = query.toLowerCase().trim();

      const filtered = suggestions.filter((item) =>
        item.searchText.includes(lowerQuery)
      );

      setFilteredSuggestions(filtered);

      console.debug(
        `[useMentionSuggestions] Filter query="${query}" → ${filtered.length}/${suggestions.length} results`
      );
    },
    [suggestions]
  );

  /**
   * Reset filter về danh sách đầy đủ
   * Reset filter to full list
   */
  const resetFilter = useCallback(() => {
    setFilteredSuggestions(suggestions);
  }, [suggestions]);

  // ============================================================
  // EFFECTS
  // ============================================================

  /**
   * Effect: Fetch suggestions khi projectId thay đổi
   * Effect: Fetch suggestions when projectId changes
   */
  useEffect(() => {
    // Chỉ fetch lại nếu projectId thực sự thay đổi
    // Only refetch if projectId actually changed
    if (projectIdRef.current !== projectId) {
      projectIdRef.current = projectId;
      setInitialized(false);
    }

    fetchSuggestions();
  }, [projectId, fetchSuggestions]);

  // ============================================================
  // RETURN
  // ============================================================

  return {
    // Data
    suggestions, // Danh sách đầy đủ (cache) / Full list (cached)
    filteredSuggestions, // Danh sách sau filter / Filtered list
    loading, // Đang fetch từ API / Fetching from API
    error, // Lỗi nếu có / Error if any
    initialized, // Đã fetch lần đầu chưa / First fetch completed

    // Methods
    fetchSuggestions, // Manual refetch
    filterSuggestions, // Filter by query
    resetFilter, // Reset to full list

    // Computed
    isEmpty: initialized && suggestions.length === 0 && !error, // Project không có member
    hasResults: filteredSuggestions.length > 0, // Có kết quả filter
  };
};

export default useMentionSuggestions;