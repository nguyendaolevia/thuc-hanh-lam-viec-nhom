package com.taman.appointment;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

/** Câu truy vấn dùng chung cho khung giờ, lịch hẹn, đề nghị đổi lịch. */
@Component
class AppointmentQueries {

    /** Trạng thái lịch đang chiếm khung (khớp index uq_appointment_slot_taken). */
    static final String TAKING_STATUSES = "('CONFIRMED', 'COMPLETED', 'NO_SHOW')";

    static final String SELECT_APPOINTMENT = """
            select a.appointment_id, a.patient_id, p.patient_code, p.full_name as patient_name,
                   a.slot_id, a.doctor_id, d.full_name as doctor_name, dep.name as department_name,
                   a.start_at, a.end_at, s.location, a.status, a.status_reason, a.preparation_note,
                   a.previous_appointment_id, a.status_changed_at, ch.full_name as status_changed_by_name,
                   (select n.appointment_id from appointment n
                     where n.previous_appointment_id = a.appointment_id) as replaced_by_id
              from appointment a
              join patient p on p.patient_id = a.patient_id
              join app_user d on d.user_id = a.doctor_id
              left join department dep on dep.department_id = d.department_id
              join appointment_slot s on s.slot_id = a.slot_id
              left join app_user ch on ch.user_id = a.status_changed_by
            """;

    private final NamedParameterJdbcTemplate jdbc;

    AppointmentQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    static Map<String, Object> toAppointment(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(rs.getLong("appointment_id")));
        m.put("patientId", String.valueOf(rs.getLong("patient_id")));
        m.put("patientCode", rs.getString("patient_code"));
        m.put("patientName", rs.getString("patient_name"));
        m.put("slotId", String.valueOf(rs.getLong("slot_id")));
        m.put("doctorId", String.valueOf(rs.getLong("doctor_id")));
        m.put("doctorName", rs.getString("doctor_name"));
        m.put("departmentName", rs.getString("department_name"));
        m.put("startAt", Times.iso(rs.getTimestamp("start_at")));
        m.put("endAt", Times.iso(rs.getTimestamp("end_at")));
        m.put("location", rs.getString("location"));
        m.put("status", rs.getString("status"));
        m.put("statusReason", rs.getString("status_reason"));
        m.put("preparationNote", rs.getString("preparation_note"));
        m.put("statusChangedAt", Times.iso(rs.getTimestamp("status_changed_at")));
        m.put("statusChangedByName", rs.getString("status_changed_by_name"));
        long prev = rs.getLong("previous_appointment_id");
        m.put("previousAppointmentId", rs.wasNull() ? null : String.valueOf(prev));
        long next = rs.getLong("replaced_by_id");
        m.put("replacedById", rs.wasNull() ? null : String.valueOf(next));
        return m;
    }

    static Map<String, Object> toSlot(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(rs.getLong("slot_id")));
        m.put("doctorId", String.valueOf(rs.getLong("doctor_id")));
        m.put("doctorName", rs.getString("doctor_name"));
        m.put("startAt", Times.iso(rs.getTimestamp("start_at")));
        m.put("endAt", Times.iso(rs.getTimestamp("end_at")));
        m.put("location", rs.getString("location"));
        m.put("isOpen", rs.getBoolean("is_open"));
        m.put("taken", rs.getBoolean("taken"));
        return m;
    }

    Map<String, Object> appointment(long id) {
        List<Map<String, Object>> rows = jdbc.query(SELECT_APPOINTMENT + " where a.appointment_id = :id",
                new MapSqlParameterSource("id", id), (rs, i) -> toAppointment(rs));
        return rows.isEmpty() ? null : rows.get(0);
    }

    /** Khung đang có lịch chiếm chỗ chưa. */
    boolean slotTaken(long slotId) {
        Integer n = jdbc.queryForObject(
                "select count(*) from appointment where slot_id = :sid and status in " + TAKING_STATUSES,
                new MapSqlParameterSource("sid", slotId), Integer.class);
        return n != null && n > 0;
    }

    /** Bệnh nhân đã có lịch "Đã xác nhận" khác trùng giờ chưa. */
    boolean patientBusy(long patientId, Instant start, Instant end, Long excludeAppointmentId) {
        Integer n = jdbc.queryForObject("""
                select count(*) from appointment
                 where patient_id = :pid and status = 'CONFIRMED'
                   and tstzrange(start_at, end_at) && tstzrange(:s, :e)
                   and appointment_id <> coalesce(cast(:ex as bigint), -1)""",
                new MapSqlParameterSource()
                        .addValue("pid", patientId)
                        .addValue("s", Times.ts(start))
                        .addValue("e", Times.ts(end))
                        .addValue("ex", excludeAppointmentId),
                Integer.class);
        return n != null && n > 0;
    }

    /** Khóa và đọc khung giờ; null nếu không có. */
    SlotRow lockSlot(long slotId) {
        List<SlotRow> rows = jdbc.query("""
                select slot_id, doctor_id, start_at, end_at, location, is_open
                  from appointment_slot where slot_id = :id for update""",
                new MapSqlParameterSource("id", slotId),
                (rs, i) -> new SlotRow(rs.getLong("slot_id"), rs.getLong("doctor_id"),
                        rs.getTimestamp("start_at").toInstant(), rs.getTimestamp("end_at").toInstant(),
                        rs.getString("location"), rs.getBoolean("is_open")));
        return rows.isEmpty() ? null : rows.get(0);
    }

    /** user_id của tài khoản bệnh nhân, null nếu bệnh nhân chưa có tài khoản. */
    Long patientUserId(long patientId) {
        List<Long> ids = jdbc.queryForList("select user_id from patient where patient_id = :pid and user_id is not null",
                new MapSqlParameterSource("pid", patientId), Long.class);
        return ids.isEmpty() ? null : ids.get(0);
    }

    record SlotRow(long id, long doctorId, Instant startAt, Instant endAt, String location, boolean open) {
    }
}
