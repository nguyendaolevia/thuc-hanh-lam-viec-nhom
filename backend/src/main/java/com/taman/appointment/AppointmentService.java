package com.taman.appointment;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.dao.DataIntegrityViolationException;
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

/** UI-10: khung giờ khám, lập lịch tái khám, cập nhật trạng thái lịch. */
@Service
public class AppointmentService {

    private static final Set<String> FINAL_STATUSES = Set.of("COMPLETED", "NO_SHOW", "CANCELLED");

    private final NamedParameterJdbcTemplate jdbc;
    private final AppointmentQueries q;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationService notifications;

    public AppointmentService(NamedParameterJdbcTemplate jdbc, AppointmentQueries q, AccessGuard guard,
                              AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.q = q;
        this.guard = guard;
        this.audit = audit;
        this.notifications = notifications;
    }

    public record SlotInput(String doctorId, String date, String startTime, String endTime, String location) {
    }

    // ------------------------------------------------------------------ khung giờ

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listSlots(Long doctorId, String date, boolean onlyAvailable) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        MapSqlParameterSource params = new MapSqlParameterSource();
        List<String> where = new ArrayList<>();
        if (me.is(Role.DOCTOR)) {
            where.add("s.doctor_id = :me");
            params.addValue("me", me.userId());
        } else {
            Long dept = guard.departmentOf(me.userId());
            if (dept != null) {
                where.add("d.department_id = :dept");
                params.addValue("dept", dept);
            }
        }
        if (doctorId != null) {
            where.add("s.doctor_id = :doctorId");
            params.addValue("doctorId", doctorId);
        }
        if (date != null && !date.isBlank()) {
            LocalDate day = Times.parseDate(date, "date");
            where.add("s.start_at >= :from and s.start_at < :to");
            params.addValue("from", Times.ts(Times.startOfDay(day)));
            params.addValue("to", Times.ts(Times.startOfDay(day.plusDays(1))));
        } else {
            where.add("s.start_at >= now() - interval '1 day'");
        }
        if (onlyAvailable) {
            where.add("s.is_open and s.start_at > now() and not exists (select 1 from appointment x where x.slot_id = s.slot_id and x.status in "
                    + AppointmentQueries.TAKING_STATUSES + ")");
        }
        return jdbc.query("""
                select s.slot_id, s.doctor_id, d.full_name as doctor_name, s.start_at, s.end_at, s.location, s.is_open,
                       exists (select 1 from appointment x where x.slot_id = s.slot_id
                                and x.status in """ + AppointmentQueries.TAKING_STATUSES + ") as taken"
                        + " from appointment_slot s join app_user d on d.user_id = s.doctor_id where "
                        + String.join(" and ", where) + " order by s.start_at, d.full_name limit 300",
                params, (rs, i) -> AppointmentQueries.toSlot(rs));
    }

    @Transactional
    public Map<String, Object> createSlot(SlotInput in) {
        AuthUser me = guard.requireRole(Role.STAFF);
        long slotId = insertSlot(me, in);
        audit.record(me.userId(), "SLOT_CREATE", "appointment_slot", slotId, null);
        return jdbc.queryForObject("""
                select s.slot_id, s.doctor_id, d.full_name as doctor_name, s.start_at, s.end_at, s.location, s.is_open,
                       false as taken
                  from appointment_slot s join app_user d on d.user_id = s.doctor_id where s.slot_id = :id""",
                new MapSqlParameterSource("id", slotId), (rs, i) -> AppointmentQueries.toSlot(rs));
    }

    /** Kiểm tra và tạo khung giờ; báo rõ lỗi trùng bác sĩ / trùng phòng. */
    private long insertSlot(AuthUser me, SlotInput in) {
        Map<String, String> errors = new LinkedHashMap<>();
        if (in.doctorId() == null || in.doctorId().isBlank()) {
            errors.put("doctorId", "Vui lòng chọn bác sĩ");
        }
        if (in.date() == null || in.date().isBlank()) {
            errors.put("date", "Vui lòng chọn ngày khám");
        }
        if (in.location() == null || in.location().isBlank()) {
            errors.put("location", "Vui lòng nhập phòng khám");
        } else if (in.location().trim().length() > 150) {
            errors.put("location", "Phòng khám tối đa 150 ký tự");
        }
        if (in.startTime() == null || in.startTime().isBlank()) {
            errors.put("startTime", "Vui lòng nhập giờ bắt đầu");
        }
        if (in.endTime() == null || in.endTime().isBlank()) {
            errors.put("endTime", "Vui lòng nhập giờ kết thúc");
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Vui lòng nhập đủ thông tin bắt buộc", errors);
        }
        LocalDate day = Times.parseDate(in.date(), "date");
        LocalTime start = Times.parseTime(in.startTime(), "startTime");
        LocalTime end = Times.parseTime(in.endTime(), "endTime");
        if (day.isBefore(Times.today())) {
            throw Times.invalid("date", "Ngày phải từ hôm nay trở đi");
        }
        if (!end.isAfter(start)) {
            throw Times.invalid("endTime", "Giờ kết thúc phải sau giờ bắt đầu");
        }
        Instant startAt = Times.at(day, start);
        Instant endAt = Times.at(day, end);
        if (!startAt.isAfter(Instant.now())) {
            throw Times.invalid("startTime", "Giờ bắt đầu phải sau thời điểm hiện tại");
        }
        long doctorId = parseId(in.doctorId(), "doctorId");
        checkDoctor(me, doctorId);
        String location = in.location().trim();

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("doctor", doctorId)
                .addValue("s", Times.ts(startAt))
                .addValue("e", Times.ts(endAt))
                .addValue("loc", location)
                .addValue("by", me.userId());
        Integer doctorBusy = jdbc.queryForObject("""
                select count(*) from appointment_slot
                 where doctor_id = :doctor and tstzrange(start_at, end_at) && tstzrange(:s, :e)""", params, Integer.class);
        if (doctorBusy != null && doctorBusy > 0) {
            throw slotOverlap();
        }
        Integer roomBusy = jdbc.queryForObject("""
                select count(*) from appointment_slot
                 where lower(location) = lower(:loc) and tstzrange(start_at, end_at) && tstzrange(:s, :e)""",
                params, Integer.class);
        if (roomBusy != null && roomBusy > 0) {
            throw roomBusy();
        }
        try {
            return jdbc.queryForObject("""
                    insert into appointment_slot (doctor_id, start_at, end_at, location, created_by)
                    values (:doctor, :s, :e, :loc, :by) returning slot_id""", params, Long.class);
        } catch (DataIntegrityViolationException e) {
            if (Times.violates(e, "ex_slot_room_overlap")) {
                throw roomBusy();
            }
            if (Times.violates(e, "ex_slot_overlap")) {
                throw slotOverlap();
            }
            throw e;
        }
    }

    private void checkDoctor(AuthUser me, long doctorId) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "select role, is_active, department_id from app_user where user_id = :id",
                new MapSqlParameterSource("id", doctorId));
        if (rows.isEmpty() || !"DOCTOR".equals(rows.get(0).get("role")) || !Boolean.TRUE.equals(rows.get(0).get("is_active"))) {
            throw Times.invalid("doctorId", "Bác sĩ không tồn tại hoặc đã ngừng hoạt động");
        }
        Long myDept = guard.departmentOf(me.userId());
        Object doctorDept = rows.get(0).get("department_id");
        if (myDept != null && (doctorDept == null || myDept.longValue() != ((Number) doctorDept).longValue())) {
            throw Times.invalid("doctorId", "Chỉ chọn bác sĩ trong khoa của bạn");
        }
    }

    private static ApiException slotOverlap() {
        return new ApiException(HttpStatus.CONFLICT, "SLOT_OVERLAP",
                "Bác sĩ đã có khung giờ trùng thời gian này, vui lòng chọn giờ khác",
                Map.of("startTime", "Trùng với khung giờ đã có của bác sĩ"));
    }

    private static ApiException roomBusy() {
        return new ApiException(HttpStatus.CONFLICT, "ROOM_BUSY",
                "Phòng khám không còn trống trong khung giờ này, vui lòng chọn lại",
                Map.of("location", "Phòng khám đã có khung giờ trùng thời gian"));
    }

    // ------------------------------------------------------------------ lịch hẹn

    @Transactional(readOnly = true)
    public Map<String, Object> list(String date, Long doctorId, String status, Long patientId, int page, int limit) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        MapSqlParameterSource params = new MapSqlParameterSource();
        List<String> where = new ArrayList<>();
        if (me.is(Role.DOCTOR)) {
            where.add("a.doctor_id = :me");
            params.addValue("me", me.userId());
        } else {
            Long dept = guard.departmentOf(me.userId());
            if (dept != null) {
                where.add("(p.department_id = :dept or p.department_id is null)");
                params.addValue("dept", dept);
            }
        }
        if (date != null && !date.isBlank()) {
            LocalDate day = Times.parseDate(date, "date");
            where.add("a.start_at >= :from and a.start_at < :to");
            params.addValue("from", Times.ts(Times.startOfDay(day)));
            params.addValue("to", Times.ts(Times.startOfDay(day.plusDays(1))));
        }
        if (doctorId != null) {
            where.add("a.doctor_id = :doctorId");
            params.addValue("doctorId", doctorId);
        }
        if (status != null && !status.isBlank()) {
            where.add("a.status = :status");
            params.addValue("status", status.trim().toUpperCase());
        }
        if (patientId != null) {
            where.add("a.patient_id = :patientId");
            params.addValue("patientId", patientId);
        }
        String whereSql = where.isEmpty() ? "" : " where " + String.join(" and ", where);
        int size = Math.clamp(limit, 1, 100);
        params.addValue("limit", size).addValue("offset", (Math.max(page, 1) - 1) * size);

        Integer total = jdbc.queryForObject("""
                select count(*) from appointment a join patient p on p.patient_id = a.patient_id""" + whereSql,
                params, Integer.class);
        List<Map<String, Object>> items = jdbc.query(
                AppointmentQueries.SELECT_APPOINTMENT + whereSql + " order by a.start_at desc limit :limit offset :offset",
                params, (rs, i) -> AppointmentQueries.toAppointment(rs));
        return Map.of("items", items, "total", total == null ? 0 : total);
    }

    /**
     * Tạo lịch tái khám. Dùng khung có sẵn (slotId) hoặc tạo khung mới ngay trong cùng giao dịch
     * (biểu mẫu "Tạo khung và lịch đầu").
     */
    @Transactional
    public Map<String, Object> create(String patientIdRaw, String slotIdRaw, SlotInput newSlot, String preparationNote) {
        AuthUser me = guard.requireRole(Role.STAFF);
        if (patientIdRaw == null || patientIdRaw.isBlank()) {
            throw Times.invalid("patientId", "Vui lòng chọn bệnh nhân");
        }
        long patientId = parseId(patientIdRaw, "patientId");
        if (!guard.canAccessPatient(patientId)) {
            throw Times.invalid("patientId", "Bệnh nhân không tồn tại hoặc không thuộc khoa của bạn");
        }
        if (preparationNote != null && preparationNote.length() > 2000) {
            throw Times.invalid("preparationNote", "Hướng dẫn chuẩn bị tối đa 2000 ký tự");
        }

        long slotId;
        if (slotIdRaw != null && !slotIdRaw.isBlank()) {
            slotId = parseId(slotIdRaw, "slotId");
        } else if (newSlot != null) {
            slotId = insertSlot(me, newSlot);
            audit.record(me.userId(), "SLOT_CREATE", "appointment_slot", slotId, null);
        } else {
            throw Times.invalid("slotId", "Vui lòng chọn khung giờ");
        }

        AppointmentQueries.SlotRow slot = q.lockSlot(slotId);
        if (slot == null) {
            throw Times.invalid("slotId", "Khung giờ không tồn tại");
        }
        // Khung có sẵn cũng phải của bác sĩ trong khoa nhân viên (khung mới đã kiểm ở insertSlot).
        checkDoctor(me, slot.doctorId());
        if (!slot.open() || !slot.startAt().isAfter(Instant.now()) || q.slotTaken(slotId)) {
            throw slotTaken();
        }
        if (q.patientBusy(patientId, slot.startAt(), slot.endAt(), null)) {
            throw patientConflict();
        }
        long id = insertAppointment(patientId, slot, preparationNote, null, me.userId());
        audit.record(me.userId(), "APPOINTMENT_CREATE", "appointment", id, null);
        notifications.send(q.patientUserId(patientId), "APPOINTMENT_CREATED",
                "Bạn có lịch tái khám lúc " + Times.label(slot.startAt()) + " tại " + slot.location(),
                "APPOINTMENT", id);
        return q.appointment(id);
    }

    /** Dùng chung cho tạo lịch và duyệt đổi lịch; khung đã được khóa và kiểm tra trước. */
    long insertAppointment(long patientId, AppointmentQueries.SlotRow slot, String preparationNote,
                           Long previousAppointmentId, long createdBy) {
        try {
            return jdbc.queryForObject("""
                    insert into appointment (patient_id, slot_id, doctor_id, start_at, end_at, preparation_note,
                                             previous_appointment_id, created_by)
                    values (:pid, :sid, :doctor, :s, :e, :note, :prev, :by) returning appointment_id""",
                    new MapSqlParameterSource()
                            .addValue("pid", patientId)
                            .addValue("sid", slot.id())
                            .addValue("doctor", slot.doctorId())
                            .addValue("s", Times.ts(slot.startAt()))
                            .addValue("e", Times.ts(slot.endAt()))
                            .addValue("note", preparationNote == null || preparationNote.isBlank() ? null : preparationNote.trim())
                            .addValue("prev", previousAppointmentId)
                            .addValue("by", createdBy),
                    Long.class);
        } catch (DataIntegrityViolationException e) {
            if (Times.violates(e, "ex_appt_patient_overlap")) {
                throw patientConflict();
            }
            if (Times.violates(e, "uq_appointment_slot_taken")) {
                throw slotTaken();
            }
            throw e;
        }
    }

    static ApiException slotTaken() {
        return new ApiException(HttpStatus.CONFLICT, "SLOT_TAKEN",
                "Khung giờ không còn trống, vui lòng chọn khung khác",
                Map.of("slotId", "Khung giờ không còn trống"));
    }

    static ApiException patientConflict() {
        return new ApiException(HttpStatus.CONFLICT, "PATIENT_CONFLICT",
                "Bệnh nhân đã có lịch khác trùng giờ, vui lòng chọn lại",
                Map.of("slotId", "Bệnh nhân đã có lịch trùng giờ"));
    }

    /** Hoàn tất / Không đến / Hủy. Chỉ đổi được lịch đang "Đã xác nhận", không sửa ngược. */
    @Transactional
    public Map<String, Object> updateStatus(long appointmentId, String status, String reason) {
        AuthUser me = guard.requireRole(Role.STAFF);
        String target = status == null ? "" : status.trim().toUpperCase();
        if (!FINAL_STATUSES.contains(target)) {
            throw Times.invalid("status", "Trạng thái không hợp lệ");
        }
        String cleanReason = reason == null || reason.isBlank() ? null : reason.trim();
        if ("CANCELLED".equals(target) && cleanReason == null) {
            throw Times.invalid("reason", "Vui lòng nhập lý do hủy lịch");
        }
        if ("NO_SHOW".equals(target) && cleanReason == null) {
            cleanReason = "Bệnh nhân không đến khám";
        }
        if (cleanReason != null && cleanReason.length() > 255) {
            throw Times.invalid("reason", "Lý do tối đa 255 ký tự");
        }
        Map<String, Object> current = q.appointment(appointmentId);
        if (current == null) {
            throw ApiException.notFound("APPOINTMENT_NOT_FOUND", "Không tìm thấy lịch hẹn");
        }
        guard.checkPatient(Long.parseLong((String) current.get("patientId")));

        int rows = jdbc.update("""
                update appointment
                   set status = :status, status_reason = :reason, status_changed_by = :by, status_changed_at = now(),
                       row_version = row_version + 1
                 where appointment_id = :id and status = 'CONFIRMED'""",
                new MapSqlParameterSource()
                        .addValue("status", target)
                        .addValue("reason", cleanReason)
                        .addValue("by", me.userId())
                        .addValue("id", appointmentId));
        if (rows == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE",
                    "Chỉ cập nhật được lịch đang ở trạng thái “Đã xác nhận”");
        }
        if ("CANCELLED".equals(target)) {
            // đề nghị đổi lịch đang chờ của lịch này không còn ý nghĩa
            jdbc.update("""
                    update reschedule_request
                       set status = 'REJECTED', decision_reason = 'Lịch hẹn đã bị hủy', decided_by = :by, decided_at = now(),
                           row_version = row_version + 1
                     where appointment_id = :id and status = 'PENDING'""",
                    new MapSqlParameterSource("by", me.userId()).addValue("id", appointmentId));
            notifications.expireBySource("APPOINTMENT", appointmentId);
            notifications.expireRescheduleForAppointment(appointmentId);
            Long patientId = Long.parseLong((String) current.get("patientId"));
            notifications.send(q.patientUserId(patientId), "APPOINTMENT_CHANGED",
                    "Lịch tái khám lúc " + Times.label(Instant.parse((String) current.get("startAt"))) + " đã bị hủy",
                    "APPOINTMENT", appointmentId, 1, "CANCELLED");
        }
        audit.record(me.userId(), "APPOINTMENT_" + target, "appointment", appointmentId, cleanReason);
        return q.appointment(appointmentId);
    }

    /** Khối "Lịch sử thao tác" trên UI-10. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> activity(int limit) {
        AuthUser me = guard.requireRole(Role.STAFF);
        Long dept = guard.departmentOf(me.userId());
        return jdbc.query("""
                select l.audit_id, l.action, l.reason, l.created_at, l.entity_type, l.entity_id,
                       actor.full_name as actor_name, p.full_name as patient_name, p.patient_code,
                       coalesce(a.start_at, s.start_at) as start_at
                  from audit_log l
                  left join app_user actor on actor.user_id = l.actor_id
                  left join reschedule_request r on l.entity_type = 'reschedule_request' and r.request_id = l.entity_id
                  left join appointment a on a.appointment_id = case when l.entity_type = 'appointment' then l.entity_id
                                                                     else r.appointment_id end
                  left join appointment_slot s on l.entity_type = 'appointment_slot' and s.slot_id = l.entity_id
                  left join app_user sd on sd.user_id = s.doctor_id
                  left join patient p on p.patient_id = a.patient_id
                 where l.entity_type in ('appointment', 'appointment_slot', 'reschedule_request')
                   and (cast(:dept as bigint) is null
                        or (l.entity_type = 'appointment_slot' and sd.department_id = :dept)
                        or (l.entity_type <> 'appointment_slot' and (p.department_id is null or p.department_id = :dept)))
                 order by l.created_at desc, l.audit_id desc
                 limit :limit""",
                new MapSqlParameterSource("dept", dept).addValue("limit", Math.clamp(limit, 1, 200)),
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", String.valueOf(rs.getLong("audit_id")));
                    m.put("at", Times.iso(rs.getTimestamp("created_at")));
                    m.put("action", rs.getString("action"));
                    m.put("reason", rs.getString("reason"));
                    m.put("actorName", rs.getString("actor_name"));
                    m.put("entityType", rs.getString("entity_type"));
                    m.put("entityId", String.valueOf(rs.getLong("entity_id")));
                    m.put("patientName", rs.getString("patient_name"));
                    m.put("patientCode", rs.getString("patient_code"));
                    m.put("startAt", Times.iso(rs.getTimestamp("start_at")));
                    return m;
                });
    }

    static long parseId(String raw, String field) {
        try {
            return Long.parseLong(raw.trim());
        } catch (NumberFormatException e) {
            throw Times.invalid(field, "Mã không hợp lệ");
        }
    }
}
