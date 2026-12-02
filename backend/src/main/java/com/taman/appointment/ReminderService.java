package com.taman.appointment;

import java.time.Instant;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.notification.NotificationService;

/**
 * Nhắc lịch tái khám trước 24 giờ (TC-1.3-02, TC-2.1-13).
 * Chạy định kỳ 5 phút một lần, và chạy ngay cho riêng bệnh nhân khi họ mở trang Tổng quan.
 * Thông báo có khóa chống trùng nên chạy lại nhiều lần vẫn chỉ có một lời nhắc cho mỗi lịch.
 */
@Service
public class ReminderService {

    private static final Logger log = LoggerFactory.getLogger(ReminderService.class);
    static final String MILESTONE = "T-24H";

    private final NamedParameterJdbcTemplate jdbc;
    private final NotificationService notifications;

    public ReminderService(NamedParameterJdbcTemplate jdbc, NotificationService notifications) {
        this.jdbc = jdbc;
        this.notifications = notifications;
    }

    private record Due(long appointmentId, long userId, Instant startAt, String location) {
    }

    @Scheduled(fixedDelayString = "PT5M", initialDelayString = "PT30S")
    @Transactional
    public void remindAll() {
        int created = remind(null);
        if (created > 0) {
            log.info("Da tao {} nhac lich tai kham", created);
        }
    }

    /** Nhắc cho riêng một tài khoản bệnh nhân. @return số lời nhắc mới tạo. */
    @Transactional
    public int remindUser(long userId) {
        return remind(userId);
    }

    private int remind(Long userId) {
        List<Due> due = jdbc.query("""
                select a.appointment_id, p.user_id, a.start_at, s.location
                  from appointment a
                  join patient p on p.patient_id = a.patient_id
                  join appointment_slot s on s.slot_id = a.slot_id
                 where a.status = 'CONFIRMED' and p.user_id is not null
                   and a.start_at > now() and a.start_at <= now() + interval '24 hours'
                   and (cast(:uid as bigint) is null or p.user_id = :uid)""",
                new MapSqlParameterSource("uid", userId),
                (rs, i) -> new Due(rs.getLong("appointment_id"), rs.getLong("user_id"),
                        rs.getTimestamp("start_at").toInstant(), rs.getString("location")));
        int created = 0;
        for (Due d : due) {
            // không ghi chẩn đoán hay nội dung khám vào lời nhắc
            if (notifications.send(d.userId(), "APPOINTMENT_REMINDER",
                    "Nhắc lịch tái khám lúc " + Times.label(d.startAt()) + " tại " + d.location(),
                    "APPOINTMENT", d.appointmentId(), 1, MILESTONE)) {
                created++;
            }
        }
        return created;
    }
}
