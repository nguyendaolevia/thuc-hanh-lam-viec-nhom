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

    private static final java.util.Set<String> APPT_STATUSES =
        java.util.Set.of("CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "REPLACED");

    /**
     * UI-13: số đếm vận hành trong kỳ. Lịch đếm theo ngày hẹn; yêu cầu hỗ trợ đếm riêng theo
     * ngày tạo và ngày hoàn tất. Nhân viên chỉ thấy khoa của mình. Không trả dữ liệu bệnh nhân.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> operations(String fromDate, String toDate, String status) {
        AuthUser me = guard.requireRole(Role.ADMIN, Role.STAFF);

        Map<String, String> fieldErrors = new LinkedHashMap<>();
        LocalDate from = parseRequiredDate(fromDate, "fromDate", "Vui lòng chọn Từ ngày", fieldErrors);
        LocalDate to = parseRequiredDate(toDate, "toDate", "Vui lòng chọn Đến ngày", fieldErrors);
        String apptStatus = status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)
            ? null : status.trim().toUpperCase();
        if (apptStatus != null && !APPT_STATUSES.contains(apptStatus)) {
            fieldErrors.put("status", "Trạng thái lịch không hợp lệ");
        }
        if (!fieldErrors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", fieldErrors);
        }
        if (to.isBefore(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Khoảng ngày không hợp lệ: Đến ngày phải sau hoặc bằng Từ ngày",
                Map.of("toDate", "Đến ngày phải sau hoặc bằng Từ ngày"));
        }
        if (to.isAfter(from.plusDays(366))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                "Khoảng ngày tối đa 366 ngày", Map.of("toDate", "Khoảng ngày tối đa 366 ngày"));
        }

        Long dept = me.is(Role.STAFF) ? guard.departmentOf(me.userId()) : null;
        String scopeName = "Toàn hệ thống";
        if (dept != null) {
            List<String> names = jdbc.queryForList("SELECT name FROM department WHERE department_id = :d",
                new MapSqlParameterSource("d", dept), String.class);
            scopeName = names.isEmpty() ? "Khoa của bạn" : names.get(0);
        }

        MapSqlParameterSource p = new MapSqlParameterSource()
            .addValue("from", from)
            .addValue("to", to)
            .addValue("dept", dept)
            .addValue("st", apptStatus);

        Map<String, Map<String, Object>> rows = new java.util.TreeMap<>(java.util.Comparator.reverseOrder());
        jdbc.query("""
            SELECT DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS d,
                   COUNT(*) AS total,
                   COUNT(*) FILTER (WHERE a.status = 'COMPLETED') AS completed,
                   COUNT(*) FILTER (WHERE a.status = 'CONFIRMED') AS confirmed,
                   COUNT(*) FILTER (WHERE a.status = 'NO_SHOW') AS no_show,
                   COUNT(*) FILTER (WHERE a.status = 'CANCELLED') AS cancelled,
                   COUNT(*) FILTER (WHERE a.status = 'REPLACED') AS replaced
            FROM appointment a
            JOIN patient pt ON pt.patient_id = a.patient_id
            WHERE DATE(a.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN :from AND :to
              AND (CAST(:dept AS bigint) IS NULL OR pt.department_id = :dept)
              AND (CAST(:st AS varchar) IS NULL OR a.status = :st)
            GROUP BY 1
            """, p, rs -> {
                Map<String, Object> r = dayRow(rows, rs.getDate("d").toString());
                r.put("appointments", rs.getInt("total"));
                r.put("completed", rs.getInt("completed"));
                r.put("confirmed", rs.getInt("confirmed"));
                r.put("noShow", rs.getInt("no_show"));
                r.put("cancelled", rs.getInt("cancelled"));
                r.put("replaced", rs.getInt("replaced"));
            });
        jdbc.query("""
            SELECT DATE(sr.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS d, COUNT(*) AS n
            FROM support_request sr
            JOIN patient pt ON pt.patient_id = sr.patient_id
            WHERE DATE(sr.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN :from AND :to
              AND (CAST(:dept AS bigint) IS NULL OR pt.department_id = :dept)
            GROUP BY 1
            """, p, rs -> {
                dayRow(rows, rs.getDate("d").toString()).put("supportCreated", rs.getInt("n"));
            });
        jdbc.query("""
            SELECT DATE(sr.resolved_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS d, COUNT(*) AS n
            FROM support_request sr
            JOIN patient pt ON pt.patient_id = sr.patient_id
            WHERE sr.status = 'RESOLVED' AND sr.resolved_at IS NOT NULL
              AND DATE(sr.resolved_at AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN :from AND :to
              AND (CAST(:dept AS bigint) IS NULL OR pt.department_id = :dept)
            GROUP BY 1
            """, p, rs -> {
                dayRow(rows, rs.getDate("d").toString()).put("supportResolved", rs.getInt("n"));
            });

        Map<String, Object> totals = new LinkedHashMap<>();
        for (String k : DAY_KEYS) {
            totals.put(k, rows.values().stream().mapToInt(r -> (Integer) r.get(k)).sum());
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("fromDate", from.toString());
        result.put("toDate", to.toString());
        result.put("status", apptStatus == null ? "ALL" : apptStatus);
        result.put("scope", Map.of("type", dept == null ? "ALL" : "DEPARTMENT", "name", scopeName));
        result.put("appointments", Map.of(
            "total", totals.get("appointments"),
            "completed", totals.get("completed"),
            "confirmed", totals.get("confirmed"),
            "noShow", totals.get("noShow"),
            "cancelled", totals.get("cancelled"),
            "replaced", totals.get("replaced")));
        result.put("support", Map.of(
            "created", totals.get("supportCreated"),
            "resolved", totals.get("supportResolved")));
        result.put("rows", List.copyOf(rows.values()));
        result.put("totals", totals);
        return result;
    }

    private static final List<String> DAY_KEYS = List.of(
        "appointments", "completed", "confirmed", "noShow", "cancelled", "replaced",
        "supportCreated", "supportResolved");

    private static Map<String, Object> dayRow(Map<String, Map<String, Object>> rows, String date) {
        return rows.computeIfAbsent(date, d -> {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("date", d);
            for (String k : DAY_KEYS) {
                r.put(k, 0);
            }
            return r;
        });
    }

    private static LocalDate parseRequiredDate(String raw, String field, String emptyMessage,
                                               Map<String, String> fieldErrors) {
        if (raw == null || raw.isBlank()) {
            fieldErrors.put(field, emptyMessage);
            return null;
        }
        try {
            return LocalDate.parse(raw.trim());
        } catch (Exception e) {
            fieldErrors.put(field, "Ngày không hợp lệ (YYYY-MM-DD)");
            return null;
        }
    }
}
