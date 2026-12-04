package com.taman.patient;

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
public class PatientService {

    private final NamedParameterJdbcTemplate jdbc;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationService notifications;

    public PatientService(NamedParameterJdbcTemplate jdbc, AccessGuard guard,
                         AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.guard = guard;
        this.audit = audit;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> search(String keyword, Long doctorId, Long departmentId, 
                                      int page, int limit) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR);
        
        MapSqlParameterSource params = new MapSqlParameterSource();
        List<String> where = new ArrayList<>();
        
        // Phân quyền: DOCTOR chỉ thấy bệnh nhân của mình, STAFF thấy theo khoa
        if (me.is(Role.DOCTOR)) {
            where.add("EXISTS (SELECT 1 FROM doctor_patient dp WHERE dp.patient_id = p.patient_id AND dp.doctor_id = :me AND dp.ended_at IS NULL)");
            params.addValue("me", me.userId());
        } else {
            Long dept = guard.departmentOf(me.userId());
            if (dept != null) {
                where.add("(p.department_id = :myDept OR p.department_id IS NULL)");
                params.addValue("myDept", dept);
            }
        }
        
        if (keyword != null && !keyword.isBlank()) {
            // "BN-2048", "bn2048" và "0912 345 678" đều tìm ra được (bỏ gạch, dấu cách khi so mã và SĐT).
            String kw = keyword.trim().toLowerCase();
            String compact = kw.replaceAll("[\\s.\\-]", "");
            where.add("(LOWER(p.full_name) LIKE :keyword OR REPLACE(LOWER(p.patient_code), '-', '') LIKE :compact"
                + " OR p.phone LIKE :compact)");
            params.addValue("keyword", "%" + kw + "%");
            params.addValue("compact", "%" + (compact.isEmpty() ? kw : compact) + "%");
        }
        
        if (doctorId != null) {
            where.add("EXISTS (SELECT 1 FROM doctor_patient dp WHERE dp.patient_id = p.patient_id AND dp.doctor_id = :doctor AND dp.ended_at IS NULL)");
            params.addValue("doctor", doctorId);
        }
        
        if (departmentId != null) {
            where.add("p.department_id = :dept");
            params.addValue("dept", departmentId);
        }
        
        String whereSql = where.isEmpty() ? "" : " WHERE " + String.join(" AND ", where);
        int size = Math.clamp(limit, 1, 100);
        params.addValue("limit", size).addValue("offset", (Math.max(page, 1) - 1) * size);
        
        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM patient p" + whereSql, params, Integer.class);
        
        List<Map<String, Object>> items = jdbc.query("""
            SELECT p.patient_id, p.patient_code, p.full_name, p.date_of_birth, p.gender,
                   p.phone, p.email, p.address, p.department_id, d.name as department_name,
                   doc.user_id as doctor_id, doc.full_name as doctor_name,
                   dp.assigned_at, assigner.full_name as assigned_by_name, p.admin_notes,
                   p.created_at
            FROM patient p
            LEFT JOIN department d ON d.department_id = p.department_id
            LEFT JOIN doctor_patient dp ON dp.patient_id = p.patient_id AND dp.ended_at IS NULL
            LEFT JOIN app_user doc ON doc.user_id = dp.doctor_id
            LEFT JOIN app_user assigner ON assigner.user_id = dp.assigned_by
            """ + whereSql + " ORDER BY p.created_at DESC LIMIT :limit OFFSET :offset",
            params, (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("patientId", String.valueOf(rs.getLong("patient_id")));
                m.put("patientCode", rs.getString("patient_code"));
                m.put("fullName", rs.getString("full_name"));
                m.put("dateOfBirth", rs.getDate("date_of_birth") != null ? 
                      rs.getDate("date_of_birth").toString() : null);
                m.put("gender", rs.getString("gender"));
                m.put("phone", rs.getString("phone"));
                m.put("email", rs.getString("email"));
                m.put("address", rs.getString("address"));
                m.put("departmentId", rs.getObject("department_id") != null ? 
                      String.valueOf(rs.getLong("department_id")) : null);
                m.put("departmentName", rs.getString("department_name"));
                m.put("doctorId", rs.getObject("doctor_id") != null ? 
                      String.valueOf(rs.getLong("doctor_id")) : null);
                m.put("doctorName", rs.getString("doctor_name"));
                m.put("assignedAt", rs.getTimestamp("assigned_at") != null ?
                      rs.getTimestamp("assigned_at").toInstant().toString() : null);
                m.put("assignedByName", rs.getString("assigned_by_name"));
                if (me.is(Role.STAFF)) {
                    m.put("adminNotes", rs.getString("admin_notes"));
                }
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                return m;
            });
        
        return Map.of("items", items, "total", total == null ? 0 : total, "page", page, "limit", size);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(long patientId) {
        guard.checkPatient(patientId);
        
        List<Map<String, Object>> rows = jdbc.query("""
            SELECT p.patient_id, p.patient_code, p.full_name, p.date_of_birth, p.gender,
                   p.phone, p.email, p.address, p.admin_notes, p.user_id,
                   p.department_id, d.name as department_name,
                   p.created_at, p.updated_at,
                   creator.full_name as created_by_name
            FROM patient p
            LEFT JOIN department d ON d.department_id = p.department_id
            LEFT JOIN app_user creator ON creator.user_id = p.created_by
            WHERE p.patient_id = :id
            """, new MapSqlParameterSource("id", patientId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("patientId", String.valueOf(rs.getLong("patient_id")));
                m.put("patientCode", rs.getString("patient_code"));
                m.put("fullName", rs.getString("full_name"));
                m.put("dateOfBirth", rs.getDate("date_of_birth").toString());
                m.put("gender", rs.getString("gender"));
                m.put("phone", rs.getString("phone"));
                m.put("email", rs.getString("email"));
                m.put("address", rs.getString("address"));
                m.put("adminNotes", rs.getString("admin_notes"));
                m.put("userId", rs.getObject("user_id") != null ? 
                      String.valueOf(rs.getLong("user_id")) : null);
                m.put("departmentId", rs.getObject("department_id") != null ? 
                      String.valueOf(rs.getLong("department_id")) : null);
                m.put("departmentName", rs.getString("department_name"));
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                m.put("updatedAt", rs.getTimestamp("updated_at").toInstant().toString());
                m.put("createdByName", rs.getString("created_by_name"));
                return m;
            });
        
        if (rows.isEmpty()) {
            throw ApiException.notFound("PATIENT_NOT_FOUND", "Không tìm thấy bệnh nhân");
        }
        
        Map<String, Object> patient = rows.get(0);
        if (!com.taman.auth.CurrentUser.get().is(Role.STAFF)) {
            // Ghi chú hành chính chỉ dành cho nhân viên y tế.
            patient.remove("adminNotes");
        }
        
        // Lấy bác sĩ đang phụ trách
        List<Map<String, Object>> doctors = jdbc.query("""
            SELECT dp.assignment_id, dp.doctor_id, doc.full_name as doctor_name,
                   dp.assigned_at, assigner.full_name as assigned_by_name
            FROM doctor_patient dp
            JOIN app_user doc ON doc.user_id = dp.doctor_id
            LEFT JOIN app_user assigner ON assigner.user_id = dp.assigned_by
            WHERE dp.patient_id = :id AND dp.ended_at IS NULL
            ORDER BY dp.assigned_at DESC
            """, new MapSqlParameterSource("id", patientId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("assignmentId", String.valueOf(rs.getLong("assignment_id")));
                m.put("doctorId", String.valueOf(rs.getLong("doctor_id")));
                m.put("doctorName", rs.getString("doctor_name"));
                m.put("assignedAt", rs.getTimestamp("assigned_at").toInstant().toString());
                m.put("assignedByName", rs.getString("assigned_by_name"));
                return m;
            });
        
        patient.put("currentDoctor", doctors.isEmpty() ? null : doctors.get(0));
        
        return patient;
    }

    @Transactional
    public record CreateCommand(String patientCode, String fullName, String dateOfBirth, String gender,
                                String phone, String email, String address,
                                Long departmentId, String adminNotes, Long doctorId) {}

    @Transactional
    public Map<String, Object> create(CreateCommand c) {
        AuthUser me = guard.requireRole(Role.STAFF);
        String fullName = c.fullName(), dateOfBirth = c.dateOfBirth(), gender = c.gender();
        String phone = c.phone(), email = c.email(), address = c.address(), adminNotes = c.adminNotes();
        Long departmentId = ownDepartment(me, c.departmentId());
        
        Map<String, String> errors = new LinkedHashMap<>();
        boolean duplicateCode = false;
        String code = c.patientCode() == null ? null : c.patientCode().trim().toUpperCase();
        if (code != null && !code.isEmpty()) {
            if (!code.matches("[A-Z0-9\\-]{3,20}")) {
                errors.put("patientCode", "Mã bệnh nhân gồm 3–20 ký tự chữ, số hoặc dấu gạch");
            } else if (codeTaken(code)) {
                duplicateCode = true;
            }
        } else {
            code = null;
        }
        
        if (fullName == null || fullName.isBlank()) {
            errors.put("fullName", "Vui lòng nhập họ tên");
        } else if (fullName.trim().length() > 150) {
            errors.put("fullName", "Họ tên tối đa 150 ký tự");
        }
        
        LocalDate dob = null;
        if (dateOfBirth == null || dateOfBirth.isBlank()) {
            errors.put("dateOfBirth", "Vui lòng nhập ngày sinh");
        } else {
            try {
                dob = LocalDate.parse(dateOfBirth);
                LocalDate todayVn = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
                if (dob.isAfter(todayVn)) {
                    errors.put("dateOfBirth", "Năm sinh phải từ 1900 đến năm hiện tại");
                } else if (dob.getYear() < 1900) {
                    errors.put("dateOfBirth", "Năm sinh phải từ 1900 đến năm hiện tại");
                }
            } catch (Exception e) {
                errors.put("dateOfBirth", "Định dạng ngày không hợp lệ (YYYY-MM-DD)");
            }
        }
        
        if (gender == null || gender.isBlank()) {
            errors.put("gender", "Vui lòng chọn giới tính");
        } else if (!List.of("MALE", "FEMALE", "OTHER").contains(gender.toUpperCase())) {
            errors.put("gender", "Giới tính không hợp lệ");
        }
        
        if (phone != null && !phone.isBlank() && !validPhone(phone)) {
            errors.put("phone", PHONE_FORMAT_MESSAGE);
        }
        
        if (email != null && email.length() > 150) {
            errors.put("email", "Email tối đa 150 ký tự");
        }
        
        if (address != null && address.length() > 255) {
            errors.put("address", "Địa chỉ tối đa 255 ký tự");
        }
        
        if (!errors.isEmpty()) {
            if (duplicateCode) {
                errors.put("patientCode", "Mã bệnh nhân đã tồn tại");
            }
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", 
                "Dữ liệu không hợp lệ", errors);
        }
        if (duplicateCode) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_PATIENT",
                "Mã bệnh nhân đã tồn tại", Map.of("patientCode", "Mã bệnh nhân đã tồn tại"));
        }
        
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("name", fullName.trim())
            .addValue("dob", dob)
            .addValue("gender", gender.toUpperCase())
            .addValue("phone", phone == null || phone.isBlank() ? null : normalizePhone(phone))
            .addValue("email", email == null || email.isBlank() ? null : email.trim())
            .addValue("address", address == null || address.isBlank() ? null : address.trim())
            .addValue("dept", departmentId)
            .addValue("notes", adminNotes == null || adminNotes.isBlank() ? null : adminNotes.trim())
            .addValue("code", code)
            .addValue("by", me.userId());
        
        // Không nhập mã thì để CSDL tự sinh (BN00001...).
        Long patientId = jdbc.queryForObject(code == null ? """
            INSERT INTO patient (full_name, date_of_birth, gender, phone, email, 
                                address, department_id, admin_notes, created_by)
            VALUES (:name, :dob, :gender, :phone, :email, :address, :dept, :notes, :by)
            RETURNING patient_id
            """ : """
            INSERT INTO patient (patient_code, full_name, date_of_birth, gender, phone, email, 
                                address, department_id, admin_notes, created_by)
            VALUES (:code, :name, :dob, :gender, :phone, :email, :address, :dept, :notes, :by)
            RETURNING patient_id
            """, params, Long.class);
        
        audit.record(me.userId(), "PATIENT_CREATE", "patient", patientId, null);
        
        // Tạo hồ sơ và phân công bác sĩ trong cùng một giao dịch (TC-4.1-07).
        if (c.doctorId() != null) {
            return assignDoctor(patientId, c.doctorId(), "Phân công khi tạo hồ sơ");
        }
        return detail(patientId);
    }

    @Transactional
    public Map<String, Object> update(long patientId, String fullName, String dateOfBirth, 
                                     String gender, String phone, String email, String address,
                                     Long departmentId, String adminNotes) {
        AuthUser me = guard.requireRole(Role.STAFF);
        guard.checkPatient(patientId);
        if (departmentId != null) {
            departmentId = ownDepartment(me, departmentId);
        }
        
        Map<String, String> errors = new LinkedHashMap<>();
        
        if (fullName != null && fullName.isBlank()) {
            errors.put("fullName", "Vui lòng nhập họ tên");
        } else if (fullName != null && fullName.trim().length() > 150) {
            errors.put("fullName", "Họ tên tối đa 150 ký tự");
        }
        
        LocalDate dob = null;
        if (dateOfBirth != null && !dateOfBirth.isBlank()) {
            try {
                dob = LocalDate.parse(dateOfBirth);
                LocalDate todayVn = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
                if (dob.isAfter(todayVn)) {
                    errors.put("dateOfBirth", "Năm sinh phải từ 1900 đến năm hiện tại");
                } else if (dob.getYear() < 1900) {
                    errors.put("dateOfBirth", "Năm sinh phải từ 1900 đến năm hiện tại");
                }
            } catch (Exception e) {
                errors.put("dateOfBirth", "Định dạng ngày không hợp lệ (YYYY-MM-DD)");
            }
        }
        
        if (gender != null && !gender.isBlank() && 
            !List.of("MALE", "FEMALE", "OTHER").contains(gender.toUpperCase())) {
            errors.put("gender", "Giới tính không hợp lệ");
        }
        if (phone != null && !phone.isBlank() && !validPhone(phone)) {
            errors.put("phone", PHONE_FORMAT_MESSAGE);
        }
        
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", 
                "Dữ liệu không hợp lệ", errors);
        }
        
        List<String> updates = new ArrayList<>();
        MapSqlParameterSource params = new MapSqlParameterSource().addValue("id", patientId);
        
        if (fullName != null && !fullName.isBlank()) {
            updates.add("full_name = :name");
            params.addValue("name", fullName.trim());
        }
        if (dob != null) {
            updates.add("date_of_birth = :dob");
            params.addValue("dob", dob);
        }
        if (gender != null && !gender.isBlank()) {
            updates.add("gender = :gender");
            params.addValue("gender", gender.toUpperCase());
        }
        if (phone != null) {
            updates.add("phone = :phone");
            params.addValue("phone", phone.isBlank() ? null : normalizePhone(phone));
        }
        if (email != null) {
            updates.add("email = :email");
            params.addValue("email", email.isBlank() ? null : email.trim());
        }
        if (address != null) {
            updates.add("address = :address");
            params.addValue("address", address.isBlank() ? null : address.trim());
        }
        if (departmentId != null) {
            updates.add("department_id = :dept");
            params.addValue("dept", departmentId);
        }
        if (adminNotes != null) {
            updates.add("admin_notes = :notes");
            params.addValue("notes", adminNotes.isBlank() ? null : adminNotes.trim());
        }
        
        if (!updates.isEmpty()) {
            updates.add("updated_at = now()");
            jdbc.update("UPDATE patient SET " + String.join(", ", updates) + " WHERE patient_id = :id", params);
            if (phone != null) {
                syncAccountPhone(patientId);
            }
            audit.record(me.userId(), "PATIENT_UPDATE", "patient", patientId, null);
        }
        
        return detail(patientId);
    }

    @Transactional
    public Map<String, Object> assignDoctor(long patientId, long doctorId, String reason) {
        AuthUser me = guard.requireRole(Role.STAFF);
        guard.checkPatient(patientId);
        
        // Kiểm tra bác sĩ
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT role, is_active, department_id FROM app_user WHERE user_id = :id",
            new MapSqlParameterSource("id", doctorId));
        
        if (rows.isEmpty() || !"DOCTOR".equals(rows.get(0).get("role")) || 
            !Boolean.TRUE.equals(rows.get(0).get("is_active"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DOCTOR",
                "Bác sĩ không tồn tại hoặc không hoạt động",
                Map.of("doctorId", "Vui lòng chọn bác sĩ hợp lệ"));
        }
        // TC-4.1-13: chỉ phân công bác sĩ trong khoa của nhân viên.
        Long myDept = guard.departmentOf(me.userId());
        Object doctorDept = rows.get(0).get("department_id");
        if (myDept != null && (doctorDept == null || ((Number) doctorDept).longValue() != myDept)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DOCTOR",
                "Bác sĩ không thuộc khoa của bạn", Map.of("doctorId", "Chỉ chọn bác sĩ trong khoa"));
        }
        Integer same = jdbc.queryForObject(
            "SELECT COUNT(*) FROM doctor_patient WHERE patient_id = :pid AND doctor_id = :did AND ended_at IS NULL",
            new MapSqlParameterSource().addValue("pid", patientId).addValue("did", doctorId), Integer.class);
        if (same != null && same > 0) {
            // Chọn lại đúng bác sĩ đang phụ trách: không tạo thêm dòng lịch sử.
            return detail(patientId);
        }
        
        // Kết thúc phân công cũ
        jdbc.update("""
            UPDATE doctor_patient
            SET ended_at = now(), end_reason = :reason
            WHERE patient_id = :pid AND ended_at IS NULL
            """, new MapSqlParameterSource()
                .addValue("reason", reason == null || reason.isBlank() ? "Phân công bác sĩ mới" : reason.trim())
                .addValue("pid", patientId));
        
        // Tạo phân công mới
        jdbc.update("""
            INSERT INTO doctor_patient (patient_id, doctor_id, assigned_by)
            VALUES (:pid, :did, :by)
            """, new MapSqlParameterSource()
                .addValue("pid", patientId)
                .addValue("did", doctorId)
                .addValue("by", me.userId()));
        
        audit.record(me.userId(), "PATIENT_ASSIGN_DOCTOR", "patient", patientId, 
                    "Doctor ID: " + doctorId);
        
        // Bảng notification không có loại thông báo phân công bác sĩ; bệnh nhân thấy bác sĩ mới ở UI-03.
        return detail(patientId);
    }

    static final String PHONE_FORMAT_MESSAGE = "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0";

    static String normalizePhone(String phone) {
        return phone.replaceAll("[\\s.\\-]", "");
    }

    static boolean validPhone(String phone) {
        return normalizePhone(phone).matches("0\\d{9}");
    }

    /** UI-03: hồ sơ của chính bệnh nhân đang đăng nhập (không có ghi chú hành chính). */
    @Transactional(readOnly = true)
    public Map<String, Object> myProfile() {
        return detail(guard.currentPatientId());
    }

    /** UI-03: bệnh nhân tự sửa số điện thoại và địa chỉ; cả hai bắt buộc. */
    @Transactional
    public Map<String, Object> updateMyContact(String phone, String address) {
        long patientId = guard.currentPatientId();
        Map<String, String> errors = new LinkedHashMap<>();
        if (phone == null || phone.isBlank()) {
            errors.put("phone", "Vui lòng nhập số điện thoại");
        } else if (!validPhone(phone)) {
            errors.put("phone", PHONE_FORMAT_MESSAGE);
        }
        if (address == null || address.isBlank()) {
            errors.put("address", "Vui lòng nhập địa chỉ");
        } else if (address.trim().length() > 255) {
            errors.put("address", "Địa chỉ tối đa 255 ký tự");
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", errors);
        }
        jdbc.update("UPDATE patient SET phone = :phone, address = :address, updated_at = now() WHERE patient_id = :id",
            new MapSqlParameterSource()
                .addValue("phone", normalizePhone(phone))
                .addValue("address", address.trim())
                .addValue("id", patientId));
        syncAccountPhone(patientId);
        audit.record(com.taman.auth.CurrentUser.id(), "PATIENT_CONTACT_UPDATE", "patient", patientId, null);
        return detail(patientId);
    }

    /** Danh sách bác sĩ đang hoạt động cho ô chọn "Bác sĩ phụ trách" (UI-09) và bộ lọc. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> doctors(Long departmentId) {
        AuthUser me = guard.requireRole(Role.STAFF, Role.DOCTOR, Role.ADMIN);
        if (me.is(Role.STAFF)) {
            // TC-4.1-13: nhân viên có khoa chỉ chọn được bác sĩ trong khoa của mình, tham số không vượt được.
            Long myDept = guard.departmentOf(me.userId());
            if (myDept != null) {
                departmentId = myDept;
            }
        }
        MapSqlParameterSource params = new MapSqlParameterSource();
        String filter = "";
        if (departmentId != null) {
            filter = " and u.department_id = :dept";
            params.addValue("dept", departmentId);
        }
        return jdbc.query("""
            select u.user_id, u.full_name, u.department_id, d.name as department_name
              from app_user u left join department d on d.department_id = u.department_id
             where u.role = 'DOCTOR' and u.is_active = true""" + filter + " order by u.full_name",
            params, (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", String.valueOf(rs.getLong("user_id")));
                m.put("fullName", rs.getString("full_name"));
                long dept = rs.getLong("department_id");
                m.put("departmentId", rs.wasNull() ? null : String.valueOf(dept));
                m.put("departmentName", rs.getString("department_name"));
                return m;
            });
    }

    /** Nhân viên có khoa chỉ thao tác trong khoa mình; nhân viên chưa gán khoa được chọn khoa bất kỳ. */
    private Long ownDepartment(AuthUser me, Long requested) {
        Long myDept = guard.departmentOf(me.userId());
        if (myDept == null) {
            return requested;
        }
        if (requested != null && !requested.equals(myDept)) {
            throw ApiException.forbidden();
        }
        return myDept;
    }

    private boolean codeTaken(String code) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM patient WHERE UPPER(patient_code) = :code",
            new MapSqlParameterSource("code", code), Integer.class);
        return n != null && n > 0;
    }

    /** Giữ SĐT tài khoản bệnh nhân (UI-12) khớp với hồ sơ. */
    private void syncAccountPhone(long patientId) {
        jdbc.update("""
            UPDATE app_user u SET phone = p.phone, updated_at = now()
              FROM patient p
             WHERE p.patient_id = :id AND u.user_id = p.user_id
            """, new MapSqlParameterSource("id", patientId));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> departments() {
        guard.requireRole(Role.ADMIN, Role.STAFF, Role.DOCTOR);
        return jdbc.query("select department_id, code, name from department order by name",
            new MapSqlParameterSource(), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", String.valueOf(rs.getLong("department_id")));
                m.put("code", rs.getString("code"));
                m.put("name", rs.getString("name"));
                return m;
            });
    }
}
