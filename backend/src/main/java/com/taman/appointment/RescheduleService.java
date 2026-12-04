package com.taman.appointment;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.account.Role;
import com.taman.audit.AuditService;
import com.taman.auth.AccessGuard;
import com.taman.auth.AuthUser;
import com.taman.common.ApiException;
import com.taman.notification.NotificationService;

/** UI-05 (bệnh nhân xem lịch, đề nghị đổi) và UI-10 (nhân viên duyệt / từ chối). */
@Service
public class RescheduleService {

    static final int MAX_REASON = 500;

    private final NamedParameterJdbcTemplate jdbc;
    private final AppointmentQueries q;
    private final AppointmentService appointments;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationService notifications;

    public RescheduleService(NamedParameterJdbcTemplate jdbc, AppointmentQueries q, AppointmentService appointments,
                             AccessGuard guard, AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.q = q;
        this.appointments = appointments;
        this.guard = guard;
        this.audit = audit;
        this.notifications = notifications;
    }

    // ------------------------------------------------------------------ phía bệnh nhân (UI-05)

    /** Mọi lịch của bệnh nhân đang đăng nhập, kèm toàn bộ lịch sử đề nghị đổi lịch và đề nghị gần nhất (1 câu truy vấn, tránh N+1). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> myAppointments() {
        long patientId = guard.currentPatientId();
        List<Map<String, Object>> items = jdbc.query(
                AppointmentQueries.SELECT_APPOINTMENT + " where a.patient_id = :pid order by a.start_at desc",
                new MapSqlParameterSource("pid", patientId), (rs, i) -> AppointmentQueries.toAppointment(rs));
        List<Map<String, Object>> allReqs = jdbc.query(SELECT_REQUEST
                        + " where a.patient_id = :pid order by r.created_at desc, r.request_id desc",
                new MapSqlParameterSource("pid", patientId), (rs, i) -> toRequest(rs));
        Map<String, List<Map<String, Object>>> byAppt = new LinkedHashMap<>();
        for (Map<String, Object> r : allReqs) {
            @SuppressWarnings("unchecked")
            Map<String, Object> cur = (Map<String, Object>) r.get("current");
            String apptId = (String) cur.get("appointmentId");
            byAppt.computeIfAbsent(apptId, k -> new java.util.ArrayList<>()).add(r);
        }
        for (Map<String, Object> appt : items) {
            List<Map<String, Object>> reqs = byAppt.getOrDefault((String) appt.get("id"), List.of());
            appt.put("latestRequest", reqs.isEmpty() ? null : reqs.get(0));
            appt.put("rescheduleRequests", reqs);
        }
        return items;
    }

    /** Khung trống trong tương lai của bác sĩ đang phụ trách bệnh nhân (ô "Khung giờ mong muốn"). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> availableSlots(long appointmentId) {
        long patientId = guard.currentPatientId();
        Map<String, Object> appt = ownAppointment(appointmentId, patientId);
        return jdbc.query("""
                select s.slot_id, s.doctor_id, d.full_name as doctor_name, s.start_at, s.end_at, s.location, s.is_open,
                       false as taken
                  from appointment_slot s join app_user d on d.user_id = s.doctor_id
                 where s.doctor_id = coalesce(
                         (select dp.doctor_id from doctor_patient dp where dp.patient_id = :pid and dp.ended_at is null),
                         :apptDoctor)
                   and s.is_open and s.start_at > now() and s.slot_id <> :currentSlot
                   and not exists (select 1 from appointment x where x.slot_id = s.slot_id and x.status in """
                        + AppointmentQueries.TAKING_STATUSES + ")"
                        + " order by s.start_at limit 200",
                new MapSqlParameterSource()
                        .addValue("pid", patientId)
                        .addValue("apptDoctor", Long.parseLong((String) appt.get("doctorId")))
                        .addValue("currentSlot", Long.parseLong((String) appt.get("slotId"))),
                (rs, i) -> AppointmentQueries.toSlot(rs));
    }

    @Transactional
    public Map<String, Object> createRequest(long appointmentId, String desiredSlotIdRaw, String reason) {
        long patientId = guard.currentPatientId();
        AuthUser me = guard.requireRole(Role.PATIENT);

        String cleanReason = reason == null ? "" : reason.trim();
        if (cleanReason.isEmpty()) {
            throw Times.invalid("reason", "Vui lòng nhập lý do đổi lịch");
        }
        if (cleanReason.length() > MAX_REASON) {
            throw Times.invalid("reason", "Lý do đổi lịch tối đa " + MAX_REASON + " ký tự");
        }
        if (desiredSlotIdRaw == null || desiredSlotIdRaw.isBlank()) {
            throw Times.invalid("desiredSlotId", "Vui lòng chọn khung giờ mong muốn");
        }
        long desiredSlotId = AppointmentService.parseId(desiredSlotIdRaw, "desiredSlotId");

        // khóa lịch để hai lần bấm gửi liên tiếp không tạo hai đề nghị
        jdbc.queryForList("select appointment_id from appointment where appointment_id = :id for update",
                new MapSqlParameterSource("id", appointmentId), Long.class);
        Map<String, Object> appt = ownAppointment(appointmentId, patientId);
        if (!"CONFIRMED".equals(appt.get("status"))
                || !Instant.parse((String) appt.get("startAt")).isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE",
                    "Chỉ gửi đề nghị đổi cho lịch “Đã xác nhận” chưa diễn ra");
        }
        Integer pending = jdbc.queryForObject(
                "select count(*) from reschedule_request where appointment_id = :id and status = 'PENDING'",
                new MapSqlParameterSource("id", appointmentId), Integer.class);
        if (pending != null && pending > 0) {
            throw pendingExists();
        }
        // Kiểm tra trực tiếp trên bảng appointment_slot thay vì duyệt danh sách bị cắt LIMIT 200.
        Integer okSlot = jdbc.queryForObject("""
                select count(*) from appointment_slot s
                 where s.slot_id = :desiredSlot
                   and s.slot_id <> :currentSlot
                   and s.doctor_id = coalesce(
                         (select dp.doctor_id from doctor_patient dp where dp.patient_id = :pid and dp.ended_at is null),
                         :apptDoctor)
                   and s.is_open and s.start_at > now()
                   and not exists (select 1 from appointment x where x.slot_id = s.slot_id and x.status in """
                + AppointmentQueries.TAKING_STATUSES + ")",
                new MapSqlParameterSource()
                        .addValue("desiredSlot", desiredSlotId)
                        .addValue("currentSlot", Long.parseLong((String) appt.get("slotId")))
                        .addValue("pid", patientId)
                        .addValue("apptDoctor", Long.parseLong((String) appt.get("doctorId"))),
                Integer.class);
        if (okSlot == null || okSlot == 0) {
            throw Times.invalid("desiredSlotId", "Khung giờ mong muốn không còn trống, vui lòng chọn khung khác");
        }
        long requestId;
        try {
            requestId = jdbc.queryForObject("""
                    insert into reschedule_request (appointment_id, desired_slot_id, reason, created_by)
                    values (:appt, :slot, :reason, :by) returning request_id""",
                    new MapSqlParameterSource()
                            .addValue("appt", appointmentId)
                            .addValue("slot", desiredSlotId)
                            .addValue("reason", cleanReason)
                            .addValue("by", me.userId()),
                    Long.class);
        } catch (DuplicateKeyException e) {
            throw pendingExists();
        }
        audit.record(me.userId(), "RESCHEDULE_REQUEST", "reschedule_request", requestId, null);
        return request(requestId);
    }

    private Map<String, Object> ownAppointment(long appointmentId, long patientId) {
        Map<String, Object> appt = q.appointment(appointmentId);
        if (appt == null || Long.parseLong((String) appt.get("patientId")) != patientId) {
            // không tiết lộ lịch của người khác có tồn tại hay không
            throw ApiException.notFound("APPOINTMENT_NOT_FOUND", "Không tìm thấy lịch hẹn");
        }
        return appt;
    }

    private static ApiException pendingExists() {
        return new ApiException(HttpStatus.CONFLICT, "PENDING_REQUEST_EXISTS",
                "Lịch này đã có một đề nghị đổi lịch đang chờ duyệt");
    }

    // ------------------------------------------------------------------ phía nhân viên (UI-10)

    private static final String SELECT_REQUEST = """
            select r.request_id, r.status, r.reason, r.decision_reason, r.created_at, r.decided_at,
                   r.new_appointment_id, dec.full_name as decided_by_name,
                   a.appointment_id, a.patient_id, p.patient_code, p.full_name as patient_name,
                   a.start_at as cur_start, a.end_at as cur_end, cs.location as cur_location, cd.full_name as cur_doctor,
                   ds.slot_id as want_slot, ds.start_at as want_start, ds.end_at as want_end, ds.location as want_location,
                   wd.full_name as want_doctor,
                   (ds.is_open and ds.start_at > now() and not exists (
                        select 1 from appointment x where x.slot_id = ds.slot_id and x.status in """
            + AppointmentQueries.TAKING_STATUSES + ")) as want_available"
            + """

              from reschedule_request r
              join appointment a on a.appointment_id = r.appointment_id
              join patient p on p.patient_id = a.patient_id
              join appointment_slot cs on cs.slot_id = a.slot_id
              join app_user cd on cd.user_id = a.doctor_id
              join appointment_slot ds on ds.slot_id = r.desired_slot_id
              join app_user wd on wd.user_id = ds.doctor_id
              left join app_user dec on dec.user_id = r.decided_by
            """;

    private static Map<String, Object> toRequest(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(rs.getLong("request_id")));
        m.put("status", rs.getString("status"));
        m.put("reason", rs.getString("reason"));
        m.put("decisionReason", rs.getString("decision_reason"));
        m.put("createdAt", Times.iso(rs.getTimestamp("created_at")));
        m.put("decidedAt", Times.iso(rs.getTimestamp("decided_at")));
        m.put("decidedByName", rs.getString("decided_by_name"));
        long newId = rs.getLong("new_appointment_id");
        m.put("newAppointmentId", rs.wasNull() ? null : String.valueOf(newId));
        m.put("patientId", String.valueOf(rs.getLong("patient_id")));
        m.put("patientCode", rs.getString("patient_code"));
        m.put("patientName", rs.getString("patient_name"));
        m.put("current", Map.of(
                "appointmentId", String.valueOf(rs.getLong("appointment_id")),
                "startAt", Times.iso(rs.getTimestamp("cur_start")),
                "endAt", Times.iso(rs.getTimestamp("cur_end")),
                "location", rs.getString("cur_location"),
                "doctorName", rs.getString("cur_doctor")));
        m.put("desired", Map.of(
                "slotId", String.valueOf(rs.getLong("want_slot")),
                "startAt", Times.iso(rs.getTimestamp("want_start")),
                "endAt", Times.iso(rs.getTimestamp("want_end")),
                "location", rs.getString("want_location"),
                "doctorName", rs.getString("want_doctor"),
                "available", rs.getBoolean("want_available")));
        return m;
    }

    private Map<String, Object> request(long id) {
        return jdbc.queryForObject(SELECT_REQUEST + " where r.request_id = :id",
                new MapSqlParameterSource("id", id), (rs, i) -> toRequest(rs));
    }

    /** Mặc định chỉ đề nghị "Chờ duyệt" (TC-4.3-07). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listRequests(String status) {
        AuthUser me = guard.requireRole(Role.STAFF);
        Long dept = guard.departmentOf(me.userId());
        String st = status == null || status.isBlank() ? "PENDING" : status.trim().toUpperCase();
        return jdbc.query(SELECT_REQUEST + """
                 where r.status = :status
                   and (cast(:dept as bigint) is null or p.department_id is null or p.department_id = :dept)
                 order by r.created_at""",
                new MapSqlParameterSource("status", st).addValue("dept", dept), (rs, i) -> toRequest(rs));
    }

    /**
     * Chấp thuận trong một giao dịch: khóa đề nghị → khóa lịch cũ → khóa khung mong muốn →
     * lịch cũ "Đã thay thế" → tạo lịch mới. Lỗi ở bất kỳ bước nào thì không có gì thay đổi.
     * Hai nhân viên bấm cùng lúc: người sau chờ khóa, rồi thấy đề nghị đã xử lý (TC-4.3-08).
     */
    @Transactional
    public Map<String, Object> approve(long requestId) {
        AuthUser me = guard.requireRole(Role.STAFF);
        PendingRow r = lockPending(requestId);

        AppointmentQueries.SlotRow slot = q.lockSlot(r.desiredSlotId());
        Map<String, Object> old = q.appointment(r.appointmentId());
        if (!"CONFIRMED".equals(old.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "Lịch hiện tại không còn ở trạng thái “Đã xác nhận”");
        }
        if (slot == null || !slot.open() || !slot.startAt().isAfter(Instant.now()) || q.slotTaken(slot.id())) {
            throw new ApiException(HttpStatus.CONFLICT, "SLOT_TAKEN",
                    "Khung giờ mong muốn không còn trống. Lịch cũ được giữ nguyên, đề nghị vẫn chờ xử lý");
        }
        if (q.patientBusy(r.patientId(), slot.startAt(), slot.endAt(), r.appointmentId())) {
            throw new ApiException(HttpStatus.CONFLICT, "PATIENT_CONFLICT",
                    "Bệnh nhân đã có lịch khác trùng giờ với khung mong muốn. Lịch cũ được giữ nguyên");
        }

        jdbc.update("""
                update appointment
                   set status = 'REPLACED', status_reason = 'Đổi lịch theo đề nghị', status_changed_by = :by,
                       status_changed_at = now(), row_version = row_version + 1
                 where appointment_id = :id""",
                new MapSqlParameterSource("by", me.userId()).addValue("id", r.appointmentId()));
        long newId = appointments.insertAppointment(r.patientId(), slot, (String) old.get("preparationNote"),
                r.appointmentId(), me.userId());
        jdbc.update("""
                update reschedule_request
                   set status = 'APPROVED', decided_by = :by, decided_at = now(), new_appointment_id = :newId,
                       row_version = row_version + 1
                 where request_id = :id""",
                new MapSqlParameterSource("by", me.userId()).addValue("newId", newId).addValue("id", requestId));

        notifications.expireBySource("APPOINTMENT", r.appointmentId());
        notifications.expireRescheduleForAppointment(r.appointmentId());
        notifications.send(q.patientUserId(r.patientId()), "RESCHEDULE_RESULT",
                "Đề nghị đổi lịch được chấp thuận. Lịch mới: " + Times.label(slot.startAt()) + " tại " + slot.location(),
                "RESCHEDULE_REQUEST", requestId);
        audit.record(me.userId(), "RESCHEDULE_APPROVE", "reschedule_request", requestId, null);
        return request(requestId);
    }

    @Transactional
    public Map<String, Object> reject(long requestId, String reason) {
        AuthUser me = guard.requireRole(Role.STAFF);
        String clean = reason == null ? "" : reason.trim();
        if (clean.isEmpty()) {
            throw Times.invalid("reason", "Vui lòng nhập lý do từ chối");
        }
        if (clean.length() > MAX_REASON) {
            throw Times.invalid("reason", "Lý do tối đa " + MAX_REASON + " ký tự");
        }
        PendingRow r = lockPending(requestId);
        jdbc.update("""
                update reschedule_request
                   set status = 'REJECTED', decision_reason = :reason, decided_by = :by, decided_at = now(),
                       row_version = row_version + 1
                 where request_id = :id""",
                new MapSqlParameterSource("reason", clean).addValue("by", me.userId()).addValue("id", requestId));
        String title = "Đề nghị đổi lịch bị từ chối: " + clean;
        notifications.send(q.patientUserId(r.patientId()), "RESCHEDULE_RESULT",
                title.length() > 200 ? title.substring(0, 197) + "..." : title,
                "RESCHEDULE_REQUEST", requestId);
        audit.record(me.userId(), "RESCHEDULE_REJECT", "reschedule_request", requestId, clean);
        return request(requestId);
    }

    private PendingRow lockPending(long requestId) {
        List<PendingRow> rows = jdbc.query("""
                select r.request_id, r.status, r.appointment_id, r.desired_slot_id, a.patient_id
                  from reschedule_request r join appointment a on a.appointment_id = r.appointment_id
                 where r.request_id = :id
                   for update of r""",
                new MapSqlParameterSource("id", requestId),
                (rs, i) -> new PendingRow(rs.getLong("request_id"), rs.getString("status"),
                        rs.getLong("appointment_id"), rs.getLong("desired_slot_id"), rs.getLong("patient_id")));
        if (rows.isEmpty()) {
            throw ApiException.notFound("REQUEST_NOT_FOUND", "Không tìm thấy đề nghị đổi lịch");
        }
        PendingRow r = rows.get(0);
        guard.checkPatient(r.patientId());
        if (!"PENDING".equals(r.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "REQUEST_ALREADY_DECIDED",
                    "Đề nghị này đã được xử lý, vui lòng tải lại danh sách");
        }
        // khóa luôn lịch cũ để không ai đổi trạng thái lịch giữa chừng
        jdbc.queryForList("select appointment_id from appointment where appointment_id = :id for update",
                new MapSqlParameterSource("id", r.appointmentId()), Long.class);
        return r;
    }

    private record PendingRow(long id, String status, long appointmentId, long desiredSlotId, long patientId) {
    }
}
