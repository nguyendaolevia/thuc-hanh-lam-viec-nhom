package com.taman.dashboard;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.account.Role;
import com.taman.auth.AccessGuard;
import com.taman.auth.AuthUser;

@Service
public class DashboardService {

    private final NamedParameterJdbcTemplate jdbc;
    private final AccessGuard guard;

    public DashboardService(NamedParameterJdbcTemplate jdbc, AccessGuard guard) {
        this.jdbc = jdbc;
        this.guard = guard;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> patientDashboard() {
        AuthUser me = guard.requireRole(Role.PATIENT);
        long patientId = guard.currentPatientId();
        
        // Lịch hẹn gần nhất
        List<Map<String, Object>> upcomingAppointments = jdbc.query("""
            SELECT a.appointment_id, a.start_at, a.end_at, a.preparation_note,
                   d.full_name as doctor_name, dept.name as department_name, s.location
            FROM appointment a
            JOIN app_user d ON d.user_id = a.doctor_id
            LEFT JOIN department dept ON dept.department_id = d.department_id
            JOIN appointment_slot s ON s.slot_id = a.slot_id
            WHERE a.patient_id = :pid AND a.status = 'CONFIRMED'
            AND a.start_at > now()
            ORDER BY a.start_at
            LIMIT 3
            """, new MapSqlParameterSource("pid", patientId), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("appointmentId", String.valueOf(rs.getLong("appointment_id")));
                m.put("startAt", rs.getTimestamp("start_at").toInstant().toString());
                m.put("endAt", rs.getTimestamp("end_at").toInstant().toString());
                m.put("doctorName", rs.getString("doctor_name"));
                m.put("departmentName", rs.getString("department_name"));
                m.put("location", rs.getString("location"));
                m.put("preparationNote", rs.getString("preparation_note"));
                return m;
            });
        
        // Tiến độ kế hoạch chăm sóc hôm nay (chỉ lấy kế hoạch đang hiệu lực trong ngày hôm nay, mới nhất trước)
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        Map<String, Object> todayProgress = null;
        
        List<Map<String, Object>> activePlans = jdbc.queryForList("""
            SELECT cp.plan_id, cp.title
            FROM care_plan cp
            WHERE cp.patient_id = :pid AND cp.status = 'ACTIVE'
              AND cp.start_date <= :today
              AND (cp.end_date IS NULL OR cp.end_date >= :today)
            ORDER BY cp.published_at DESC NULLS LAST, cp.plan_id DESC
            LIMIT 1
            """, new MapSqlParameterSource("pid", patientId).addValue("today", today));
        
        if (!activePlans.isEmpty()) {
            long planId = ((Number) activePlans.get(0).get("plan_id")).longValue();
            String planTitle = (String) activePlans.get(0).get("title");
            
            Integer totalItems = jdbc.queryForObject("""
                SELECT COUNT(*) FROM care_item WHERE plan_id = :id
                """, new MapSqlParameterSource("id", planId), Integer.class);
            
            Integer completedToday = jdbc.queryForObject("""
                SELECT COUNT(*)
                FROM care_execution ce
                JOIN care_item ci ON ci.item_id = ce.item_id
                WHERE ci.plan_id = :id AND ce.exec_date = :today
                AND ce.status = 'DONE'
                """, new MapSqlParameterSource()
                    .addValue("id", planId)
                    .addValue("today", today), Integer.class);
            
            todayProgress = Map.of(
                "planId", String.valueOf(planId),
                "planTitle", planTitle,
                "totalItems", totalItems == null ? 0 : totalItems,
                "completedToday", completedToday == null ? 0 : completedToday
            );
        }
        
        // Số yêu cầu hỗ trợ đang chờ
        Integer pendingSupportRequests = jdbc.queryForObject("""
            SELECT COUNT(*) FROM support_request
            WHERE patient_id = :pid AND status IN ('PENDING', 'IN_PROGRESS')
            """, new MapSqlParameterSource("pid", patientId), Integer.class);
        
        // Thông báo chưa đọc (5 mới nhất)
        List<Map<String, Object>> recentNotifications = jdbc.query("""
            SELECT n.notification_id, n.type, n.title, n.created_at, n.is_expired
            FROM notification n
            WHERE n.recipient_id = :uid AND n.read_at IS NULL
            ORDER BY n.created_at DESC
            LIMIT 5
            """, new MapSqlParameterSource("uid", me.userId()), (rs, i) -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("notificationId", String.valueOf(rs.getLong("notification_id")));
                m.put("type", rs.getString("type"));
                m.put("title", rs.getString("title"));
                m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
                m.put("isExpired", rs.getBoolean("is_expired"));
                return m;
            });
        
        Integer unreadNotifications = jdbc.queryForObject("""
            SELECT COUNT(*) FROM notification
            WHERE recipient_id = :uid AND read_at IS NULL
            """, new MapSqlParameterSource("uid", me.userId()), Integer.class);
        
        return Map.of(
            "upcomingAppointments", upcomingAppointments,
            "todayProgress", todayProgress != null ? todayProgress : Map.of(),
            "pendingSupportRequests", pendingSupportRequests == null ? 0 : pendingSupportRequests,
            "recentNotifications", recentNotifications,
            "unreadNotifications", unreadNotifications == null ? 0 : unreadNotifications
        );
    }

}
