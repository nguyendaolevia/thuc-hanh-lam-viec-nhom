package com.taman.notification;

import java.util.Locale;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.taman.auth.CurrentUser;
import com.taman.common.ApiException;

/** UI-07 Thông báo, mọi vai trò. Hợp đồng: docs/api.md mục "Thông báo". */
@RestController
public class NotificationController {

    private final NotificationInbox inbox;

    public NotificationController(NotificationInbox inbox) {
        this.inbox = inbox;
    }

    /** status: ALL (mặc định) hoặc UNREAD — bộ lọc chỉ có hai lựa chọn này (TC-1.3-08). */
    @GetMapping("/me/notifications")
    public Map<String, Object> list(@RequestParam(defaultValue = "ALL") String status,
                                    @RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "20") int limit) {
        boolean unreadOnly = switch (status.trim().toUpperCase(Locale.ROOT)) {
            case "ALL" -> false;
            case "UNREAD" -> true;
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Bộ lọc chỉ nhận ALL hoặc UNREAD", Map.of("status", "Bộ lọc chỉ nhận ALL hoặc UNREAD"));
        };
        return inbox.list(CurrentUser.id(), unreadOnly, page, limit);
    }

    @GetMapping("/me/notifications/unread-count")
    public Map<String, Object> unreadCount() {
        return Map.of("unreadCount", inbox.unreadCount(CurrentUser.id()));
    }

    @PostMapping("/me/notifications/{id}/read")
    public Map<String, Object> markRead(@PathVariable long id) {
        return inbox.markRead(CurrentUser.id(), id);
    }
}
