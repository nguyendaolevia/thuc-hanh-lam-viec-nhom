package com.taman.notification;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Tạo thông báo trong web, dùng chung cho mọi module.
 * Tiêu đề không được chứa nội dung khám (chẩn đoán, thuốc...).
 * <pre>
 *   notifications.send(userId, "SUPPORT_REPLY", "Yêu cầu HT000012 đã có phản hồi", "SUPPORT_REQUEST", requestId);
 * </pre>
 * Gửi trùng (cùng người nhận, loại, đối tượng, phiên bản, mốc nhắc) thì bỏ qua, nên gọi lại nhiều lần vẫn an toàn.
 */
@Service
public class NotificationService {

    private final NamedParameterJdbcTemplate jdbc;

    public NotificationService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean send(Long recipientUserId, String type, String title, String sourceType, long sourceId) {
        return send(recipientUserId, type, title, sourceType, sourceId, 1, "");
    }

    /** @return true nếu tạo mới, false nếu đã có (trùng) hoặc không có người nhận. */
    public boolean send(Long recipientUserId, String type, String title, String sourceType, long sourceId,
                        int sourceVersion, String milestone) {
        if (recipientUserId == null) {
            return false; // bệnh nhân chưa có tài khoản
        }
        String safeTitle = title == null ? "" : (title.length() > 200 ? title.substring(0, 197) + "..." : title);
        int rows = jdbc.update("""
                insert into notification (recipient_id, type, title, source_type, source_id, source_version, milestone)
                values (:to, :type, :title, :stype, :sid, :sver, :milestone)
                on conflict on constraint uq_notification_dedupe do nothing""",
                new MapSqlParameterSource()
                        .addValue("to", recipientUserId)
                        .addValue("type", type)
                        .addValue("title", safeTitle)
                        .addValue("stype", sourceType)
                        .addValue("sid", sourceId)
                        .addValue("sver", sourceVersion)
                        .addValue("milestone", milestone));
        return rows > 0;
    }

    /** Đánh dấu "Hết hiệu lực" mọi thông báo của một đối tượng, vd lịch hẹn đã bị thay thế / hủy. */
    public void expireBySource(String sourceType, long sourceId) {
        jdbc.update("""
                update notification set is_expired = true
                 where source_type = :stype and source_id = :sid and not is_expired""",
                new MapSqlParameterSource().addValue("stype", sourceType).addValue("sid", sourceId));
    }

    /** Đánh dấu "Hết hiệu lực" cả các thông báo RESCHEDULE_REQUEST gắn với lịch hẹn đã bị thay thế / hủy. */
    public void expireRescheduleForAppointment(long appointmentId) {
        jdbc.update("""
                update notification n set is_expired = true
                  from reschedule_request r
                 where n.source_type = 'RESCHEDULE_REQUEST'
                   and n.source_id = r.request_id
                   and (r.new_appointment_id = :aid or (r.new_appointment_id is null and r.appointment_id = :aid))
                   and not n.is_expired""",
                new MapSqlParameterSource("aid", appointmentId));
    }
}
