package com.taman.account;

import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.audit.AuditService;
import com.taman.auth.AccessGuard;
import com.taman.auth.AuthUser;
import com.taman.auth.CurrentUser;
import com.taman.auth.SessionRevoker;
import com.taman.common.ApiException;

/** UI-12: quản trị tài khoản. Không trả về / ghi nhật ký mật khẩu, không đụng tới nội dung khám. */
@Service
public class AccountService {

    private static final Pattern USERNAME = Pattern.compile("[A-Za-z0-9._-]{3,50}");
    private static final String TEMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final NamedParameterJdbcTemplate jdbc;
    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    private final SessionRevoker revoker;
    private final AuditService audit;
    private final AccessGuard guard;

    public AccountService(NamedParameterJdbcTemplate jdbc, AppUserRepository users, PasswordEncoder encoder,
                          SessionRevoker revoker, AuditService audit, AccessGuard guard) {
        this.jdbc = jdbc;
        this.users = users;
        this.encoder = encoder;
        this.revoker = revoker;
        this.audit = audit;
        this.guard = guard;
    }

    public record CreateCommand(String username, Role role, String profileCode, String fullName,
                                String phone, Long departmentId) {
    }

    // ------------------------------------------------------------------ danh sách

    private static final String SELECT_ACCOUNT = """
            select u.user_id, u.login_name, u.full_name, u.role, u.is_active, u.must_change_password,
                   u.locked_reason, u.last_login_at, u.department_id, d.name as department_name,
                   coalesce(p.patient_code, u.staff_code) as profile_code,
                   coalesce(u.phone, p.phone) as phone
              from app_user u
              left join patient p on p.user_id = u.user_id
              left join department d on d.department_id = u.department_id
            """;

    @Transactional(readOnly = true)
    public Map<String, Object> list(String role, String keyword, Boolean isActive, int page, int limit) {
        AuthUser me = CurrentUser.get();
        MapSqlParameterSource params = new MapSqlParameterSource();
        List<String> where = new ArrayList<>();

        if (!me.is(Role.ADMIN)) {
            // nhân viên / bác sĩ chỉ được lấy danh sách bác sĩ đang hoạt động trong khoa mình (ô chọn bác sĩ)
            guard.requireRole(Role.STAFF, Role.DOCTOR);
            if (!"DOCTOR".equals(role)) {
                throw ApiException.forbidden();
            }
            isActive = Boolean.TRUE;
            Long dept = guard.departmentOf(me.userId());
            if (dept != null) {
                where.add("u.department_id = :myDept");
                params.addValue("myDept", dept);
            }
        }
        if (role != null && !role.isBlank()) {
            where.add("u.role = :role");
            params.addValue("role", role.trim().toUpperCase(Locale.ROOT));
        }
        if (isActive != null) {
            where.add("u.is_active = :active");
            params.addValue("active", isActive);
        }
        if (keyword != null && !keyword.isBlank()) {
            where.add("""
                    (lower(u.login_name) like :kw or lower(u.full_name) like :kw
                     or replace(lower(coalesce(p.patient_code, u.staff_code, '')), '-', '') like :kwCode)""");
            String kw = keyword.trim().toLowerCase(Locale.ROOT);
            params.addValue("kw", "%" + kw + "%");
            params.addValue("kwCode", "%" + kw.replace("-", "") + "%");
        }
        String whereSql = where.isEmpty() ? "" : " where " + String.join(" and ", where);

        int size = Math.clamp(limit, 1, 100);
        int offset = (Math.max(page, 1) - 1) * size;
        params.addValue("limit", size).addValue("offset", offset);

        Integer total = jdbc.queryForObject(
                "select count(*) from app_user u left join patient p on p.user_id = u.user_id" + whereSql,
                params, Integer.class);
        List<Map<String, Object>> items = jdbc.query(
                SELECT_ACCOUNT + whereSql + " order by u.role, u.login_name limit :limit offset :offset",
                params, (rs, i) -> toAccount(rs, me.is(Role.ADMIN)));
        return Map.of("items", items, "total", total == null ? 0 : total);
    }

    private static Map<String, Object> toAccount(ResultSet rs, boolean full) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(rs.getLong("user_id")));
        m.put("username", rs.getString("login_name"));
        m.put("fullName", rs.getString("full_name"));
        m.put("role", rs.getString("role"));
        m.put("isActive", rs.getBoolean("is_active"));
        m.put("departmentName", rs.getString("department_name"));
        if (full) {
            m.put("profileCode", rs.getString("profile_code"));
            m.put("phone", rs.getString("phone"));
            m.put("mustChangePassword", rs.getBoolean("must_change_password"));
            m.put("lockedReason", rs.getString("locked_reason"));
            Timestamp last = rs.getTimestamp("last_login_at");
            m.put("lastLoginAt", last == null ? null : last.toInstant().toString());
        }
        return m;
    }

    // ------------------------------------------------------------------ đối chiếu mã hồ sơ

    /**
     * Mã hồ sơ: bệnh nhân là mã bệnh nhân (BN00001, gõ BN-00001 cũng được);
     * bác sĩ / nhân viên / quản trị là mã nhân viên mới (chưa ai dùng).
     */
    @Transactional(readOnly = true)
    public Map<String, Object> lookupProfile(Role role, String code) {
        guard.requireRole(Role.ADMIN);
        return resolveProfile(role, code, false);
    }

    private Map<String, Object> resolveProfile(Role role, String rawCode, boolean lockRow) {
        if (role == null) {
            throw fieldError("role", "Vui lòng chọn vai trò");
        }
        String code = rawCode == null ? "" : rawCode.trim();
        if (code.isEmpty()) {
            throw fieldError("profileCode", "Vui lòng nhập mã hồ sơ");
        }
        Map<String, Object> patient = findPatientByCode(code, lockRow);

        if (role == Role.PATIENT) {
            if (patient == null) {
                if (staffCodeExists(code)) {
                    throw profileMismatch();
                }
                throw new ApiException(HttpStatus.NOT_FOUND, "PROFILE_NOT_FOUND", "Không tìm thấy hồ sơ có mã " + code,
                        Map.of("profileCode", "Không tìm thấy hồ sơ bệnh nhân"));
            }
            if (patient.get("userId") != null) {
                throw new ApiException(HttpStatus.CONFLICT, "PROFILE_ALREADY_LINKED",
                        "Hồ sơ " + patient.get("profileCode") + " đã được liên kết với tài khoản khác",
                        Map.of("profileCode", "Hồ sơ đã được liên kết với tài khoản khác"));
            }
            patient.remove("userId");
            return patient;
        }

        // vai trò nghiệp vụ: mã hồ sơ là mã nhân viên
        if (patient != null || code.toUpperCase(Locale.ROOT).startsWith("BN")) {
            throw profileMismatch();
        }
        if (staffCodeExists(code)) {
            throw new ApiException(HttpStatus.CONFLICT, "PROFILE_ALREADY_LINKED",
                    "Mã nhân viên " + code + " đã được dùng cho tài khoản khác",
                    Map.of("profileCode", "Mã nhân viên đã được dùng"));
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("profileCode", code.toUpperCase(Locale.ROOT));
        m.put("role", role.name());
        return m;
    }

    private Map<String, Object> findPatientByCode(String code, boolean lockRow) {
        List<Map<String, Object>> rows = jdbc.query("""
                select patient_id, patient_code, full_name, phone, user_id, department_id from patient
                 where replace(upper(patient_code), '-', '') = replace(upper(:code), '-', '')
                """ + (lockRow ? " for update" : ""),
                new MapSqlParameterSource("code", code),
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("patientId", rs.getLong("patient_id"));
                    m.put("profileCode", rs.getString("patient_code"));
                    m.put("fullName", rs.getString("full_name"));
                    m.put("phone", rs.getString("phone"));
                    m.put("role", Role.PATIENT.name());
                    long uid = rs.getLong("user_id");
                    m.put("userId", rs.wasNull() ? null : uid);
                    long dept = rs.getLong("department_id");
                    m.put("departmentId", rs.wasNull() ? null : dept);
                    return m;
                });
        return rows.isEmpty() ? null : rows.get(0);
    }

    private boolean staffCodeExists(String code) {
        Integer n = jdbc.queryForObject("select count(*) from app_user where upper(staff_code) = upper(:code)",
                new MapSqlParameterSource("code", code), Integer.class);
        return n != null && n > 0;
    }

    private static ApiException profileMismatch() {
        return new ApiException(HttpStatus.BAD_REQUEST, "PROFILE_ROLE_MISMATCH",
                "Mã hồ sơ không khớp với vai trò đã chọn",
                Map.of("profileCode", "Mã hồ sơ không khớp với vai trò"));
    }

    // ------------------------------------------------------------------ cấp tài khoản

    @Transactional
    public Map<String, Object> create(CreateCommand cmd) {
        AuthUser me = guard.requireRole(Role.ADMIN);

        Map<String, String> errors = new LinkedHashMap<>();
        String username = cmd.username() == null ? "" : cmd.username().trim();
        if (username.isEmpty()) {
            errors.put("username", "Vui lòng nhập tên đăng nhập");
        } else if (!USERNAME.matcher(username).matches()) {
            errors.put("username", "Tên đăng nhập 3–50 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch");
        }
        if (cmd.role() == null) {
            errors.put("role", "Vui lòng chọn vai trò");
        }
        if (cmd.profileCode() == null || cmd.profileCode().isBlank()) {
            errors.put("profileCode", "Vui lòng nhập mã hồ sơ");
        }
        if (cmd.role() != null && cmd.role() != Role.PATIENT && (cmd.fullName() == null || cmd.fullName().isBlank())) {
            errors.put("fullName", "Vui lòng nhập họ tên");
        }
        if ((cmd.role() == Role.STAFF || cmd.role() == Role.DOCTOR) && cmd.departmentId() == null) {
            errors.put("departmentId", "Vui lòng chọn khoa công tác");
        }
        if (cmd.departmentId() != null) {
            Integer deptExists = jdbc.queryForObject("select count(*) from department where department_id = :id",
                    new MapSqlParameterSource("id", cmd.departmentId()), Integer.class);
            if (deptExists == null || deptExists == 0) {
                errors.put("departmentId", "Khoa không tồn tại");
            }
        }
        if (cmd.phone() != null && !cmd.phone().isBlank() && !cmd.phone().replace(" ", "").matches("0\\d{9}")) {
            errors.put("phone", "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0");
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", errors);
        }
        if (users.findByLoginNameIgnoreCase(username).isPresent()) {
            throw usernameExists();
        }

        Map<String, Object> profile = resolveProfile(cmd.role(), cmd.profileCode(), true);
        boolean isPatient = cmd.role() == Role.PATIENT;
        String tempPassword = generateTempPassword();

        AppUser user = new AppUser();
        user.setLoginName(username);
        user.setPasswordHash(encoder.encode(tempPassword));
        user.setRole(cmd.role());
        user.setMustChangePassword(true);
        user.setCreatedBy(me.userId());
        String phone = cmd.phone() == null || cmd.phone().isBlank() ? null : cmd.phone().replace(" ", "");
        if (isPatient) {
            user.setFullName((String) profile.get("fullName"));
            user.setPhone(phone != null ? phone : (String) profile.get("phone"));
            user.setDepartmentId((Long) profile.get("departmentId"));
        } else {
            user.setFullName(cmd.fullName().trim());
            user.setStaffCode((String) profile.get("profileCode"));
            user.setPhone(phone);
            user.setDepartmentId(cmd.departmentId());
        }
        try {
            user = users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            String msg = e.getMostSpecificCause() != null ? e.getMostSpecificCause().getMessage() : e.getMessage();
            if (msg != null && (msg.toLowerCase(Locale.ROOT).contains("login_name")
                    || msg.toLowerCase(Locale.ROOT).contains("username"))) {
                throw usernameExists(); // hai người cấp cùng tên một lúc
            }
            throw e;
        }
        if (isPatient) {
            jdbc.update("update patient set user_id = :uid, updated_at = now() where patient_id = :pid",
                    new MapSqlParameterSource("uid", user.getId()).addValue("pid", profile.get("patientId")));
        }
        audit.record(me.userId(), "USER_CREATE", "app_user", user.getId(),
                "Cấp tài khoản " + cmd.role().name() + ", hồ sơ " + profile.get("profileCode"));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(user.getId()));
        out.put("username", user.getLoginName());
        out.put("fullName", user.getFullName());
        out.put("role", user.getRole().name());
        out.put("isActive", true);
        out.put("mustChangePassword", true);
        out.put("profileCode", profile.get("profileCode"));
        out.put("temporaryPassword", tempPassword); // chỉ trả một lần, không lưu ở đâu khác
        return out;
    }

    // ------------------------------------------------------------------ khóa / mở khóa

    @Transactional
    public Map<String, Object> updateStatus(long userId, Boolean isActive, String reason) {
        AuthUser me = guard.requireRole(Role.ADMIN);
        if (isActive == null) {
            throw fieldError("isActive", "Thiếu trạng thái cần chuyển");
        }
        if (reason == null || reason.isBlank()) {
            throw fieldError("reason", "Vui lòng nhập lý do");
        }
        if (reason.length() > 255) {
            throw fieldError("reason", "Lý do tối đa 255 ký tự");
        }
        AppUser target = loadForUpdate(userId);
        if (!isActive) {
            if (target.getId() == me.userId()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "CANNOT_LOCK_SELF",
                        "Không thể tự khóa tài khoản đang đăng nhập");
            }
            if (target.getRole() == Role.ADMIN && target.isActive()) {
                // Khóa toàn bộ hàng ADMIN đang hoạt động để tránh hai quản trị viên khóa đồng thời admin cuối cùng.
                List<Long> activeAdmins = jdbc.getJdbcTemplate().queryForList(
                        "select user_id from app_user where role = 'ADMIN' and is_active for update", Long.class);
                if (activeAdmins.size() <= 1) {
                    throw new ApiException(HttpStatus.CONFLICT, "LAST_ADMIN",
                            "Phải luôn còn ít nhất một quản trị viên đang hoạt động");
                }
            }
        }
        if (target.isActive() == isActive) {
            throw new ApiException(HttpStatus.CONFLICT, "STATUS_UNCHANGED",
                    isActive ? "Tài khoản đang hoạt động" : "Tài khoản đã bị khóa từ trước");
        }
        target.setActive(isActive);
        target.setLockedReason(isActive ? null : reason.trim());
        users.saveAndFlush(target);
        if (!isActive) {
            revoker.revokeAll(target.getId());
        }
        audit.record(me.userId(), isActive ? "USER_UNLOCK" : "USER_LOCK", "app_user", target.getId(), reason.trim());
        return Map.of("id", String.valueOf(target.getId()), "isActive", target.isActive());
    }

    // ------------------------------------------------------------------ đặt lại mật khẩu

    @Transactional
    public Map<String, Object> resetPassword(long userId, String reason) {
        AuthUser me = guard.requireRole(Role.ADMIN);
        if (reason != null && reason.trim().length() > 255) {
            throw fieldError("reason", "Lý do tối đa 255 ký tự");
        }
        AppUser target = loadForUpdate(userId);
        String tempPassword = generateTempPassword();
        target.setPasswordHash(encoder.encode(tempPassword));
        target.setMustChangePassword(true);
        users.saveAndFlush(target);
        revoker.revokeAll(target.getId());
        audit.record(me.userId(), "USER_RESET_PASSWORD", "app_user", target.getId(),
                reason == null || reason.isBlank() ? null : reason.trim());
        return Map.of("message", "Đã đặt lại mật khẩu", "temporaryPassword", tempPassword);
    }

    // ------------------------------------------------------------------ lịch sử quản trị

    @Transactional(readOnly = true)
    public Map<String, Object> auditLogs(Long userId, int page, int limit) {
        guard.requireRole(Role.ADMIN);
        int size = Math.clamp(limit, 1, 100);
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("limit", size)
                .addValue("offset", (Math.max(page, 1) - 1) * size)
                .addValue("uid", userId);
        String filter = " where a.entity_type = 'app_user'" + (userId == null ? "" : " and a.entity_id = :uid");
        Integer total = jdbc.queryForObject("select count(*) from audit_log a" + filter, params, Integer.class);
        List<Map<String, Object>> items = jdbc.query("""
                select a.audit_id, a.action, a.reason, a.created_at,
                       actor.login_name as actor_username, actor.full_name as actor_name,
                       t.login_name as target_username,
                       coalesce(p.patient_code, t.staff_code) as target_profile_code
                  from audit_log a
                  left join app_user actor on actor.user_id = a.actor_id
                  left join app_user t on t.user_id = a.entity_id
                  left join patient p on p.user_id = t.user_id
                """ + filter + " order by a.created_at desc, a.audit_id desc limit :limit offset :offset",
                params, (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", String.valueOf(rs.getLong("audit_id")));
                    m.put("at", rs.getTimestamp("created_at").toInstant().toString());
                    m.put("action", rs.getString("action"));
                    m.put("actorUsername", rs.getString("actor_username"));
                    m.put("actorName", rs.getString("actor_name"));
                    m.put("targetUsername", rs.getString("target_username"));
                    m.put("targetProfileCode", rs.getString("target_profile_code"));
                    m.put("reason", rs.getString("reason"));
                    return m;
                });
        return Map.of("items", items, "total", total == null ? 0 : total);
    }

    // ------------------------------------------------------------------ tiện ích

    private AppUser loadForUpdate(long userId) {
        // khóa dòng trước khi đọc, để hai quản trị viên không cùng sửa một tài khoản
        List<Long> locked = jdbc.queryForList("select user_id from app_user where user_id = :id for update",
                new MapSqlParameterSource("id", userId), Long.class);
        if (locked.isEmpty()) {
            throw ApiException.notFound("USER_NOT_FOUND", "Không tìm thấy tài khoản");
        }
        return users.findById(userId).orElseThrow();
    }

    /** 12 ký tự, luôn có chữ hoa, chữ thường và số. */
    static String generateTempPassword() {
        while (true) {
            StringBuilder sb = new StringBuilder(12);
            for (int i = 0; i < 12; i++) {
                sb.append(TEMP_ALPHABET.charAt(RANDOM.nextInt(TEMP_ALPHABET.length())));
            }
            String s = sb.toString();
            if (s.chars().anyMatch(Character::isUpperCase) && s.chars().anyMatch(Character::isLowerCase)
                    && s.chars().anyMatch(Character::isDigit)) {
                return s;
            }
        }
    }

    private static ApiException usernameExists() {
        return new ApiException(HttpStatus.CONFLICT, "USERNAME_EXISTS", "Tên đăng nhập đã tồn tại",
                Map.of("username", "Tên đăng nhập đã tồn tại"));
    }

    private static ApiException fieldError(String field, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message, Map.of(field, message));
    }
}
