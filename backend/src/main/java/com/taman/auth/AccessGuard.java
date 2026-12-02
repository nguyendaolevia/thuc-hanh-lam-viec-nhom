package com.taman.auth;

import java.util.Arrays;
import java.util.List;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import com.taman.account.Role;
import com.taman.common.ApiException;

/**
 * Kiểm quyền theo đối tượng, dùng chung cho mọi module. Quy tắc:
 * <ul>
 *   <li>Bệnh nhân chỉ thấy hồ sơ của chính mình.</li>
 *   <li>Bác sĩ chỉ thấy bệnh nhân đang được phân công cho mình.</li>
 *   <li>Nhân viên y tế chỉ thấy bệnh nhân cùng khoa (nhân viên chưa gán khoa thì thấy hết).</li>
 *   <li>Quản trị viên không xem dữ liệu chăm sóc của bệnh nhân.</li>
 * </ul>
 * Ví dụ trong service:
 * <pre>
 *   guard.requireRole(Role.STAFF, Role.DOCTOR);
 *   guard.checkPatient(patientId);       // 403 nếu không được xem bệnh nhân này
 *   long myPatientId = guard.currentPatientId();  // chỉ dùng cho tài khoản bệnh nhân
 * </pre>
 */
@Component
public class AccessGuard {

    private final NamedParameterJdbcTemplate jdbc;

    public AccessGuard(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Người đang đăng nhập phải có một trong các vai trò này, không thì 403. */
    public AuthUser requireRole(Role... roles) {
        AuthUser me = CurrentUser.get();
        if (Arrays.stream(roles).noneMatch(me::is)) {
            throw ApiException.forbidden();
        }
        return me;
    }

    /** Mã hồ sơ bệnh nhân (patient_id) gắn với tài khoản bệnh nhân đang đăng nhập. */
    public long currentPatientId() {
        AuthUser me = requireRole(Role.PATIENT);
        List<Long> ids = jdbc.queryForList(
                "select patient_id from patient where user_id = :uid",
                new MapSqlParameterSource("uid", me.userId()), Long.class);
        if (ids.isEmpty()) {
            throw ApiException.notFound("PATIENT_NOT_FOUND", "Tài khoản chưa được liên kết với hồ sơ bệnh nhân");
        }
        return ids.get(0);
    }

    /** Được xem / thao tác trên bệnh nhân này không. */
    public boolean canAccessPatient(long patientId) {
        AuthUser me = CurrentUser.get();
        var params = new MapSqlParameterSource()
                .addValue("pid", patientId)
                .addValue("uid", me.userId());
        String sql = switch (me.role()) {
            case PATIENT -> "select count(*) from patient where patient_id = :pid and user_id = :uid";
            case DOCTOR -> """
                    select count(*) from doctor_patient
                     where patient_id = :pid and doctor_id = :uid and ended_at is null""";
            case STAFF -> """
                    select count(*) from patient p, app_user u
                     where p.patient_id = :pid and u.user_id = :uid
                       and (u.department_id is null or p.department_id is null
                            or p.department_id = u.department_id)""";
            case ADMIN -> null;
        };
        if (sql == null) {
            return false;
        }
        Integer n = jdbc.queryForObject(sql, params, Integer.class);
        return n != null && n > 0;
    }

    /** 403 nếu không được xem bệnh nhân này (kể cả khi sửa id trên đường dẫn). */
    public void checkPatient(long patientId) {
        if (!canAccessPatient(patientId)) {
            throw ApiException.forbidden();
        }
    }

    /** Khoa của người dùng, null nếu chưa gán khoa. */
    public Long departmentOf(long userId) {
        List<Long> ids = jdbc.queryForList(
                "select department_id from app_user where user_id = :uid",
                new MapSqlParameterSource("uid", userId), Long.class);
        return ids.isEmpty() ? null : ids.get(0);
    }
}
