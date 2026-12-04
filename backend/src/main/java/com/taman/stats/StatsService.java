package com.taman.stats;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.account.Role;
import com.taman.auth.AccessGuard;
import com.taman.auth.AuthUser;
import com.taman.common.ApiException;

@Service
public class StatsService {

    private final NamedParameterJdbcTemplate jdbc;
    private final AccessGuard guard;

    public StatsService(NamedParameterJdbcTemplate jdbc, AccessGuard guard) {
        this.jdbc = jdbc;
        this.guard = guard;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> overview() {
        AuthUser me = guard.requireRole(Role.ADMIN, Role.STAFF);
        
        Long departmentId = null;
        if (me.is(Role.STAFF)) {
            departmentId = guard.departmentOf(me.userId());
        }
        
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("dept", departmentId);
        
        // Tổng số bệnh nhân
        Integer totalPatients = jdbc.queryForObject("""
            SELECT COUNT(*) FROM patient p
            WHERE CAST(:dept AS bigint) IS NULL OR p.department_id IS NULL OR p.department_id = :dept
            """, params, Integer.class);
        
        // Tổng số bác sĩ
        Integer totalDoctors = jdbc.queryForObject("""
            SELECT COUNT(*) FROM app_user
            WHERE role = 'DOCTOR' AND is_active = true
            AND (CAST(:dept AS bigint) IS NULL OR department_id = :dept)
            """, params, Integer.class);
        
        // Lịch hẹn hôm nay
        Integer appointmentsToday = jdbc.queryForObject("""
            SELECT COUNT(*) FROM appointment a
            JOIN patient p ON p.patient_id = a.patient_id
            WHERE DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = CURRENT_DATE
            AND a.status = 'CONFIRMED'
            AND (CAST(:dept AS bigint) IS NULL OR p.department_id IS NULL OR p.department_id = :dept)
            """, params, Integer.class);
        
        // Yêu cầu hỗ trợ đang chờ
        Integer pendingSupportRequests = jdbc.queryForObject("""
            SELECT COUNT(*) FROM support_request sr
            JOIN patient p ON p.patient_id = sr.patient_id
            WHERE sr.status IN ('PENDING', 'IN_PROGRESS')
            AND (CAST(:dept AS bigint) IS NULL OR p.department_id IS NULL OR p.department_id = :dept)
            """, params, Integer.class);
        
        // Đề nghị đổi lịch đang chờ
        Integer pendingReschedules = jdbc.queryForObject("""
            SELECT COUNT(*) FROM reschedule_request rr
            JOIN appointment a ON a.appointment_id = rr.appointment_id
            JOIN patient p ON p.patient_id = a.patient_id
            WHERE rr.status = 'PENDING'
            AND (CAST(:dept AS bigint) IS NULL OR p.department_id IS NULL OR p.department_id = :dept)
            """, params, Integer.class);
        
        // Kế hoạch chăm sóc đang hiệu lực
        Integer activePlans = jdbc.queryForObject("""
            SELECT COUNT(*) FROM care_plan cp
            JOIN patient p ON p.patient_id = cp.patient_id
            WHERE cp.status = 'ACTIVE'
            AND (CAST(:dept AS bigint) IS NULL OR p.department_id IS NULL OR p.department_id = :dept)
            """, params, Integer.class);
        
        return Map.of(
            "totalPatients", totalPatients == null ? 0 : totalPatients,
            "totalDoctors", totalDoctors == null ? 0 : totalDoctors,
            "appointmentsToday", appointmentsToday == null ? 0 : appointmentsToday,
            "pendingSupportRequests", pendingSupportRequests == null ? 0 : pendingSupportRequests,
            "pendingReschedules", pendingReschedules == null ? 0 : pendingReschedules,
            "activePlans", activePlans == null ? 0 : activePlans
        );
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> appointmentsByDate(String fromDate, String toDate) {
        guard.requireRole(Role.ADMIN, Role.STAFF);
        
        LocalDate from;
        LocalDate to;
        try {
            from = LocalDate.parse(fromDate);
            to = LocalDate.parse(toDate);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("date", "YYYY-MM-DD"));
        }
        
        if (to.isBefore(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Ngày kết thúc phải sau ngày bắt đầu");
        }
        
        return jdbc.query("""
            SELECT DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh') as appointment_date,
                   COUNT(*) as total,
                   COUNT(*) FILTER (WHERE a.status = 'CONFIRMED') as confirmed,
                   COUNT(*) FILTER (WHERE a.status = 'COMPLETED') as completed,
                   COUNT(*) FILTER (WHERE a.status = 'NO_SHOW') as no_show,
                   COUNT(*) FILTER (WHERE a.status = 'CANCELLED') as cancelled
            FROM appointment a
            WHERE DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN :from AND :to
            GROUP BY DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')
            ORDER BY appointment_date
            """, new MapSqlParameterSource()
                .addValue("from", from)
                .addValue("to", to), (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("date", rs.getDate("appointment_date").toString());
                    m.put("total", rs.getInt("total"));
                    m.put("confirmed", rs.getInt("confirmed"));
                    m.put("completed", rs.getInt("completed"));
                    m.put("noShow", rs.getInt("no_show"));
                    m.put("cancelled", rs.getInt("cancelled"));
                    return m;
                });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> supportRequestStats(String fromDate, String toDate) {
        guard.requireRole(Role.ADMIN, Role.STAFF);
        
        LocalDate from;
        LocalDate to;
        try {
            from = LocalDate.parse(fromDate);
            to = LocalDate.parse(toDate);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("date", "YYYY-MM-DD"));
        }
        if (to.isBefore(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Ngày kết thúc phải sau ngày bắt đầu");
        }
        
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("from", from.atStartOfDay())
            .addValue("to", to.plusDays(1).atStartOfDay());
        
        // Thống kê theo loại
        List<Map<String, Object>> byType = jdbc.query("""
            SELECT type,
                   COUNT(*) as total,
                   COUNT(*) FILTER (WHERE status = 'PENDING') as pending,
                   COUNT(*) FILTER (WHERE status = 'IN_PROGRESS') as in_progress,
                   COUNT(*) FILTER (WHERE status = 'RESOLVED') as resolved
            FROM support_request
            WHERE created_at >= :from AND created_at < :to
            GROUP BY type
            ORDER BY type
            """, params, (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("type", rs.getString("type"));
                m.put("total", rs.getInt("total"));
                m.put("pending", rs.getInt("pending"));
                m.put("inProgress", rs.getInt("in_progress"));
                m.put("resolved", rs.getInt("resolved"));
                return m;
            });
        
        // Thống kê tổng quan
        Map<String, Object> summary = jdbc.queryForMap("""
            SELECT COUNT(*) as total,
                   COUNT(*) FILTER (WHERE status = 'PENDING') as pending,
                   COUNT(*) FILTER (WHERE status = 'IN_PROGRESS') as in_progress,
                   COUNT(*) FILTER (WHERE status = 'RESOLVED') as resolved,
                   AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) 
                       FILTER (WHERE status = 'RESOLVED') as avg_resolution_hours
            FROM support_request
            WHERE created_at >= :from AND created_at < :to
            """, params);
        
        return Map.of(
            "fromDate", fromDate,
            "toDate", toDate,
            "summary", summary,
            "byType", byType
        );
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> topDoctors(String fromDate, String toDate, int limit) {
        guard.requireRole(Role.ADMIN, Role.STAFF);
        
        LocalDate from;
        LocalDate to;
        try {
            from = LocalDate.parse(fromDate);
            to = LocalDate.parse(toDate);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("date", "YYYY-MM-DD"));
        }
        if (to.isBefore(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Ngày kết thúc phải sau ngày bắt đầu");
        }
        
        int size = Math.clamp(limit, 1, 50);
        
        return jdbc.query("""
            SELECT d.user_id as doctor_id, d.full_name as doctor_name,
                   d.staff_code, dept.name as department_name,
                   COUNT(DISTINCT a.appointment_id) as total_appointments,
                   COUNT(DISTINCT a.appointment_id) FILTER (WHERE a.status = 'COMPLETED') as completed_appointments,
                   COUNT(DISTINCT CASE WHEN a.status = 'COMPLETED' THEN a.patient_id END) as unique_patients
            FROM app_user d
            LEFT JOIN department dept ON dept.department_id = d.department_id
            LEFT JOIN appointment a ON a.doctor_id = d.user_id 
                AND DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN :from AND :to
            WHERE d.role = 'DOCTOR' AND d.is_active = true
            GROUP BY d.user_id, d.full_name, d.staff_code, dept.name
            ORDER BY completed_appointments DESC, total_appointments DESC
            LIMIT :limit
            """, new MapSqlParameterSource()
                .addValue("from", from)
                .addValue("to", to)
                .addValue("limit", size), (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("doctorId", String.valueOf(rs.getLong("doctor_id")));
                    m.put("doctorName", rs.getString("doctor_name"));
                    m.put("staffCode", rs.getString("staff_code"));
                    m.put("departmentName", rs.getString("department_name"));
                    m.put("totalAppointments", rs.getInt("total_appointments"));
                    m.put("completedAppointments", rs.getInt("completed_appointments"));
                    m.put("uniquePatients", rs.getInt("unique_patients"));
                    return m;
                });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> carePlanCompletion(String fromDate, String toDate) {
        guard.requireRole(Role.ADMIN, Role.STAFF);
        
        LocalDate from;
        LocalDate to;
        try {
            from = LocalDate.parse(fromDate);
            to = LocalDate.parse(toDate);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                "Định dạng ngày không hợp lệ", Map.of("date", "YYYY-MM-DD"));
        }
        if (to.isBefore(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Ngày kết thúc phải sau ngày bắt đầu");
        }
        
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("from", from)
            .addValue("to", to);
        
        // Tính tổng số hạng mục và số đã hoàn thành
        Map<String, Object> overall = jdbc.queryForMap("""
            WITH active_plans AS (
                SELECT cp.plan_id, 
                       COUNT(ci.item_id) as total_items,
                       (:to::date - :from::date + 1) as total_days
                FROM care_plan cp
                JOIN care_item ci ON ci.plan_id = cp.plan_id
                WHERE cp.status = 'ACTIVE'
                GROUP BY cp.plan_id
            ),
            executions AS (
                SELECT ci.plan_id,
                       COUNT(*) FILTER (WHERE ce.status = 'DONE') as done_count,
                       COUNT(*) FILTER (WHERE ce.status = 'SKIPPED') as skipped_count,
                       COUNT(*) FILTER (WHERE ce.status = 'PARTIAL') as partial_count
                FROM care_execution ce
                JOIN care_item ci ON ci.item_id = ce.item_id
                WHERE ce.exec_date BETWEEN :from AND :to
                GROUP BY ci.plan_id
            )
            SELECT 
                COALESCE(SUM(ap.total_items * ap.total_days), 0) as total_expected,
                COALESCE(SUM(e.done_count), 0) as total_done,
                COALESCE(SUM(e.skipped_count), 0) as total_skipped,
                COALESCE(SUM(e.partial_count), 0) as total_partial,
                COUNT(DISTINCT ap.plan_id) as active_plans_count
            FROM active_plans ap
            LEFT JOIN executions e ON e.plan_id = ap.plan_id
            """, params);
        
        // Thống kê theo ngày
        List<Map<String, Object>> daily = jdbc.query("""
            SELECT ce.exec_date,
                   COUNT(*) as total_executions,
                   COUNT(*) FILTER (WHERE ce.status = 'DONE') as done,
                   COUNT(*) FILTER (WHERE ce.status = 'SKIPPED') as skipped,
                   COUNT(*) FILTER (WHERE ce.status = 'PARTIAL') as partial
            FROM care_execution ce
            JOIN care_item ci ON ci.item_id = ce.item_id
            JOIN care_plan cp ON cp.plan_id = ci.plan_id
            WHERE ce.exec_date BETWEEN :from AND :to
            AND cp.status = 'ACTIVE'
            GROUP BY ce.exec_date
            ORDER BY ce.exec_date
            """, params, (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("date", rs.getDate("exec_date").toString());
                m.put("totalExecutions", rs.getInt("total_executions"));
                m.put("done", rs.getInt("done"));
                m.put("skipped", rs.getInt("skipped"));
                m.put("partial", rs.getInt("partial"));
                return m;
            });
        
        long totalExpected = ((Number) overall.get("total_expected")).longValue();
        long totalDone = ((Number) overall.get("total_done")).longValue();
        double completionRate = totalExpected > 0 ? (double) totalDone / totalExpected * 100 : 0;
        
        return Map.of(
            "fromDate", fromDate,
            "toDate", toDate,
            "overall", Map.of(
                "totalExpected", totalExpected,
                "totalDone", totalDone,
                "totalSkipped", overall.get("total_skipped"),
                "totalPartial", overall.get("total_partial"),
                "activePlansCount", overall.get("active_plans_count"),
                "completionRate", String.format("%.1f", completionRate)
            ),
            "daily", daily
        );
    }
}
