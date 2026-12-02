package com.taman.appointment;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;

import com.taman.common.ApiException;

/** Giờ giấc theo Asia/Ho_Chi_Minh: người dùng nhập ngày + giờ Việt Nam, CSDL lưu timestamptz. */
final class Times {

    static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Pattern HH_MM = Pattern.compile("([01]\\d|2[0-3]):[0-5]\\d");
    private static final DateTimeFormatter LABEL = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy").withZone(VN);

    private Times() {
    }

    static LocalDate today() {
        return LocalDate.now(VN);
    }

    static Timestamp ts(Instant instant) {
        return instant == null ? null : Timestamp.from(instant);
    }

    static String iso(Timestamp t) {
        return t == null ? null : t.toInstant().toString();
    }

    /** "08:00 30/10/2026" để ghi vào tiêu đề thông báo. */
    static String label(Instant instant) {
        return LABEL.format(instant);
    }

    static Instant startOfDay(LocalDate day) {
        return day.atStartOfDay(VN).toInstant();
    }

    static LocalDate parseDate(String value, String field) {
        if (value == null || value.isBlank()) {
            throw invalid(field, "Vui lòng chọn ngày");
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw invalid(field, "Ngày không hợp lệ");
        }
    }

    static LocalTime parseTime(String value, String field) {
        if (value == null || value.isBlank()) {
            throw invalid(field, "Vui lòng nhập giờ");
        }
        if (!HH_MM.matcher(value.trim()).matches()) {
            throw invalid(field, "Giờ không hợp lệ, nhập theo dạng HH:mm (00:00 – 23:59)");
        }
        return LocalTime.parse(value.trim());
    }

    static Instant at(LocalDate day, LocalTime time) {
        return day.atTime(time).atZone(VN).toInstant();
    }

    static ApiException invalid(String field, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message, Map.of(field, message));
    }

    /** Lỗi do ràng buộc CSDL có tên này (dùng khi hai người thao tác cùng lúc). */
    static boolean violates(DataAccessException e, String constraint) {
        Throwable cause = e.getMostSpecificCause();
        return cause.getMessage() != null && cause.getMessage().contains(constraint);
    }
}
