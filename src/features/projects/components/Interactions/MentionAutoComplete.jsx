import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Input, Popover, List, Avatar, Typography, Spin, Empty, Tag } from 'antd';
import { UserOutlined, TeamOutlined, LoadingOutlined } from '@ant-design/icons';

const { TextArea } = Input;
const { Text } = Typography;

/**
 * ID đặc biệt cho @all option
 * 
 * Backend trả về userId = -1 cho @all option
 */
const ALL_MENTION_USER_ID = -1;

/**
 * MentionAutoComplete Component - TextArea với @mention autocomplete
 * TextArea with @mention autocomplete functionality
 *
 * Features:
 * 1. Detect khi user gõ @ → show dropdown suggestions
 * 2. Filter suggestions theo text sau @
 * 3. Keyboard navigation (↑↓ Enter Escape)
 * 4. Click để chọn suggestion
 * 5. Insert @email vào vị trí cursor
 * 6. Hiển thị @all option cho Leader/OrgManager (với style đặc biệt)
 *
 * Edge Cases Handled:
 * - User chưa load xong members → Show loading spinner
 * - Project không có member → Show "Không có thành viên"
 * - User gõ @ rồi xóa → Ẩn dropdown
 * - User gõ @abc nhưng không match → Show "Không tìm thấy"
 * - @all option: Insert "@all" thay vì email
 *
 * @param {Object} props
 * @param {string} props.value - Controlled value
 * @param {Function} props.onChange - Change handler: (newValue) => void
 * @param {Array} props.suggestions - Full list từ useMentionSuggestions (dùng khi query rỗng)
 * @param {Array} props.filteredSuggestions - Filtered list (dùng khi có query)
 * @param {Function} props.onFilter - Filter handler: (query) => void
 * @param {Function} props.onResetFilter - Reset filter handler
 * @param {boolean} props.loading - Loading state
 * @param {boolean} props.isEmpty - No members in project
 * @param {string} props.error - Error message
 * @param {string} props.placeholder - Placeholder text
 * @param {number} props.rows - Number of rows
 * @param {number} props.maxLength - Max character length
 * @param {boolean} props.showCount - Show character count
 * @param {boolean} props.disabled - Disabled state
 * @param {boolean} props.autoFocus - Auto focus on mount
 * @param {Object} props.style - Custom styles
 */
const MentionAutoComplete = ({
  value = '',
  onChange,
  suggestions = [],
  filteredSuggestions = [],
  onFilter,
  onResetFilter,
  loading = false,
  isEmpty = false,
  error = null,
  placeholder = 'Viết bình luận... (Gõ @ để tag thành viên)',
  rows = 3,
  maxLength = 1000,
  showCount = true,
  disabled = false,
  autoFocus = false,
  style = {},
}) => {
  // ============================================================
  // STATE
  // ============================================================

  /**
   * Hiển thị dropdown hay không
   */
  const [showDropdown, setShowDropdown] = useState(false);

  /**
   * Vị trí bắt đầu của @ trigger
   */
  const [mentionStart, setMentionStart] = useState(-1);

  /**
   * Query text sau @ (VD: @abc → query = 'abc')
   */
  const [mentionQuery, setMentionQuery] = useState('');

  /**
   * Index của suggestion đang được highlight (keyboard nav)
   */
  const [activeIndex, setActiveIndex] = useState(0);

  /**
   * Ref đến TextArea element
   */
  const textAreaRef = useRef(null);

  /**
   * Ref đến dropdown container (để handle click outside)
   */
  const dropdownRef = useRef(null);

  // ============================================================
  // HELPER FUNCTIONS
  // ============================================================

  /**
   * Kiểm tra một suggestion có phải là @all option không
   *
   * @all option được nhận diện bằng:
   * - userId === -1 (ALL_MENTION_USER_ID), HOẶC
   * - email === 'all'
   *
   * @param {Object} suggestion - MentionSuggestion object
   * @returns {boolean} true nếu là @all option
   */
  const isAllMentionOption = useCallback((suggestion) => {
    if (!suggestion) return false;
    return (
      suggestion.userId === ALL_MENTION_USER_ID ||
      suggestion.email === 'all'
    );
  }, []);

  // ============================================================
  // COMPUTED: Chọn danh sách hiển thị
  // ============================================================

  /**
   * Quyết định dùng suggestions (full) hay filteredSuggestions
   *
   * Logic:
   * - Nếu mentionQuery rỗng (user chỉ gõ '@') → dùng full suggestions
   * - Nếu có mentionQuery (user gõ '@abc') → dùng filteredSuggestions
   */
  const displaySuggestions = useMemo(() => {
    if (!mentionQuery || mentionQuery.trim() === '') {
      // User chỉ gõ '@' → hiện tất cả members
      return suggestions;
    }
    // User gõ '@abc' → hiện danh sách đã filter
    return filteredSuggestions;
  }, [mentionQuery, suggestions, filteredSuggestions]);

  // ============================================================
  // MENTION DETECTION LOGIC
  // ============================================================

  /**
   * Phát hiện @ trigger từ text và cursor position
   *
   * Logic:
   * 1. Tìm vị trí @ gần nhất trước cursor
   * 2. Kiểm tra @ có hợp lệ không (đầu dòng hoặc sau whitespace)
   * 3. Extract query text (text giữa @ và cursor)
   *
   * @param {string} text - Full text content
   * @param {number} cursorPos - Current cursor position
   * @returns {Object} { isTriggered, mentionStart, query }
   */
  const detectMention = useCallback((text, cursorPos) => {
    if (!text || cursorPos <= 0) {
      return { isTriggered: false, mentionStart: -1, query: '' };
    }

    // Lấy text từ đầu đến cursor
    const textBeforeCursor = text.slice(0, cursorPos);

    // Tìm vị trí @ cuối cùng trước cursor
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex === -1) {
      return { isTriggered: false, mentionStart: -1, query: '' };
    }

    // Kiểm tra @ có hợp lệ không:
    // - Đầu text, HOẶC
    // - Sau whitespace (space, newline, tab)
    const charBeforeAt = lastAtIndex > 0 ? text[lastAtIndex - 1] : null;
    const isValidTrigger =
      lastAtIndex === 0 || /\s/.test(charBeforeAt);

    if (!isValidTrigger) {
      return { isTriggered: false, mentionStart: -1, query: '' };
    }

    // Extract query (text giữa @ và cursor)
    const query = text.slice(lastAtIndex + 1, cursorPos);

    // Kiểm tra query không chứa whitespace (nếu có → mention đã kết thúc)
    if (/\s/.test(query)) {
      return { isTriggered: false, mentionStart: -1, query: '' };
    }

    return {
      isTriggered: true,
      mentionStart: lastAtIndex,
      query: query,
    };
  }, []);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Handle text change trong TextArea
   *
   * @param {Event} e - Input event
   */
  const handleChange = useCallback(
    (e) => {
      const newValue = e.target.value;
      const cursorPos = e.target.selectionStart;

      // Gọi parent onChange
      onChange?.(newValue);

      // Detect mention
      const detection = detectMention(newValue, cursorPos);

      if (detection.isTriggered) {
        setShowDropdown(true);
        setMentionStart(detection.mentionStart);
        setMentionQuery(detection.query);
        setActiveIndex(0);

        // Trigger filter nếu có query
        if (detection.query) {
          onFilter?.(detection.query);
        } else {
          // Query rỗng → reset filter để dùng full suggestions
          onResetFilter?.();
        }
      } else {
        setShowDropdown(false);
        setMentionStart(-1);
        setMentionQuery('');
        onResetFilter?.();
      }
    },
    [onChange, onFilter, onResetFilter, detectMention]
  );

  /**
   * Handle keyboard events cho navigation và selection
   *
   * - ArrowUp: Di chuyển lên trong dropdown
   * - ArrowDown: Di chuyển xuống trong dropdown
   * - Enter: Chọn suggestion đang highlight
   * - Escape: Đóng dropdown
   *
   * @param {KeyboardEvent} e
   */
  const handleKeyDown = useCallback(
    (e) => {
      if (!showDropdown || displaySuggestions.length === 0) {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setActiveIndex((prev) =>
            prev <= 0 ? displaySuggestions.length - 1 : prev - 1
          );
          break;

        case 'ArrowDown':
          e.preventDefault();
          setActiveIndex((prev) =>
            prev >= displaySuggestions.length - 1 ? 0 : prev + 1
          );
          break;

        case 'Enter':
          // Chỉ handle Enter nếu dropdown đang mở và có suggestions
          if (showDropdown && displaySuggestions.length > 0) {
            e.preventDefault();
            // eslint-disable-next-line react-hooks/immutability
            handleSelectSuggestion(displaySuggestions[activeIndex]);
          }
          break;

        case 'Escape':
          e.preventDefault();
          setShowDropdown(false);
          onResetFilter?.();
          break;

        case 'Tab':
          // Tab cũng có thể dùng để chọn
          if (showDropdown && displaySuggestions.length > 0) {
            e.preventDefault();
            handleSelectSuggestion(displaySuggestions[activeIndex]);
          }
          break;

        default:
          break;
      }
    },
    [showDropdown, displaySuggestions, activeIndex, onResetFilter]
  );

  /**
   * Handle chọn suggestion (click hoặc keyboard)
   *
   * Logic:
   * 1. Kiểm tra có phải @all option không
   * 2. Nếu @all → insert "@all"
   * 3. Nếu user thường → insert "@email"
   * 4. Replace @query bằng mention text + space
   * 5. Đặt cursor sau mention
   * 6. Đóng dropdown 
   *
   * @param {Object} suggestion - MentionSuggestion được chọn
   */
  const handleSelectSuggestion = useCallback(
    (suggestion) => {
      if (!suggestion || mentionStart === -1) return;

      // Xác định text để insert dựa trên loại suggestion
      let mentionText;
      if (isAllMentionOption(suggestion)) {
        // @all option → insert "all" (sẽ trở thành @all)
        mentionText = 'all';
      } else {
        // User thường → insert email
        mentionText = suggestion.email;
      }

      // Tạo text mới: text trước @ + @mentionText + space + text sau cursor
      const textBefore = value.slice(0, mentionStart);
      const textAfter = value.slice(mentionStart + 1 + mentionQuery.length);

      const newValue = `${textBefore}@${mentionText} ${textAfter}`;

      // Gọi parent onChange
      onChange?.(newValue);

      // Đóng dropdown và reset state
      setShowDropdown(false);
      setMentionStart(-1);
      setMentionQuery('');
      setActiveIndex(0);
      onResetFilter?.();

      // Focus lại TextArea và đặt cursor
      setTimeout(() => {
        if (textAreaRef.current) {
          const newCursorPos = mentionStart + mentionText.length + 2; // @mentionText + space

          // Ant Design TextArea: truy cập native textarea element
          const nativeTextArea = textAreaRef.current.resizableTextArea?.textArea;

          if (nativeTextArea && typeof nativeTextArea.setSelectionRange === 'function') {
            nativeTextArea.focus();
            nativeTextArea.setSelectionRange(newCursorPos, newCursorPos);
          } else {
            // Fallback: chỉ focus nếu không tìm được native element
            textAreaRef.current.focus();
          }
        }
      }, 0);

      // Log cho debug
      if (isAllMentionOption(suggestion)) {
        console.debug('[MentionAutoComplete] Selected: @all (notify all members)');
      } else {
        console.debug(
          `[MentionAutoComplete] Selected: @${suggestion.email} (${suggestion.fullName})`
        );
      }
    },
    [value, mentionStart, mentionQuery, onChange, onResetFilter, isAllMentionOption]
  );

  /**
   * Handle click vào suggestion item
   */
  const handleItemClick = useCallback(
    (suggestion, e) => {
      e.preventDefault();
      e.stopPropagation();
      handleSelectSuggestion(suggestion);
    },
    [handleSelectSuggestion]
  );

  /**
   * Handle blur - đóng dropdown với delay để cho phép click
   */
  const handleBlur = useCallback(() => {
    // Delay để cho phép click vào dropdown item
    setTimeout(() => {
      setShowDropdown(false);
    }, 200);
  }, []);

  // ============================================================
  // EFFECTS
  // ============================================================

  /**
   * Effect: Reset activeIndex khi danh sách thay đổi
   */
  useEffect(() => {
    if (activeIndex >= displaySuggestions.length) {
      setActiveIndex(0);
    }
  }, [displaySuggestions, activeIndex]);

  /**
   * Effect: Scroll active item into view
   */
  useEffect(() => {
    if (showDropdown && dropdownRef.current) {
      const activeItem = dropdownRef.current.querySelector(
        `[data-index="${activeIndex}"]`
      );
      if (activeItem) {
        activeItem.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [activeIndex, showDropdown]);

  // ============================================================
  // RENDER HELPERS
  // ============================================================

  /**
   * Render một suggestion item
   *
   * Phân biệt giữa:
   * - @all option: Icon TeamOutlined màu cam, text đặc biệt
   * - User thường: Avatar hoặc UserOutlined, email + role
   *
   * @param {Object} item - Suggestion object
   * @param {number} index - Index trong danh sách
   * @returns {JSX.Element}
   */
  const renderSuggestionItem = useCallback(
    (item, index) => {
      const isAll = isAllMentionOption(item);
      const isActive = index === activeIndex;

      return (
        <List.Item
          key={item.userId}
          data-index={index}
          onClick={(e) => handleItemClick(item, e)}
          onMouseEnter={() => setActiveIndex(index)}
          style={{
            padding: '8px 12px',
            cursor: 'pointer',
            backgroundColor: isActive ? '#e6f7ff' : 'transparent',
            borderBottom:
              index < displaySuggestions.length - 1
                ? '1px solid #f0f0f0'
                : 'none',
            transition: 'background-color 0.1s',
          }}
        >
          {isAll ? (
            // === @ALL OPTION - SPECIAL RENDERING ===
            <List.Item.Meta
              avatar={
                <Avatar
                  size={32}
                  icon={<TeamOutlined />}
                  style={{
                    backgroundColor: '#fa8c16', // Màu cam để nổi bật / Orange to stand out
                  }}
                />
              }
              title={
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Text strong style={{ fontSize: 13, color: '#fa8c16' }}>
                    @all
                  </Text>
                  <Tag
                    color="orange"
                    style={{ fontSize: 10, lineHeight: '16px' }}
                  >
                    Thông báo tất cả
                  </Tag>
                </div>
              }
              description={
                <Text type="secondary" style={{ fontSize: 11 }}>
                  Gửi thông báo đến tất cả thành viên trong dự án
                </Text>
              }
            />
          ) : (
            // === NORMAL USER - DEFAULT RENDERING ===
            <List.Item.Meta
              avatar={
                <Avatar
                  size={32}
                  src={item.avatarUrl}
                  icon={!item.avatarUrl && <UserOutlined />}
                  style={{
                    backgroundColor: item.avatarUrl ? undefined : '#1890ff',
                  }}
                >
                  {!item.avatarUrl && item.fullName?.[0]?.toUpperCase()}
                </Avatar>
              }
              title={
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Text strong style={{ fontSize: 13 }}>
                    {item.fullName}
                  </Text>
                  {item.roleName && (
                    <Tag
                      color={
                        item.roleName === 'Trưởng dự án' ? 'gold' : 'blue'
                      }
                      style={{ fontSize: 10, lineHeight: '16px' }}
                    >
                      {item.roleName}
                    </Tag>
                  )}
                </div>
              }
              description={
                <Text type="secondary" style={{ fontSize: 11 }}>
                  @{item.email}
                </Text>
              }
            />
          )}
        </List.Item>
      );
    },
    [activeIndex, displaySuggestions.length, handleItemClick, isAllMentionOption]
  );

  // ============================================================
  // RENDER DROPDOWN CONTENT
  // ============================================================

  /**
   * Render nội dung dropdown
   *
   * Các trạng thái:
   * 1. Loading → Spinner
   * 2. Error → Error message
   * 3. Project không có member (isEmpty) → Empty state
   * 4. Không tìm thấy (displaySuggestions.length === 0 && mentionQuery) → "Không tìm thấy @query"
   * 5. Có kết quả → List suggestions
   */
  const renderDropdownContent = () => {
    // Loading state
    if (loading) {
      return (
        <div
          style={{
            padding: '16px',
            textAlign: 'center',
          }}
        >
          <Spin indicator={<LoadingOutlined style={{ fontSize: 20 }} spin />} />
          <div style={{ marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Đang tải danh sách thành viên...
            </Text>
          </div>
        </div>
      );
    }

    // Error state
    if (error) {
      return (
        <div
          style={{
            padding: '12px 16px',
            textAlign: 'center',
          }}
        >
          <Text type="danger" style={{ fontSize: 12 }}>
            {error}
          </Text>
        </div>
      );
    }

    // Project không có member nào
    if (isEmpty) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              Dự án không có thành viên nào
            </Text>
          }
          style={{ padding: '12px 16px' }}
        />
      );
    }

    // Không tìm thấy kết quả cho query cụ thể
    if (displaySuggestions.length === 0 && mentionQuery) {
      return (
        <div
          style={{
            padding: '12px 16px',
            textAlign: 'center',
          }}
        >
          <Text type="secondary" style={{ fontSize: 12 }}>
            Không tìm thấy "{mentionQuery}"
          </Text>
        </div>
      );
    }

    // Không có kết quả và không có query (edge case)
    if (displaySuggestions.length === 0) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              Không có thành viên nào
            </Text>
          }
          style={{ padding: '12px 16px' }}
        />
      );
    }

    // Results list - sử dụng renderSuggestionItem
    return (
      <div ref={dropdownRef}>
        <List
          dataSource={displaySuggestions}
          style={{
            maxHeight: 250,
            overflow: 'auto',
          }}
          renderItem={renderSuggestionItem}
        />
      </div>
    );
  };

  // ============================================================
  // MAIN RENDER
  // ============================================================

  return (
    <Popover
      open={showDropdown}
      placement="bottomLeft"
      trigger={[]}
      overlayStyle={{
        width: 320,
        padding: 0,
      }}
      overlayInnerStyle={{
        padding: 0,
      }}
      content={renderDropdownContent()}
      getPopupContainer={(triggerNode) =>
        triggerNode.parentElement || document.body
      }
    >
      <TextArea
        ref={textAreaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        showCount={showCount}
        disabled={disabled}
        autoFocus={autoFocus}
        style={style}
      />
    </Popover>
  );
};

export default MentionAutoComplete;