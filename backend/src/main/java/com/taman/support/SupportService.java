package com.taman.support;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.account.Role;
import com.taman.audit.AuditService;
import com.taman.auth.AccessGuard;
import com.taman.auth.AuthUser;
import com.taman.auth.CurrentUser;
import com.taman.common.ApiException;
import com.taman.notification.NotificationService;

/**
 * UI-06 (bệnh nhân gửi, theo dõi, bổ sung) và UI-11 (nhân viên tiếp nhận, chuyển, phản hồi, hoàn tất;
 * bác sĩ xử lý yêu cầu được chuyển cho mình).
 * Trạng thái: PENDING (Chờ tiếp nhận) → IN_PROGRESS (Đang xử lý) → RESOLVED (Đã xử lý).
 */
@Service
public class SupportService {

    static final Set<String> TYPES = Set.of("ADMIN", "CARE", "REMOTE");
    static final Set<String> STATUSES = Set.of("PENDING", "IN_PROGRESS", "RESOLVED");
    static final int MAX_CONTENT = 2000;

    private final NamedParameterJdbcTemplate jdbc;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationService notifications;

    public SupportService(NamedParameterJdbcTemplate jdbc, AccessGuard guard, AuditService audit,
                          NotificationService notifications) {
        this.jdbc = jdbc;
        this.guard = guard;
        this.audit = audit;
        this.notifications = notifications;
    }

    private static final String SELECT = """
            select r.request_id, r.request_code, r.patient_id, p.patient_code, p.full_name as patient_name,
                   r.type, r.content, r.status, r.related_appointment_id,
                   a.start_at as appt_start, s.location as appt_location, ad.full_name as appt_doctor,
                   r.assignee_id, asg.full_name as assignee_name, asg.role as assignee_role,
                   r.created_at, r.resolved_at,
                   exists (select 1 from support_message m where m.request_id = r.request_id and m.kind = 'REPLY') as has_reply
              from support_request r
              join patient p on p.patient_id = r.patient_id
              left join appointment a on a.appointment_id = r.related_appointment_id
              left join appointment_slot s on s.slot_id = a.slot_id
              left join app_user ad on ad.user_id = a.doctor_id
              left join app_user asg on asg.user_id = r.assignee_id
            """;

    private Map<String, Object> mapRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(rs.getLong("request_id")));
        m.put("code", rs.getString("request_code"));
        m.put("patientId", String.valueOf(rs.getLong("patient_id")));
        m.put("patientCode", rs.getString("patient_code"));
        m.put("patientName", rs.getString("patient_name"));
        m.put("type", rs.getString("type"));
        m.put("content", rs.getString("content"));
        m.put("status", rs.getString("status"));
        long apptId = rs.getLong("related_appointment_id");
        if (rs.wasNull()) {
            m.put("appointmentId", null);
            m.put("appointment", null);
        } else {
            m.put("appointmentId", String.valueOf(apptId));
            Map<String, Object> appt = new LinkedHashMap<>();
            appt.put("startAt", rs.getTimestamp("appt_start") == null ? null
                    : rs.getTimestamp("appt_start").toInstant().toString());
            appt.put("location", rs.getString("appt_location"));
            appt.put("doctorName", rs.getString("appt_doctor"));
            m.put("appointment", appt);
        }
        long assignee = rs.getLong("assignee_id");
        m.put("assigneeId", rs.wasNull() ? null : String.valueOf(assignee));
        m.put("assigneeName", rs.getString("assignee_name"));
        m.put("assigneeRole", rs.getString("assignee_role"));
        m.put("hasReply", rs.getBoolean("has_reply"));
        m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
        m.put("resolvedAt", rs.getTimestamp("resolved_at") == null ? null
                : rs.getTimestamp("resolved_at").toInstant().toString());
        return m;
    }

    // ------------------------------------------------------------------ đọc

    @Transactional(readOnly = true)
    public Map<String, Object> list(String type, String status, Long assigneeId, int page, int limit) {
        AuthUser me = guard.requireRole(Role.PATIENT, Role.STAFF, Role.DOCTOR);
        List<String> where = new ArrayList<>();
        MapSqlParameterSource params = new MapSqlParameterSource();
        if (me.is(Role.PATIENT)) {
            where.add("r.patient_id = :myPid");
            params.addValue("myPid", guard.currentPatientId());
        } else if (me.is(Role.DOCTOR)) {
            // Bác sĩ chỉ thấy yêu cầu đang được chuyển cho mình (TC-3.4-01).
            where.add("r.assignee_id = :me");
            params.addValue("me", me.userId());
        } else {
            Long dept = guard.departmentOf(me.userId());
            if (dept != null) {
                where.add("(p.department_id is null or p.department_id = :dept)");
                params.addValue("dept", dept);
            }
        }
        String scopeSql = where.isEmpty() ? "" : " where " + String.join(" and ", where);
        if (type != null && !type.isBlank()) {
            if (!TYPES.contains(type.toUpperCase())) {
                throw invalid("type", "Loại yêu cầu không hợp lệ");
            }
            where.add("r.type = :type");
            params.addValue("type", type.toUpperCase());
        }
        if ("OPEN".equalsIgnoreCase(status)) {
            // "Chưa hoàn tất" ở UI-11: chờ tiếp nhận + đang xử lý.
            where.add("r.status <> 'RESOLVED'");
        } else if (status != null && !status.isBlank()) {
            if (!STATUSES.contains(status.toUpperCase())) {
                throw invalid("status", "Trạng thái không hợp lệ");
            }
            where.add("r.status = :status");
            params.addValue("status", status.toUpperCase());
        }
        if (assigneeId != null) {
            where.add("r.assignee_id = :assignee");
            params.addValue("assignee", assigneeId);
        }
        String whereSql = where.isEmpty() ? "" : " where " + String.join(" and ", where);
        int size = Math.clamp(limit, 1, 100);
        int current = Math.max(page, 1);
        params.addValue("limit", size).addValue("offset", (current - 1) * size);

        Integer total = jdbc.queryForObject(
                "select count(*) from support_request r join patient p on p.patient_id = r.patient_id" + whereSql,
                params, Integer.class);
        List<Map<String, Object>> items = jdbc.query(SELECT + whereSql
                + " order by r.created_at desc, r.request_id desc limit :limit offset :offset",
                params, (rs, i) -> mapRow(rs));
        if (me.is(Role.PATIENT) && !items.isEmpty()) {
            // Bệnh nhân xem luôn khối Trao đổi của từng yêu cầu (gom 1 truy vấn thay vì N+1).
            List<Long> reqIds = items.stream().map(it -> Long.parseLong((String) it.get("id"))).toList();
            Map<Long, List<Map<String, Object>>> byReq = messagesByRequestIds(reqIds);
            for (Map<String, Object> item : items) {
                long rid = Long.parseLong((String) item.get("id"));
                item.put("messages", byReq.getOrDefault(rid, List.of()));
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total == null ? 0 : total);
        result.put("page", current);
        result.put("limit", size);
        Map<String, Object> counts = jdbc.queryForMap(
                "select count(*) filter (where r.status = 'PENDING') as pending,"
                        + " count(*) filter (where r.status = 'IN_PROGRESS') as in_progress"
                        + " from support_request r join patient p on p.patient_id = r.patient_id" + scopeSql,
                params);
        result.put("counts", Map.of(
                "pending", ((Number) counts.get("pending")).intValue(),
                "inProgress", ((Number) counts.get("in_progress")).intValue()));
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(long id) {
        Map<String, Object> request = load(id);
        request.put("messages", messages(id));
        request.put("assignments", assignments(id));
        return request;
    }

    /** Người nhận có thể chọn ở ô "Chuyển cho" và bộ lọc Phụ trách. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> assignees() {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        // Chỉ chuyển trong khoa của người đang thao tác (người chưa gán khoa thì thấy tất cả).
        return jdbc.query("""
                select u.user_id, u.full_name, u.role, d.name as department_name
                  from app_user u
                  left join department d on d.department_id = u.department_id
                 where u.role in ('STAFF', 'DOCTOR') and u.is_active = true
                   and (cast(:dept as bigint) is null or u.department_id = :dept)
                 order by u.role desc, u.full_name""",
                new MapSqlParameterSource("dept", guard.departmentOf(me.userId())), (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", String.valueOf(rs.getLong("user_id")));
            m.put("fullName", rs.getString("full_name"));
            m.put("role", rs.getString("role"));
            m.put("departmentName", rs.getString("department_name"));
            return m;
        });
    }

    private Map<String, Object> load(long id) {
        List<Map<String, Object>> rows = jdbc.query(SELECT + " where r.request_id = :id",
                new MapSqlParameterSource("id", id), (rs, i) -> mapRow(rs));
        if (rows.isEmpty()) {
            throw notFound();
        }
        Map<String, Object> request = rows.get(0);
        AuthUser me = CurrentUser.get();
        boolean allowed = switch (me.role()) {
            case PATIENT, STAFF -> guard.canAccessPatient(Long.parseLong((String) request.get("patientId")));
            case DOCTOR -> String.valueOf(me.userId()).equals(request.get("assigneeId"));
            case ADMIN -> false;
        };
        if (!allowed) {
            // Không để lộ là yêu cầu có tồn tại.
            throw notFound();
        }
        return request;
    }

    private List<Map<String, Object>> messages(long requestId) {
        return messagesByRequestIds(List.of(requestId)).getOrDefault(requestId, List.of());
    }

    private Map<Long, List<Map<String, Object>>> messagesByRequestIds(List<Long> requestIds) {
        if (requestIds == null || requestIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, List<Map<String, Object>>> grouped = new LinkedHashMap<>();
        jdbc.query("""
                select m.request_id, m.message_id, m.kind, m.body, m.created_at, m.author_id, u.full_name, u.role
                  from support_message m join app_user u on u.user_id = m.author_id
                 where m.request_id in (:ids) order by m.request_id, m.created_at, m.message_id""",
                new MapSqlParameterSource("ids", requestIds), rs -> {
                    long rid = rs.getLong("request_id");
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", String.valueOf(rs.getLong("message_id")));
                    m.put("kind", rs.getString("kind"));
                    m.put("body", rs.getString("body"));
                    m.put("authorId", String.valueOf(rs.getLong("author_id")));
                    m.put("authorName", rs.getString("full_name"));
                    m.put("authorRole", rs.getString("role"));
                    m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                    grouped.computeIfAbsent(rid, k -> new ArrayList<>()).add(m);
                });
        return grouped;
    }

    private List<Map<String, Object>> assignments(long requestId) {
        return jdbc.query("""
                select l.log_id, l.action, l.reason, l.acted_at,
                       f.full_name as from_name, t.full_name as to_name, t.role as to_role, b.full_name as by_name
                  from support_assignment_log l
                  left join app_user f on f.user_id = l.from_user_id
                  join app_user t on t.user_id = l.to_user_id
                  join app_user b on b.user_id = l.acted_by
                 where l.request_id = :id order by l.acted_at, l.log_id""",
                new MapSqlParameterSource("id", requestId), (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", String.valueOf(rs.getLong("log_id")));
                    m.put("action", rs.getString("action"));
                    m.put("fromName", rs.getString("from_name"));
                    m.put("toName", rs.getString("to_name"));
                    m.put("toRole", rs.getString("to_role"));
                    m.put("reason", rs.getString("reason"));
                    m.put("actedByName", rs.getString("by_name"));
                    m.put("actedAt", rs.getTimestamp("acted_at").toInstant().toString());
                    return m;
                });
    }

    // ------------------------------------------------------------------ bệnh nhân

    @Transactional
    public Map<String, Object> create(String type, String content, Long appointmentId) {
        AuthUser me = guard.requireRole(Role.PATIENT);
        long patientId = guard.currentPatientId();
        Map<String, String> errors = new LinkedHashMap<>();
        if (type == null || type.isBlank()) {
            errors.put("type", "Vui lòng chọn loại yêu cầu");
        } else if (!TYPES.contains(type.toUpperCase())) {
            errors.put("type", "Loại yêu cầu không hợp lệ");
        }
        String body = content == null ? "" : content.trim();
        if (body.isEmpty()) {
            errors.put("content", "Vui lòng nhập nội dung yêu cầu");
        } else if (body.length() > MAX_CONTENT) {
            errors.put("content", "Nội dung tối đa " + MAX_CONTENT + " ký tự");
        }
        if (appointmentId != null) {
            Integer own = jdbc.queryForObject(
                    "select count(*) from appointment where appointment_id = :a and patient_id = :p",
                    new MapSqlParameterSource().addValue("a", appointmentId).addValue("p", patientId),
                    Integer.class);
            if (own == null || own == 0) {
                errors.put("appointmentId", "Lịch liên quan không hợp lệ");
            }
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", errors);
        }
        Long id = jdbc.queryForObject("""
                insert into support_request (patient_id, type, content, related_appointment_id, created_by)
                values (:p, :type, :content, :appt, :by) returning request_id""",
                new MapSqlParameterSource()
                        .addValue("p", patientId)
                        .addValue("type", type.toUpperCase())
                        .addValue("content", body)
                        .addValue("appt", appointmentId)
                        .addValue("by", me.userId()), Long.class);
        audit.record(me.userId(), "SUPPORT_CREATE", "support_request", id, null);
        Map<String, Object> created = load(id);
        created.put("messages", List.of());
        return created;
    }

    @Transactional
    public Map<String, Object> addSupplement(long id, String content) {
        AuthUser me = guard.requireRole(Role.PATIENT);
        Map<String, Object> request = lockAndLoad(id);
        if ("RESOLVED".equals(request.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE",
                    "Yêu cầu đã xử lý, không thể gửi bổ sung");
        }
        long messageId = addMessage(id, me.userId(), "PATIENT_ADDITION", content, "Vui lòng nhập nội dung bổ sung");
        audit.record(me.userId(), "SUPPORT_SUPPLEMENT", "support_message", messageId, null);
        Map<String, Object> updated = load(id);
        updated.put("messages", messages(id));
        return updated;
    }

    // ------------------------------------------------------------------ nhân viên / bác sĩ

    @Transactional
    public Map<String, Object> claim(long id) {
        AuthUser me = guard.requireRole(Role.STAFF);
        Map<String, Object> request = lockAndLoad(id);
        requireOpen(request);
        if (request.get("assigneeId") != null) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_ASSIGNED", "Yêu cầu đã có người phụ trách");
        }
        assign(id, null, me.userId(), "CLAIM", null, me.userId());
        return detail(id);
    }

    @Transactional
    public Map<String, Object> transfer(long id, Long toUserId, String reason) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        Map<String, String> errors = new LinkedHashMap<>();
        if (toUserId == null) {
            errors.put("toUserId", "Vui lòng chọn người nhận");
        }
        String why = reason == null ? "" : reason.trim();
        if (why.isEmpty()) {
            errors.put("reason", "Vui lòng nhập lý do chuyển");
        } else if (why.length() > 255) {
            errors.put("reason", "Lý do tối đa 255 ký tự");
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", errors);
        }
        Map<String, Object> request = lockAndLoad(id);
        requireOpen(request);
        List<String> roles = jdbc.queryForList("""
                select role from app_user where user_id = :u and is_active = true and role in ('STAFF', 'DOCTOR')
                   and (cast(:dept as bigint) is null or department_id = :dept)""",
                new MapSqlParameterSource("u", toUserId).addValue("dept", guard.departmentOf(me.userId())),
                String.class);
        if (roles.isEmpty()) {
            throw invalid("toUserId", "Người nhận không hợp lệ");
        }
        if (String.valueOf(toUserId).equals(request.get("assigneeId"))) {
            throw invalid("toUserId", "Người nhận đang phụ trách yêu cầu này");
        }
        Long from = request.get("assigneeId") == null ? null : Long.parseLong((String) request.get("assigneeId"));
        assign(id, from, toUserId, "TRANSFER", why, me.userId());
        if (me.is(Role.DOCTOR)) {
            // Bác sĩ chuyển đi thì yêu cầu rời hàng đợi của mình; trả về bản tóm tắt thay vì 404.
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", String.valueOf(id));
            result.put("transferredTo", String.valueOf(toUserId));
            return result;
        }
        return detail(id);
    }

    @Transactional
    public Map<String, Object> reply(long id, String content) {
        return respond(id, content, "REPLY", "Vui lòng nhập nội dung phản hồi");
    }

    @Transactional
    public Map<String, Object> requestInfo(long id, String content) {
        return respond(id, content, "INFO_REQUEST", "Vui lòng nhập nội dung cần bổ sung");
    }

    private Map<String, Object> respond(long id, String content, String kind, String emptyMessage) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        if (content == null || content.isBlank()) {
            throw invalid("content", emptyMessage);
        }
        Map<String, Object> request = lockAndLoad(id);
        requireOpen(request);
        if (request.get("assigneeId") == null) {
            // Nhân viên phản hồi yêu cầu chưa ai nhận thì coi như tự tiếp nhận.
            assign(id, null, me.userId(), "CLAIM", null, me.userId());
        } else if (me.is(Role.STAFF) && !"STAFF".equals(request.get("assigneeRole"))) {
            throw new ApiException(HttpStatus.CONFLICT, "ASSIGNED_TO_DOCTOR",
                    "Yêu cầu đang do bác sĩ phụ trách. Chuyển lại về nhân viên trước khi phản hồi.");
        }
        long messageId = addMessage(id, me.userId(), kind, content, emptyMessage);
        audit.record(me.userId(), "REPLY".equals(kind) ? "SUPPORT_REPLY" : "SUPPORT_INFO_REQUEST",
                "support_message", messageId, null);
        Long patientUser = jdbc.queryForObject("""
                select p.user_id from support_request r join patient p on p.patient_id = r.patient_id
                 where r.request_id = :id""", new MapSqlParameterSource("id", id), Long.class);
        String title = "REPLY".equals(kind)
                ? "Yêu cầu " + request.get("code") + " đã có phản hồi"
                : "Yêu cầu " + request.get("code") + " cần bạn bổ sung thông tin";
        notifications.send(patientUser, "SUPPORT_REPLY", title, "SUPPORT_REQUEST", id, 1, "M" + messageId);
        return detail(id);
    }

    @Transactional
    public Map<String, Object> complete(long id) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        Map<String, Object> request = lockAndLoad(id);
        requireOpen(request);
        if (request.get("assigneeId") == null) {
            throw new ApiException(HttpStatus.CONFLICT, "NO_ASSIGNEE", "Yêu cầu chưa có người phụ trách");
        }
        if (me.is(Role.STAFF) && !"STAFF".equals(request.get("assigneeRole"))) {
            throw new ApiException(HttpStatus.CONFLICT, "ASSIGNED_TO_DOCTOR",
                    "Yêu cầu đang do bác sĩ phụ trách, bác sĩ sẽ hoàn tất.");
        }
        if (!Boolean.TRUE.equals(request.get("hasReply"))) {
            throw new ApiException(HttpStatus.CONFLICT, "NO_REPLY", "Cần gửi phản hồi trước khi hoàn tất");
        }
        jdbc.update("""
                update support_request set status = 'RESOLVED', resolved_by = :by, resolved_at = now(),
                       row_version = row_version + 1
                 where request_id = :id""", new MapSqlParameterSource().addValue("by", me.userId()).addValue("id", id));
        audit.record(me.userId(), "SUPPORT_RESOLVE", "support_request", id, null);
        return detail(id);
    }

    // ------------------------------------------------------------------ phụ trợ

    private Map<String, Object> lockAndLoad(long id) {
        jdbc.query("select request_id from support_request where request_id = :id for update",
                new MapSqlParameterSource("id", id), rs -> null);
        return load(id);
    }

    private void requireOpen(Map<String, Object> request) {
        if ("RESOLVED".equals(request.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "Yêu cầu đã xử lý, chỉ xem được");
        }
    }

    private void assign(long id, Long from, long to, String action, String reason, long by) {
        jdbc.update("""
                update support_request set assignee_id = :to, status = 'IN_PROGRESS', row_version = row_version + 1
                 where request_id = :id""", new MapSqlParameterSource().addValue("to", to).addValue("id", id));
        jdbc.update("""
                insert into support_assignment_log (request_id, action, from_user_id, to_user_id, reason, acted_by)
                values (:id, :action, :from, :to, :reason, :by)""",
                new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("action", action)
                        .addValue("from", from)
                        .addValue("to", to)
                        .addValue("reason", reason)
                        .addValue("by", by));
        audit.record(by, "CLAIM".equals(action) ? "SUPPORT_CLAIM" : "SUPPORT_TRANSFER", "support_request", id, null);
    }

    private long addMessage(long requestId, long authorId, String kind, String content, String emptyMessage) {
        String body = content == null ? "" : content.trim();
        if (body.isEmpty()) {
            throw invalid("content", emptyMessage);
        }
        if (body.length() > MAX_CONTENT) {
            throw invalid("content", "Nội dung tối đa " + MAX_CONTENT + " ký tự");
        }
        Long id = jdbc.queryForObject("""
                insert into support_message (request_id, author_id, kind, body)
                values (:r, :a, :k, :b) returning message_id""",
                new MapSqlParameterSource().addValue("r", requestId).addValue("a", authorId)
                        .addValue("k", kind).addValue("b", body), Long.class);
        return id == null ? 0 : id;
    }

    private static ApiException invalid(String field, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message, Map.of(field, message));
    }

    private static ApiException notFound() {
        return ApiException.notFound("SUPPORT_REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu hỗ trợ");
    }
}
