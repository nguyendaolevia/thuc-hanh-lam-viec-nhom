package com.taman.audit;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Ghi audit_log. Không bao giờ truyền mật khẩu, token hay nội dung khám vào đây:
 * quản trị viên đọc được bảng này (UI-12 "Lịch sử quản trị").
 */
@Service
public class AuditService {

    private final NamedParameterJdbcTemplate jdbc;

    public AuditService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * @param actorId    người thực hiện, null nếu hệ thống tự chạy
     * @param action     vd USER_CREATE, USER_LOCK, APPOINTMENT_CANCEL
     * @param entityType tên bảng, vd app_user, appointment
     * @param reason     lý do người dùng nhập, có thể null
     */
    public void record(Long actorId, String action, String entityType, long entityId, String reason) {
        jdbc.update("""
                insert into audit_log (actor_id, action, entity_type, entity_id, reason)
                values (:actor, :action, :type, :id, :reason)""",
                new MapSqlParameterSource()
                        .addValue("actor", actorId)
                        .addValue("action", action)
                        .addValue("type", entityType)
                        .addValue("id", entityId)
                        .addValue("reason", reason));
    }
}
