package com.taman.notification;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.common.ApiException;

/**
 * Hộp thư thông báo của người đang đăng nhập (UI-07). Chỉ đọc / đánh dấu thông báo gửi cho chính mình.
 * Hợp đồng: docs/api.md mục "Thông báo".
 */
@Service
public class NotificationInbox {

    /** Lịch có thể bị đổi nhiều lần; đi theo chuỗi lịch thay thế tối đa chừng này bước. */
    private static final int MAX_REPLACEMENT_HOPS = 20;

    /**
     * appointment_id: lịch mà "Xem chi tiết" mở ra. Đề nghị đổi lịch đã chấp thuận thì mở lịch mới,
     * còn lại mở lịch gốc của đề nghị.
     */
    private static final String SELECT_ITEM = """
            select n.notification_id, n.type, n.title, n.source_type, n.source_id, n.is_expired,
                   n.created_at, n.read_at,
                   case n.source_type
                        when 'APPOINTMENT' then n.source_id
                        when 'RESCHEDULE_REQUEST' then coalesce(r.new_appointment_id, r.appointment_id)
                   end as appointment_id
              from notification n
              left join reschedule_request r
                     on n.source_type = 'RESCHEDULE_REQUEST' and r.request_id = n.source_id
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public NotificationInbox(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Object> list(long userId, boolean unreadOnly, int page, int limit) {
        int size = Math.clamp(limit, 1, 100);
        MapSqlParameterSource params = new MapSqlParameterSource("me", userId)
                .addValue("unreadOnly", unreadOnly)
                .addValue("limit", size)
                .addValue("offset", (Math.max(page, 1) - 1) * size);
        String where = " where n.recipient_id = :me and (not :unreadOnly or n.read_at is null)";

        Integer total = jdbc.queryForObject("select count(*) from notification n" + where, params, Integer.class);
        List<Map<String, Object>> items = jdbc.query(
                SELECT_ITEM + where + " order by n.created_at desc, n.notification_id desc limit :limit offset :offset",
                params, (rs, i) -> toItem(rs));
        return Map.of("items", items, "total", total == null ? 0 : total, "unreadCount", unreadCount(userId));
    }

    public int unreadCount(long userId) {
        Integer n = jdbc.queryForObject(
                "select count(*) from notification where recipient_id = :me and read_at is null",
                new MapSqlParameterSource("me", userId), Integer.class);
        return n == null ? 0 : n;
    }

    /** Đánh dấu lại thông báo đã đọc thì giữ nguyên thời điểm đọc lần đầu (TC-1.3-09). */
    @Transactional
    public Map<String, Object> markRead(long userId, long notificationId) {
        MapSqlParameterSource params = new MapSqlParameterSource("me", userId).addValue("id", notificationId);
        jdbc.update("""
                update notification set read_at = now()
                 where notification_id = :id and recipient_id = :me and read_at is null""", params);
        // Thông báo của người khác cũng trả 404 để không lộ là nó tồn tại.
        List<Map<String, Object>> rows = jdbc.query(
                SELECT_ITEM + " where n.notification_id = :id and n.recipient_id = :me", params, (rs, i) -> toItem(rs));
        if (rows.isEmpty()) {
            throw ApiException.notFound("NOTIFICATION_NOT_FOUND", "Không tìm thấy thông báo");
        }
        return rows.getFirst();
    }

    private Map<String, Object> toItem(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean expired = rs.getBoolean("is_expired");
        long appointmentId = rs.getLong("appointment_id");
        boolean hasAppointment = !rs.wasNull();
        Timestamp readAt = rs.getTimestamp("read_at");

        m.put("id", String.valueOf(rs.getLong("notification_id")));
        m.put("type", rs.getString("type"));
        m.put("title", rs.getString("title"));
        m.put("sourceType", rs.getString("source_type"));
        m.put("sourceId", String.valueOf(rs.getLong("source_id")));
        m.put("appointmentId", hasAppointment ? String.valueOf(appointmentId) : null);
        m.put("expired", expired);
        // Lịch cũ đã đổi: trỏ tới lịch đang có hiệu lực cho liên kết "Xem lịch hiện hành". Lịch bị hủy thì null.
        Long current = expired && hasAppointment ? currentAppointment(appointmentId) : null;
        m.put("currentAppointmentId", current == null ? null : String.valueOf(current));
        m.put("read", readAt != null);
        m.put("readAt", readAt == null ? null : readAt.toInstant().toString());
        m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
        return m;
    }

    /** Lịch cuối cùng đang hiệu lực (CONFIRMED/COMPLETED) trong chuỗi thay thế bắt đầu từ appointmentId; null nếu bị hủy hoặc chưa thay. */
    private Long currentAppointment(long appointmentId) {
        Long found = null;
        String foundStatus = null;
        long cursor = appointmentId;
        for (int hop = 0; hop < MAX_REPLACEMENT_HOPS; hop++) {
            List<Map<String, Object>> next = jdbc.queryForList(
                    "select appointment_id, status from appointment where previous_appointment_id = :id",
                    new MapSqlParameterSource("id", cursor));
            if (next.isEmpty()) {
                break;
            }
            found = ((Number) next.getFirst().get("appointment_id")).longValue();
            foundStatus = (String) next.getFirst().get("status");
            cursor = found;
        }
        return ("CONFIRMED".equals(foundStatus) || "COMPLETED".equals(foundStatus)) ? found : null;
    }
}
