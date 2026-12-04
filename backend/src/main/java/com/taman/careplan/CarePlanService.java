package com.taman.careplan;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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

@Service
public class CarePlanService {

    private final NamedParameterJdbcTemplate jdbc;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationService notifications;

    public CarePlanService(NamedParameterJdbcTemplate jdbc, AccessGuard guard,
                          AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.guard = guard;
        this.audit = audit;
        this.notifications = notifications;
    }

    public record ItemInput(String title, String description, String schedule, Integer sortOrder) {}

    @Transactional(readOnly = true)
    public Map<String, Object> list(Long patientId, String status, int page, int limit) {
        AuthUser me = guard.requireRole(Role.DOCTOR, Role.PATIENT);
        
        MapSqlParameterSource params = new MapSqlParameterSource();
        List<String> where = new ArrayList<>();
        
        if (me.is(Role.PATIENT)) {
            long myPatientId = guard.currentPatientId();
            where.add("cp.patient_id = :pid");
            where.add("cp.status <> 'DRAFT'");
            params.addValue("pid", myPatientId);
        } else {
            where.add("EXISTS (SELECT 1 FROM doctor_patient dp WHERE dp.patient_id = cp.patient_id AND dp.doctor_id = :me AND dp.ended_at IS NULL)");
            params.addValue("me", me.userId());
        }
        
        if (patientId != null) {
            where.add("cp.patient_id = :filterPid");
            params.addValue("filterPid", patientId);
        }
        
        if (status != null && !status.isBlank()) {
            where.add("cp.status = :status");
            params.addValue("status", status.toUpperCase());
        }
        
        String whereSql = where.isEmpty() ? "" : " WHERE " + String.join(" AND ", where);
        int size = Math.clamp(limit, 1, 100);
        params.addValue("limit", size).addValue("offset", (Math.max(page, 1) - 1) * size);
        
        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM care_plan cp JOIN patient p ON p.patient_id = cp.patient_id" + whereSql,
            params, Integer.class);
        
        List<Map<String, Object>> items = jdbc.query("""
            SELECT cp.plan_id, cp.version_no, cp.patient_id, p.patient_code, p.full_name as patient_name,
                   cp.title, cp.status, cp.start_date, cp.end_date, cp.effective_date,
                   cp.created_at, cp.published_at,
                   creator.full_name as created_by_name
            FROM care_plan cp
            JOIN patient p ON p.patient_id = cp.patient_id
            LEFT JOIN app_user creator ON creator.user_id = cp.created_by
            """ + whereSql + " ORDER BY cp.created_at DESC LIMIT :limit OFFSET :offset",
            params, (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("planId", String.valueOf(rs.getLong("plan_id")));
                m.put("versionNo", rs.getInt("version_no"));
                m.put("patientId", String.valueOf(rs.getLong("patient_id")));
                m.put("patientCode", rs.getString("patient_code"));
                m.put("patientName", rs.getString("patient_name"));
                m.put("title", rs.getString("title"));
                m.put("status", rs.getString("status"));
                m.put("startDate", rs.getDate("start_date").toString());
                m.put("endDate", rs.getDate("end_date") != null ? rs.getDate("end_date").toString() : null);
                m.put("effectiveDate", rs.getDate("effective_date") != null ? 
                      rs.getDate("effective_date").toString() : null);
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                m.put("publishedAt", rs.getTimestamp("published_at") != null ?
                      rs.getTimestamp("published_at").toInstant().toString() : null);
                m.put("createdByName", rs.getString("created_by_name"));
                return m;
            });
        
        return Map.of("items", items, "total", total == null ? 0 : total, "page", page, "limit", size);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(long planId) {
        guard.requireRole(Role.DOCTOR, Role.PATIENT);
        List<Map<String, Object>> rows = jdbc.query("""
            SELECT cp.plan_id, cp.root_plan_id, cp.version_no, cp.patient_id, 
                   p.patient_code, p.full_name as patient_name,
                   cp.visit_id, v.visit_date, cp.title, cp.status, cp.start_date, cp.end_date, 
                   cp.effective_date, cp.change_reason,
                   cp.created_at, cp.published_at, cp.updated_at,
                   creator.full_name as created_by_name,
                   publisher.full_name as published_by_name
            FROM care_plan cp
            JOIN patient p ON p.patient_id = cp.patient_id
            LEFT JOIN visit v ON v.visit_id = cp.visit_id
            LEFT JOIN app_user creator ON creator.user_id = cp.created_by
            LEFT JOIN app_user publisher ON publisher.user_id = cp.published_by
            WHERE cp.plan_id = :id
            """, new MapSqlParameterSource("id", planId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("planId", String.valueOf(rs.getLong("plan_id")));
                m.put("rootPlanId", rs.getObject("root_plan_id") != null ? 
                      String.valueOf(rs.getLong("root_plan_id")) : null);
                m.put("versionNo", rs.getInt("version_no"));
                m.put("patientId", String.valueOf(rs.getLong("patient_id")));
                m.put("patientCode", rs.getString("patient_code"));
                m.put("patientName", rs.getString("patient_name"));
                m.put("visitId", String.valueOf(rs.getLong("visit_id")));
                m.put("visitDate", rs.getDate("visit_date") != null ? rs.getDate("visit_date").toString() : null);
                m.put("title", rs.getString("title"));
                m.put("status", rs.getString("status"));
                m.put("startDate", rs.getDate("start_date").toString());
                m.put("endDate", rs.getDate("end_date") != null ? rs.getDate("end_date").toString() : null);
                m.put("effectiveDate", rs.getDate("effective_date") != null ? 
                      rs.getDate("effective_date").toString() : null);
                m.put("changeReason", rs.getString("change_reason"));
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                m.put("publishedAt", rs.getTimestamp("published_at") != null ?
                      rs.getTimestamp("published_at").toInstant().toString() : null);
                m.put("updatedAt", rs.getTimestamp("updated_at").toInstant().toString());
                m.put("createdByName", rs.getString("created_by_name"));
                m.put("publishedByName", rs.getString("published_by_name"));
                return m;
            });
        
        if (rows.isEmpty()) {
            throw ApiException.notFound("PLAN_NOT_FOUND", "Không tìm thấy kế hoạch chăm sóc");
        }
        
        Map<String, Object> plan = rows.get(0);
        guard.checkPatient(Long.parseLong((String) plan.get("patientId")));
        if (com.taman.auth.CurrentUser.get().is(Role.PATIENT) && "DRAFT".equals(plan.get("status"))) {
            // Bệnh nhân không thấy kế hoạch chưa ban hành.
            throw ApiException.notFound("PLAN_NOT_FOUND", "Không tìm thấy kế hoạch chăm sóc");
        }
        
        // Lấy danh sách hạng mục
        List<Map<String, Object>> careItems = jdbc.query("""
            SELECT item_id, title, description, schedule, sort_order, copied_from_item_id
            FROM care_item
            WHERE plan_id = :id
            ORDER BY sort_order, item_id
            """, new MapSqlParameterSource("id", planId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("itemId", String.valueOf(rs.getLong("item_id")));
                m.put("title", rs.getString("title"));
                m.put("description", rs.getString("description"));
                m.put("schedule", rs.getString("schedule"));
                m.put("sortOrder", rs.getInt("sort_order"));
                m.put("copiedFromItemId", rs.getObject("copied_from_item_id") != null ?
                      String.valueOf(rs.getLong("copied_from_item_id")) : null);
                return m;
            });
        
        plan.put("items", careItems);
        
        return plan;
    }

    @Transactional
    public Map<String, Object> create(long patientId, long visitId, String title,
                                     String startDate, String endDate, List<ItemInput> items) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        guard.checkPatient(patientId);
        
        // Lưu nháp được để trống tên và chưa có hạng mục (TC-3.3-04, TC-3.3-05); ban hành mới bắt buộc.
        Map<String, String> errors = new LinkedHashMap<>();
        
        if (title != null && title.trim().length() > 200) {
            errors.put("title", "Tiêu đề tối đa 200 ký tự");
        }
        
        LocalDate start = null;
        if (startDate == null || startDate.isBlank()) {
            errors.put("startDate", "Vui lòng nhập ngày bắt đầu");
        } else {
            try {
                start = LocalDate.parse(startDate);
            } catch (Exception e) {
                errors.put("startDate", "Định dạng ngày không hợp lệ (YYYY-MM-DD)");
            }
        }
        
        LocalDate end = null;
        if (endDate != null && !endDate.isBlank()) {
            try {
                end = LocalDate.parse(endDate);
                if (start != null && end.isBefore(start)) {
                    errors.put("endDate", "Ngày kết thúc không được trước ngày bắt đầu");
                }
            } catch (Exception e) {
                errors.put("endDate", "Định dạng ngày không hợp lệ (YYYY-MM-DD)");
            }
        }
        
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", 
                "Dữ liệu không hợp lệ", errors);
        }
        
        // Kiểm tra visit thuộc patient
        Integer count = jdbc.queryForObject(
            "SELECT COUNT(*) FROM visit WHERE visit_id = :vid AND patient_id = :pid",
            new MapSqlParameterSource().addValue("vid", visitId).addValue("pid", patientId),
            Integer.class);
        
        if (count == null || count == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VISIT",
                "Lần khám không tồn tại hoặc không thuộc bệnh nhân này",
                Map.of("visitId", "Vui lòng chọn lần khám hợp lệ"));
        }
        
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("pid", patientId)
            .addValue("vid", visitId)
            .addValue("title", title == null ? "" : title.trim())
            .addValue("start", start)
            .addValue("end", end)
            .addValue("by", me.userId());
        
        Long planId = jdbc.queryForObject("""
            INSERT INTO care_plan (patient_id, visit_id, title, status, 
                                  start_date, end_date, created_by)
            VALUES (:pid, :vid, :title, 'DRAFT', :start, :end, :by)
            RETURNING plan_id
            """, params, Long.class);
        
        insertItems(planId, items);
        
        audit.record(me.userId(), "PLAN_CREATE", "care_plan", planId, null);
        
        return detail(planId);
    }

    @Transactional
    public Map<String, Object> update(long planId, String title, String startDate, 
                                     String endDate, List<ItemInput> items) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        
        Map<String, Object> plan = detail(planId);
        
        if (!"DRAFT".equals(plan.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "PLAN_NOT_DRAFT",
                "Kế hoạch đã ban hành, hãy tạo phiên bản mới để sửa");
        }
        
        List<String> updates = new ArrayList<>();
        MapSqlParameterSource params = new MapSqlParameterSource().addValue("id", planId);
        LocalDate effStart = LocalDate.parse((String) plan.get("startDate"));
        LocalDate effEnd = plan.get("endDate") == null ? null : LocalDate.parse((String) plan.get("endDate"));
        
        if (title != null) {
            if (title.trim().length() > 200) {
                throw ApiException.validation(Map.of("title", "Tên kế hoạch tối đa 200 ký tự"));
            }
            updates.add("title = :title");
            params.addValue("title", title.trim());
        }
        
        if (startDate != null && !startDate.isBlank()) {
            try {
                LocalDate start = LocalDate.parse(startDate);
                effStart = start;
                updates.add("start_date = :start");
                params.addValue("start", start);
            } catch (Exception e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                    "Định dạng ngày bắt đầu không hợp lệ", Map.of("startDate", "YYYY-MM-DD"));
            }
        }
        
        if (endDate != null) {
            if (endDate.isBlank()) {
                effEnd = null;
                updates.add("end_date = NULL");
            } else {
                try {
                    LocalDate end = LocalDate.parse(endDate);
                    effEnd = end;
                    updates.add("end_date = :end");
                    params.addValue("end", end);
                } catch (Exception e) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                        "Định dạng ngày kết thúc không hợp lệ", Map.of("endDate", "YYYY-MM-DD"));
                }
            }
        }
        if (effEnd != null && effEnd.isBefore(effStart)) {
            throw ApiException.validation(Map.of("endDate", "Ngày kết thúc không được trước ngày bắt đầu"));
        }
        
        if (!updates.isEmpty()) {
            updates.add("updated_at = now()");
            jdbc.update("UPDATE care_plan SET " + String.join(", ", updates) + " WHERE plan_id = :id", params);
        }
        
        // items == null: giữ nguyên; danh sách rỗng: xóa hết (bản nháp cho phép, TC-3.3-05).
        if (items != null) {
            jdbc.update("DELETE FROM care_item WHERE plan_id = :id", 
                       new MapSqlParameterSource("id", planId));
            insertItems(planId, items);
        }
        
        audit.record(me.userId(), "PLAN_UPDATE", "care_plan", planId, null);
        
        return detail(planId);
    }

    @Transactional
    public Map<String, Object> publish(long planId) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        
        Map<String, Object> plan = detail(planId);
        
        if (!"DRAFT".equals(plan.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "PLAN_NOT_DRAFT",
                "Kế hoạch này đã được ban hành");
        }
        Map<String, String> errors = new LinkedHashMap<>();
        if (plan.get("title") == null || String.valueOf(plan.get("title")).isBlank()) {
            errors.put("title", "Vui lòng nhập tên kế hoạch");
        }
        if (((List<?>) plan.get("items")).isEmpty()) {
            errors.put("items", "Kế hoạch cần ít nhất 1 hạng mục chăm sóc");
        }
        if (!errors.isEmpty()) {
            throw ApiException.validation(errors);
        }
        
        long patientId = Long.parseLong((String) plan.get("patientId"));
        Long rootPlanId = plan.get("rootPlanId") != null ? 
                         Long.parseLong((String) plan.get("rootPlanId")) : planId;
        
        // Chuyển kế hoạch cũ sang SUPERSEDED
        jdbc.update("""
            UPDATE care_plan
            SET status = 'SUPERSEDED', updated_at = now()
            WHERE COALESCE(root_plan_id, plan_id) = :root AND status = 'ACTIVE'
            """, new MapSqlParameterSource("root", rootPlanId));
        
        // Ban hành kế hoạch mới
        jdbc.update("""
            UPDATE care_plan
            SET status = 'ACTIVE', published_by = :by, published_at = now(), 
                effective_date = CURRENT_DATE, updated_at = now()
            WHERE plan_id = :id
            """, new MapSqlParameterSource()
                .addValue("by", me.userId())
                .addValue("id", planId));
        
        audit.record(me.userId(), "PLAN_PUBLISH", "care_plan", planId, null);
        
        // Gửi thông báo cho bệnh nhân
        Long patientUserId = jdbc.queryForObject(
            "SELECT user_id FROM patient WHERE patient_id = :id",
            new MapSqlParameterSource("id", patientId), Long.class);
        
        if (patientUserId != null) {
            notifications.send(patientUserId, "CARE_PLAN_PUBLISHED",
                "Bác sĩ đã ban hành kế hoạch chăm sóc mới",
                "CARE_PLAN", planId);
        }
        
        return detail(planId);
    }

    @Transactional
    public Map<String, Object> createNewVersion(long planId, String changeReason) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        
        if (changeReason == null || changeReason.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_REASON",
                "Vui lòng nhập lý do sửa đổi", Map.of("changeReason", "Vui lòng nhập lý do"));
        }
        
        Map<String, Object> plan = detail(planId);
        
        if (!"ACTIVE".equals(plan.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "PLAN_NOT_ACTIVE",
                "Chỉ tạo version mới khi kế hoạch đang ACTIVE");
        }
        
        Long rootPlanId = plan.get("rootPlanId") != null ? 
                         Long.parseLong((String) plan.get("rootPlanId")) : planId;
        List<Long> drafts = jdbc.queryForList(
            "SELECT plan_id FROM care_plan WHERE COALESCE(root_plan_id, plan_id) = :root AND status = 'DRAFT'",
            new MapSqlParameterSource("root", rootPlanId), Long.class);
        if (!drafts.isEmpty()) {
            // Đã có bản nháp phiên bản mới: trả lại bản đó, không tạo trùng.
            return detail(drafts.get(0));
        }
        Integer maxVersion = jdbc.queryForObject(
            "SELECT MAX(version_no) FROM care_plan WHERE COALESCE(root_plan_id, plan_id) = :root",
            new MapSqlParameterSource("root", rootPlanId), Integer.class);
        int newVersionNo = (maxVersion == null ? (int) plan.get("versionNo") : maxVersion) + 1;
        
        // Tạo version mới
        Long newPlanId = jdbc.queryForObject("""
            INSERT INTO care_plan (root_plan_id, version_no, patient_id, visit_id, title, 
                                  status, start_date, end_date, change_reason, created_by)
            SELECT :root, :vno, patient_id, visit_id, title, 'DRAFT', start_date, end_date, 
                   :reason, :by
            FROM care_plan
            WHERE plan_id = :id
            RETURNING plan_id
            """, new MapSqlParameterSource()
                .addValue("root", rootPlanId)
                .addValue("vno", newVersionNo)
                .addValue("reason", changeReason.trim())
                .addValue("by", me.userId())
                .addValue("id", planId), Long.class);
        
        // Copy items
        jdbc.update("""
            INSERT INTO care_item (plan_id, title, description, schedule, sort_order, copied_from_item_id)
            SELECT :newPid, title, description, schedule, sort_order, item_id
            FROM care_item
            WHERE plan_id = :oldPid
            """, new MapSqlParameterSource()
                .addValue("newPid", newPlanId)
                .addValue("oldPid", planId));
        
        audit.record(me.userId(), "PLAN_VERSION_CREATE", "care_plan", newPlanId, null);
        
        return detail(newPlanId);
    }

    @Transactional
    public Map<String, Object> recordExecution(long itemId, String execDate, String status, String note) {
        AuthUser me = guard.requireRole(Role.PATIENT);
        long patientId = guard.currentPatientId();
        
        // Kiểm tra item thuộc bệnh nhân
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT ci.item_id, cp.patient_id, cp.status as plan_status
            FROM care_item ci
            JOIN care_plan cp ON cp.plan_id = ci.plan_id
            WHERE ci.item_id = :id
            """, new MapSqlParameterSource("id", itemId));
        
        if (rows.isEmpty()) {
            throw ApiException.notFound("ITEM_NOT_FOUND", "Không tìm thấy hạng mục");
        }
        
        long itemPatientId = ((Number) rows.get(0).get("patient_id")).longValue();
        if (itemPatientId != patientId) {
            throw ApiException.forbidden();
        }
        
        if (!"ACTIVE".equals(rows.get(0).get("plan_status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "PLAN_NOT_ACTIVE",
                "Chỉ ghi nhận cho kế hoạch đang hiệu lực");
        }
        
        LocalDate date;
        try {
            date = LocalDate.parse(execDate);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("execDate", "YYYY-MM-DD"));
        }
        
        if (status == null || !List.of("DONE", "SKIPPED", "PARTIAL").contains(status.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATUS",
                "Trạng thái không hợp lệ", Map.of("status", "DONE, SKIPPED hoặc PARTIAL"));
        }
        
        // Kiểm tra đã có ghi nhận chưa
        List<Map<String, Object>> existing = jdbc.queryForList("""
            SELECT execution_id, status, note, executed_at, row_version
            FROM care_execution
            WHERE item_id = :id AND exec_date = :date
            """, new MapSqlParameterSource().addValue("id", itemId).addValue("date", date));
        
        if (!existing.isEmpty()) {
            // Cập nhật: lưu bản cũ vào history
            long execId = ((Number) existing.get(0).get("execution_id")).longValue();
            
            jdbc.update("""
                INSERT INTO care_execution_history (execution_id, status, note, executed_at, recorded_by)
                VALUES (:id, :status, :note, :at, :by)
                """, new MapSqlParameterSource()
                    .addValue("id", execId)
                    .addValue("status", existing.get(0).get("status"))
                    .addValue("note", existing.get(0).get("note"))
                    .addValue("at", existing.get(0).get("executed_at"))
                    .addValue("by", me.userId()));
            
            jdbc.update("""
                UPDATE care_execution
                SET status = :status, note = :note, executed_at = now(), 
                    recorded_by = :by, updated_at = now(), row_version = row_version + 1
                WHERE execution_id = :id
                """, new MapSqlParameterSource()
                    .addValue("status", status.toUpperCase())
                    .addValue("note", note == null || note.isBlank() ? null : note.trim())
                    .addValue("by", me.userId())
                    .addValue("id", execId));
            
            return Map.of("executionId", String.valueOf(execId), "action", "updated");
        } else {
            // Tạo mới
            Long execId = jdbc.queryForObject("""
                INSERT INTO care_execution (item_id, exec_date, executed_at, status, note, recorded_by)
                VALUES (:id, :date, now(), :status, :note, :by)
                RETURNING execution_id
                """, new MapSqlParameterSource()
                    .addValue("id", itemId)
                    .addValue("date", date)
                    .addValue("status", status.toUpperCase())
                    .addValue("note", note == null || note.isBlank() ? null : note.trim())
                    .addValue("by", me.userId()), Long.class);
            
            return Map.of("executionId", String.valueOf(execId), "action", "created");
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getProgress(long planId, String fromDate, String toDate) {
        Map<String, Object> plan = detail(planId);
        
        if ("DRAFT".equals(plan.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "PLAN_NOT_ACTIVE",
                "Kế hoạch chưa ban hành nên chưa có tiến độ");
        }
        
        // Không truyền ngày: từ ngày bắt đầu kế hoạch đến hôm nay (không quá ngày kết thúc).
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalDate from;
        LocalDate to;
        try {
            from = fromDate == null || fromDate.isBlank()
                ? LocalDate.parse(String.valueOf(plan.get("startDate"))) : LocalDate.parse(fromDate);
            if (toDate == null || toDate.isBlank()) {
                to = today;
                Object end = plan.get("endDate");
                if (end != null && LocalDate.parse(String.valueOf(end)).isBefore(to)) {
                    to = LocalDate.parse(String.valueOf(end));
                }
                if (to.isBefore(from)) {
                    to = from;
                }
            } else {
                to = LocalDate.parse(toDate);
            }
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("date", "YYYY-MM-DD"));
        }
        if (to.isBefore(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Ngày kết thúc phải sau ngày bắt đầu");
        }
        fromDate = from.toString();
        toDate = to.toString();
        
        List<Map<String, Object>> executions = jdbc.query("""
            SELECT ce.execution_id, ce.item_id, ci.title as item_title,
                   ce.exec_date, ce.status, ce.note, ce.executed_at,
                   u.full_name as recorded_by_name
            FROM care_execution ce
            JOIN care_item ci ON ci.item_id = ce.item_id
            LEFT JOIN app_user u ON u.user_id = ce.recorded_by
            WHERE ci.plan_id = :id AND ce.exec_date BETWEEN :from AND :to
            ORDER BY ce.exec_date, ci.sort_order
            """, new MapSqlParameterSource()
                .addValue("id", planId)
                .addValue("from", from)
                .addValue("to", to), (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("executionId", String.valueOf(rs.getLong("execution_id")));
                    m.put("itemId", String.valueOf(rs.getLong("item_id")));
                    m.put("itemTitle", rs.getString("item_title"));
                    m.put("execDate", rs.getDate("exec_date").toString());
                    m.put("status", rs.getString("status"));
                    m.put("note", rs.getString("note"));
                    m.put("executedAt", rs.getTimestamp("executed_at").toInstant().toString());
                    m.put("recordedByName", rs.getString("recorded_by_name"));
                    return m;
                });
        
        // Tính thống kê
        long totalItems = ((List<?>) plan.get("items")).size();
        long totalDays = java.time.temporal.ChronoUnit.DAYS.between(from, to) + 1;
        long totalExpected = totalItems * totalDays;
        long totalDone = executions.stream().filter(e -> "DONE".equals(e.get("status"))).count();
        long totalSkipped = executions.stream().filter(e -> "SKIPPED".equals(e.get("status"))).count();
        long totalPartial = executions.stream().filter(e -> "PARTIAL".equals(e.get("status"))).count();
        
        double completionRate = totalExpected > 0 ? (double) totalDone / totalExpected * 100 : 0;
        
        return Map.of(
            "planId", String.valueOf(planId),
            "fromDate", fromDate,
            "toDate", toDate,
            "executions", executions,
            "statistics", Map.of(
                "totalItems", totalItems,
                "totalDays", totalDays,
                "totalExpected", totalExpected,
                "totalDone", totalDone,
                "totalSkipped", totalSkipped,
                "totalPartial", totalPartial,
                "completionRate", String.format("%.1f", completionRate)
            )
        );
    }

    /**
     * UI-04: ghi nhận một ngày. Hạng mục có trong completedItemIds là DONE, còn lại SKIPPED
     * (chỉ ghi SKIPPED khi ngày đó đã có ghi nhận, hoặc khi có ghi chú). Ghi chú khó khăn lưu cùng mọi hạng mục của ngày.
     */
    @Transactional
    public Map<String, Object> saveDayLog(long planId, String date, List<Long> completedItemIds, String note) {
        guard.requireRole(Role.PATIENT);
        Map<String, Object> plan = detail(planId);
        if (!"ACTIVE".equals(plan.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "PLAN_NOT_ACTIVE",
                "Kế hoạch đã có phiên bản mới. Tải lại để ghi nhận theo phiên bản hiện hành.");
        }
        LocalDate day;
        try {
            day = LocalDate.parse(date);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("date", "YYYY-MM-DD"));
        }
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalDate start = LocalDate.parse(String.valueOf(plan.get("startDate")));
        Object endValue = plan.get("endDate");
        if (day.isAfter(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FUTURE_DATE",
                "Không ghi nhận trước cho ngày chưa tới", Map.of("date", "Chọn hôm nay hoặc ngày đã qua"));
        }
        if (day.isBefore(start) || (endValue != null && day.isAfter(LocalDate.parse(String.valueOf(endValue))))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OUT_OF_PLAN_RANGE",
                "Ngày này nằm ngoài thời gian của kế hoạch", Map.of("date", "Ngoài thời gian kế hoạch"));
        }
        String cleanNote = note == null || note.isBlank() ? null : note.trim();
        if (cleanNote != null && cleanNote.length() > 1000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ",
                Map.of("note", "Ghi chú tối đa 1000 ký tự"));
        }
        java.util.Set<Long> done = new java.util.HashSet<>(completedItemIds == null ? List.of() : completedItemIds);
        List<Long> itemIds = new ArrayList<>();
        for (Object item : (List<?>) plan.get("items")) {
            itemIds.add(Long.parseLong(String.valueOf(((Map<?, ?>) item).get("itemId"))));
        }
        if (!itemIds.containsAll(done)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ",
                Map.of("completedItemIds", "Có hạng mục không thuộc kế hoạch này"));
        }
        Integer existing = jdbc.queryForObject("""
            SELECT COUNT(*) FROM care_execution ce JOIN care_item ci ON ci.item_id = ce.item_id
            WHERE ci.plan_id = :id AND ce.exec_date = :date
            """, new MapSqlParameterSource().addValue("id", planId).addValue("date", day), Integer.class);
        boolean hadLog = existing != null && existing > 0;
        for (Long itemId : itemIds) {
            if (done.contains(itemId)) {
                recordExecution(itemId, day.toString(), "DONE", cleanNote);
            } else if (hadLog || cleanNote != null) {
                recordExecution(itemId, day.toString(), "SKIPPED", cleanNote);
            }
        }
        return getProgress(planId, day.toString(), day.toString());
    }

    private void insertItems(long planId, List<ItemInput> items) {
        if (items == null) {
            return;
        }
        int autoOrder = 1;
        for (ItemInput item : items) {
            if (item == null || item.title() == null || item.title().isBlank()) {
                continue;
            }
            int order = item.sortOrder() != null ? item.sortOrder() : autoOrder;
            autoOrder++;
            jdbc.update("""
                INSERT INTO care_item (plan_id, title, description, schedule, sort_order)
                VALUES (:pid, :title, :desc, :schedule, :order)
                """, new MapSqlParameterSource()
                    .addValue("pid", planId)
                    .addValue("title", item.title().trim())
                    .addValue("desc", item.description() == null || item.description().isBlank() ? 
                             null : item.description().trim())
                    .addValue("schedule", item.schedule() == null || item.schedule().isBlank() ? 
                             "Hằng ngày" : item.schedule().trim())
                    .addValue("order", order));
        }
    }
}
