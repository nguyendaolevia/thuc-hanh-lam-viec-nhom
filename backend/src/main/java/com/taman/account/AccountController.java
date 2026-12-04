package com.taman.account;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** UI-12. Hợp đồng: docs/api.md mục 2. Quyền kiểm trong AccountService. */
@RestController
public class AccountController {

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    public record CreateRequest(String username, Role role, String profileCode, String fullName,
                                String phone, String departmentId) {
    }

    public record StatusRequest(Boolean isActive, String reason) {
    }

    public record ResetRequest(String reason) {
    }

    @GetMapping("/users")
    public Map<String, Object> list(@RequestParam(required = false) String role,
                                    @RequestParam(required = false) String keyword,
                                    @RequestParam(required = false) Boolean isActive,
                                    @RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "20") int limit) {
        return accounts.list(role, keyword, isActive, page, limit);
    }

    @GetMapping("/users/profile-lookup")
    public Map<String, Object> lookup(@RequestParam(required = false) Role role,
                                      @RequestParam(required = false) String code) {
        return accounts.lookupProfile(role, code);
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody CreateRequest body) {
        Long dept = null;
        if (body.departmentId() != null && !body.departmentId().isBlank()) {
            try {
                dept = Long.valueOf(body.departmentId().trim());
            } catch (NumberFormatException e) {
                throw com.taman.common.ApiException.validation(Map.of("departmentId", "Khoa không hợp lệ"));
            }
        }
        return accounts.create(new AccountService.CreateCommand(
                body.username(), body.role(), body.profileCode(), body.fullName(), body.phone(), dept));
    }

    @PatchMapping("/users/{id}/status")
    public Map<String, Object> status(@PathVariable long id, @RequestBody StatusRequest body) {
        return accounts.updateStatus(id, body.isActive(), body.reason());
    }

    @PostMapping("/users/{id}/reset-password")
    public Map<String, Object> reset(@PathVariable long id, @RequestBody(required = false) ResetRequest body) {
        return accounts.resetPassword(id, body == null ? null : body.reason());
    }

    @GetMapping("/audit-logs")
    public Map<String, Object> auditLogs(@RequestParam(required = false) Long userId,
                                         @RequestParam(defaultValue = "1") int page,
                                         @RequestParam(defaultValue = "20") int limit) {
        return accounts.auditLogs(userId, page, limit);
    }
}
