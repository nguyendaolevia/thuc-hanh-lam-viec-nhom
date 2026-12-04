package com.taman.visit;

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
public class VisitService {

    private final NamedParameterJdbcTemplate jdbc;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationService notifications;

    public VisitService(NamedParameterJdbcTemplate jdbc, AccessGuard guard,
                       AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.guard = guard;
        this.audit = audit;
        this.notifications = notifications;
    }

    @Transactional
    public Map<String, Object> create(long patientId, String visitDate, Long appointmentId) {
        // Bác sĩ phụ trách luôn là người đang đăng nhập (TC-3.2-03), không nhận doctorId từ client.
        AuthUser me = guard.requireRole(Role.DOCTOR);
        guard.checkPatient(patientId);
        long doctorId = me.userId();
        
        LocalDate date;
        try {
            date = LocalDate.parse(visitDate);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Ngày khám không hợp lệ", Map.of("visitDate", "Định dạng YYYY-MM-DD"));
        }
        
        if (appointmentId != null) {
            Integer owned = jdbc.queryForObject(
                "SELECT COUNT(*) FROM appointment WHERE appointment_id = :a AND patient_id = :p",
                new MapSqlParameterSource().addValue("a", appointmentId).addValue("p", patientId), Integer.class);
            if (owned == null || owned == 0) {
                throw ApiException.validation(Map.of("appointmentId", "Lịch hẹn không thuộc bệnh nhân này"));
            }
        }

        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("pid", patientId)
            .addValue("did", doctorId)
            .addValue("date", date)
            .addValue("appt", appointmentId)
            .addValue("by", me.userId());
        
        Long visitId = jdbc.queryForObject("""
            INSERT INTO visit (patient_id, doctor_id, visit_date, appointment_id, 
                              status, created_by)
            VALUES (:pid, :did, :date, :appt, 'DRAFT', :by)
            RETURNING visit_id
            """, params, Long.class);
        
        jdbc.update("""
            INSERT INTO visit_version (visit_id, version_no, created_by, allergies)
            VALUES (:vid, 1, :by, '{}')
            """, new MapSqlParameterSource()
                .addValue("vid", visitId)
                .addValue("by", me.userId()));
        
        audit.record(me.userId(), "VISIT_CREATE", "visit", visitId, null);
        
        return detail(visitId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(long visitId) {
        guard.requireRole(Role.DOCTOR, Role.PATIENT);
        List<Map<String, Object>> rows = jdbc.query("""
            SELECT v.visit_id, v.patient_id, p.patient_code, p.full_name as patient_name,
                   v.doctor_id, d.full_name as doctor_name, dept.name as department_name, v.visit_date, v.status,
                   v.published_version_no, v.created_at, v.updated_at
            FROM visit v
            JOIN patient p ON p.patient_id = v.patient_id
            JOIN app_user d ON d.user_id = v.doctor_id
            LEFT JOIN department dept ON dept.department_id = d.department_id
            WHERE v.visit_id = :id
            """, new MapSqlParameterSource("id", visitId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("visitId", String.valueOf(rs.getLong("visit_id")));
                m.put("patientId", String.valueOf(rs.getLong("patient_id")));
                m.put("patientCode", rs.getString("patient_code"));
                m.put("patientName", rs.getString("patient_name"));
                m.put("doctorId", String.valueOf(rs.getLong("doctor_id")));
                m.put("doctorName", rs.getString("doctor_name"));
                m.put("departmentName", rs.getString("department_name"));
                m.put("visitDate", rs.getDate("visit_date").toString());
                m.put("status", rs.getString("status"));
                m.put("publishedVersionNo", rs.getObject("published_version_no"));
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                m.put("updatedAt", rs.getTimestamp("updated_at").toInstant().toString());
                return m;
            });
        
        if (rows.isEmpty()) {
            throw ApiException.notFound("VISIT_NOT_FOUND", "Không tìm thấy lần khám");
        }
        
        Map<String, Object> visit = rows.get(0);
        guard.checkPatient(Long.parseLong((String) visit.get("patientId")));
        boolean patientView = com.taman.auth.CurrentUser.get().is(Role.PATIENT);
        if (patientView && !"PUBLISHED".equals(visit.get("status"))) {
            // Bệnh nhân không biết tới lần khám chưa ban hành.
            throw ApiException.notFound("VISIT_NOT_FOUND", "Không tìm thấy lần khám");
        }
        
        List<Map<String, Object>> versions = jdbc.query("""
            SELECT vv.visit_version_id, vv.version_no, vv.diagnosis, vv.allergies,
                   vv.summary, vv.instructions, vv.change_reason, vv.created_at,
                   vv.approved_at, vv.approved_by,
                   creator.full_name as created_by_name,
                   approver.full_name as approved_by_name
            FROM visit_version vv
            LEFT JOIN app_user creator ON creator.user_id = vv.created_by
            LEFT JOIN app_user approver ON approver.user_id = vv.approved_by
            WHERE vv.visit_id = :id
            ORDER BY vv.version_no DESC
            """, new MapSqlParameterSource("id", visitId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("versionId", String.valueOf(rs.getLong("visit_version_id")));
                m.put("versionNo", rs.getInt("version_no"));
                m.put("diagnosis", rs.getString("diagnosis"));
                m.put("allergies", rs.getArray("allergies") != null ?
                      List.of((String[]) rs.getArray("allergies").getArray()) : List.of());
                m.put("summary", rs.getString("summary"));
                m.put("instructions", rs.getString("instructions"));
                m.put("changeReason", rs.getString("change_reason"));
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                m.put("approvedAt", rs.getTimestamp("approved_at") != null ?
                      rs.getTimestamp("approved_at").toInstant().toString() : null);
                m.put("createdByName", rs.getString("created_by_name"));
                m.put("approvedByName", rs.getString("approved_by_name"));
                m.put("isDraft", rs.getTimestamp("approved_at") == null);
                return m;
            });
        
        if (patientView) {
            // Chỉ phiên bản đang ban hành, không lộ bản nháp hay bản cũ.
            Object published = visit.get("publishedVersionNo");
            versions = versions.stream()
                .filter(v -> published != null && String.valueOf(published).equals(String.valueOf(v.get("versionNo"))))
                .toList();
        }
        visit.put("versions", versions);
        
        return visit;
    }

    private List<Map<?, ?>> versionsFrom(Map<String, Object> visit) {
        Object value = visit.get("versions");
        if (!(value instanceof List<?> versionList)) {
            throw new IllegalStateException("Visit details do not contain a versions list.");
        }

        List<Map<?, ?>> versions = new ArrayList<>(versionList.size());
        for (Object version : versionList) {
            if (!(version instanceof Map<?, ?> versionMap)) {
                throw new IllegalStateException("Visit details contain an invalid version entry.");
            }
            versions.add(versionMap);
        }
        return versions;
    }

    @Transactional
    public Map<String, Object> updateVersion(long visitId, int versionNo, String diagnosis,
                                            List<String> allergies, String summary, String instructions) {
        guard.requireRole(Role.DOCTOR);
        
        Map<String, Object> visit = detail(visitId);
        
        List<Map<?, ?>> versions = versionsFrom(visit);
        Map<?, ?> targetVersion = versions.stream()
            .filter(v -> (int) v.get("versionNo") == versionNo)
            .findFirst()
            .orElseThrow(() -> ApiException.notFound("VERSION_NOT_FOUND", "Không tìm thấy phiên bản"));
        
        if (!Boolean.TRUE.equals(targetVersion.get("isDraft"))) {
            throw new ApiException(HttpStatus.CONFLICT, "VERSION_APPROVED",
                "Không thể sửa phiên bản đã duyệt");
        }
        
        int rows = jdbc.update("""
            UPDATE visit_version
            SET diagnosis = :diag, allergies = :allergies, summary = :summary, instructions = :inst
            WHERE visit_id = :vid AND version_no = :vno AND approved_at IS NULL
            """, new MapSqlParameterSource()
                .addValue("diag", diagnosis == null || diagnosis.isBlank() ? null : diagnosis.trim())
                .addValue("allergies", allergies == null ? new String[]{} : allergies.toArray(new String[0]))
                .addValue("summary", summary == null || summary.isBlank() ? null : summary.trim())
                .addValue("inst", instructions == null || instructions.isBlank() ? null : instructions.trim())
                .addValue("vid", visitId)
                .addValue("vno", versionNo));
        
        if (rows == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "VERSION_APPROVED",
                "Không thể sửa phiên bản đã duyệt");
        }
        
        jdbc.update("UPDATE visit SET updated_at = now() WHERE visit_id = :id",
                   new MapSqlParameterSource("id", visitId));
        
        return detail(visitId);
    }

    @Transactional
    public Map<String, Object> approveVersion(long visitId, int versionNo) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        
        Map<String, Object> visit = detail(visitId);
        
        List<Map<?, ?>> versions = versionsFrom(visit);
        Map<?, ?> targetVersion = versions.stream()
            .filter(v -> (int) v.get("versionNo") == versionNo)
            .findFirst()
            .orElseThrow(() -> ApiException.notFound("VERSION_NOT_FOUND", "Không tìm thấy phiên bản"));
        
        if (!Boolean.TRUE.equals(targetVersion.get("isDraft"))) {
            throw new ApiException(HttpStatus.CONFLICT, "VERSION_APPROVED",
                "Phiên bản đã được duyệt rồi");
        }
        Object summary = targetVersion.get("summary");
        if (summary == null || String.valueOf(summary).isBlank()) {
            throw ApiException.validation(Map.of("summary", "Không được để trống Tóm tắt lâm sàng"));
        }
        
        jdbc.update("""
            UPDATE visit_version
            SET approved_by = :by, approved_at = now()
            WHERE visit_id = :vid AND version_no = :vno
            """, new MapSqlParameterSource()
                .addValue("by", me.userId())
                .addValue("vid", visitId)
                .addValue("vno", versionNo));
        
        // audit_log không được chứa nội dung lâm sàng (chk_audit_no_clinical_content) nên reason để null.
        audit.record(me.userId(), "VISIT_VERSION_APPROVE", "visit", visitId, null);
        
        return detail(visitId);
    }

    @Transactional
    public Map<String, Object> publish(long visitId, int versionNo) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        
        Map<String, Object> visit = detail(visitId);
        
        List<Map<?, ?>> versions = versionsFrom(visit);
        Map<?, ?> targetVersion = versions.stream()
            .filter(v -> (int) v.get("versionNo") == versionNo)
            .findFirst()
            .orElseThrow(() -> ApiException.notFound("VERSION_NOT_FOUND", "Không tìm thấy phiên bản"));
        
        if (Boolean.TRUE.equals(targetVersion.get("isDraft"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VERSION_NOT_APPROVED",
                "Vui lòng duyệt phiên bản trước khi công bố");
        }
        
        int rows = jdbc.update("""
            UPDATE visit
            SET status = 'PUBLISHED', published_version_no = :vno, updated_at = now()
            WHERE visit_id = :vid
            """, new MapSqlParameterSource()
                .addValue("vno", versionNo)
                .addValue("vid", visitId));
        
        if (rows == 0) {
            throw ApiException.notFound("VISIT_NOT_FOUND", "Không tìm thấy lần khám");
        }
        
        audit.record(me.userId(), "VISIT_PUBLISH", "visit", visitId, null);
        
        long patientId = Long.parseLong((String) visit.get("patientId"));
        // Bảng notification không có loại nguồn VISIT; bệnh nhân xem tóm tắt mới ở UI-03.
        return detail(visitId);
    }

    @Transactional
    public Map<String, Object> createNewVersion(long visitId, String changeReason) {
        AuthUser me = guard.requireRole(Role.DOCTOR);
        
        if (changeReason == null || changeReason.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_REASON",
                "Vui lòng nhập lý do sửa đổi", Map.of("changeReason", "Vui lòng nhập lý do"));
        }
        
        Map<String, Object> visit = detail(visitId);
        
        if (!"PUBLISHED".equals(visit.get("status"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_PUBLISHED",
                "Chỉ tạo version mới khi lần khám đã công bố");
        }
        
        List<Map<?, ?>> versions = versionsFrom(visit);
        Map<?, ?> latestVersion = versions.get(0);
        if (Boolean.TRUE.equals(latestVersion.get("isDraft"))) {
            // Đã có bản nháp đang sửa: trả lại bản đó thay vì tạo trùng (mỗi lần khám chỉ một bản nháp).
            return visit;
        }
        int newVersionNo = (int) latestVersion.get("versionNo") + 1;
        
        jdbc.update("""
            INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, 
                                      summary, instructions, change_reason, created_by)
            SELECT visit_id, :newVno, diagnosis, allergies, summary, instructions, :reason, :by
            FROM visit_version
            WHERE visit_id = :vid AND version_no = :oldVno
            """, new MapSqlParameterSource()
                .addValue("newVno", newVersionNo)
                .addValue("reason", changeReason.trim())
                .addValue("by", me.userId())
                .addValue("vid", visitId)
                .addValue("oldVno", latestVersion.get("versionNo")));
        
        audit.record(me.userId(), "VISIT_VERSION_CREATE", "visit", visitId, null);
        
        return detail(visitId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> list(Long patientId, Long doctorId, String status, 
                                   int page, int limit) {
        AuthUser me = guard.requireRole(Role.DOCTOR, Role.PATIENT);
        
        MapSqlParameterSource params = new MapSqlParameterSource();
        List<String> where = new ArrayList<>();
        
        if (me.is(Role.PATIENT)) {
            // Bệnh nhân chỉ thấy lần khám của chính mình đã ban hành.
            where.add("v.patient_id = :myPid");
            where.add("v.status = 'PUBLISHED'");
            params.addValue("myPid", guard.currentPatientId());
        } else {
            // Bác sĩ thấy lần khám của bệnh nhân đang được giao cho mình.
            where.add("EXISTS (SELECT 1 FROM doctor_patient dp WHERE dp.patient_id = v.patient_id AND dp.doctor_id = :me AND dp.ended_at IS NULL)");
            params.addValue("me", me.userId());
        }
        
        if (patientId != null) {
            where.add("v.patient_id = :pid");
            params.addValue("pid", patientId);
        }
        
        if (doctorId != null) {
            where.add("v.doctor_id = :did");
            params.addValue("did", doctorId);
        }
        
        if (status != null && !status.isBlank()) {
            where.add("v.status = :status");
            params.addValue("status", status.toUpperCase());
        }
        
        String whereSql = where.isEmpty() ? "" : " WHERE " + String.join(" AND ", where);
        int size = Math.clamp(limit, 1, 100);
        params.addValue("limit", size).addValue("offset", (Math.max(page, 1) - 1) * size);
        
        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM visit v JOIN patient p ON p.patient_id = v.patient_id" + whereSql,
            params, Integer.class);
        
        List<Map<String, Object>> items = jdbc.query("""
            SELECT v.visit_id, v.patient_id, p.patient_code, p.full_name as patient_name,
                   v.doctor_id, d.full_name as doctor_name, v.visit_date, v.status,
                   v.published_version_no, v.created_at
            FROM visit v
            JOIN patient p ON p.patient_id = v.patient_id
            JOIN app_user d ON d.user_id = v.doctor_id
            """ + whereSql + " ORDER BY v.visit_date DESC, v.created_at DESC LIMIT :limit OFFSET :offset",
            params, (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("visitId", String.valueOf(rs.getLong("visit_id")));
                m.put("patientId", String.valueOf(rs.getLong("patient_id")));
                m.put("patientCode", rs.getString("patient_code"));
                m.put("patientName", rs.getString("patient_name"));
                m.put("doctorId", String.valueOf(rs.getLong("doctor_id")));
                m.put("doctorName", rs.getString("doctor_name"));
                m.put("visitDate", rs.getDate("visit_date").toString());
                m.put("status", rs.getString("status"));
                m.put("publishedVersionNo", rs.getObject("published_version_no"));
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                return m;
            });
        
        return Map.of("items", items, "total", total == null ? 0 : total, "page", page, "limit", size);
    }
}
