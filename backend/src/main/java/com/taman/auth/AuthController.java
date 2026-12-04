package com.taman.auth;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.taman.account.AppUser;

/** UI-01. Hợp đồng: docs/api.md mục 1, frontend/src/api.js authApi. */
@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService auth;
    private final SessionRevoker revoker;
    private final SecurityContextRepository contextRepository;
    private final NamedParameterJdbcTemplate jdbc;

    public AuthController(AuthService auth, SessionRevoker revoker, SecurityContextRepository contextRepository,
                          NamedParameterJdbcTemplate jdbc) {
        this.auth = auth;
        this.revoker = revoker;
        this.contextRepository = contextRepository;
        this.jdbc = jdbc;
    }

    public record LoginRequest(
            @NotBlank(message = "Vui lòng nhập tên đăng nhập") String username,
            @NotBlank(message = "Vui lòng nhập mật khẩu") String password) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại") String currentPassword,
            @NotBlank(message = "Vui lòng nhập mật khẩu mới") String newPassword) {
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest body,
                                     HttpServletRequest req, HttpServletResponse res) {
        AppUser user = auth.authenticate(body.username(), body.password());

        // bỏ phiên cũ (nếu có) để mỗi lần đăng nhập có token mới
        HttpSession old = req.getSession(false);
        if (old != null) {
            old.invalidate();
        }
        String token = startSession(AuthUser.from(user), req, res);

        return Map.of(
                "accessToken", token,
                "role", user.getRole().name(),
                "mustChangePassword", user.isMustChangePassword(),
                "user", Map.of(
                        "id", String.valueOf(user.getId()),
                        "username", user.getLoginName(),
                        "fullName", user.getFullName()));
    }

    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletRequest req) {
        HttpSession session = req.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return Map.of("message", "Logged out");
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        AppUser user = auth.load(CurrentUser.id());
        Map<String, Object> me = new LinkedHashMap<>();
        me.put("id", String.valueOf(user.getId()));
        me.put("username", user.getLoginName());
        me.put("fullName", user.getFullName());
        me.put("role", user.getRole().name());
        me.put("mustChangePassword", user.isMustChangePassword());
        // Dòng phụ trên thanh trên cùng (Figma): mã BN cho bệnh nhân, tên khoa cho nhân viên và bác sĩ.
        var params = new MapSqlParameterSource("uid", user.getId());
        List<String> code = jdbc.queryForList("select patient_code from patient where user_id = :uid", params, String.class);
        List<String> dept = jdbc.queryForList("""
                select d.name from app_user u join department d on d.department_id = u.department_id
                 where u.user_id = :uid""", params, String.class);
        me.put("patientCode", code.isEmpty() ? null : code.get(0));
        me.put("departmentName", dept.isEmpty() ? null : dept.get(0));
        return me;
    }

    @PostMapping("/change-password")
    public Map<String, String> changePassword(@Valid @RequestBody ChangePasswordRequest body,
                                              HttpServletRequest req, HttpServletResponse res) {
        AppUser user = auth.changePassword(CurrentUser.id(), body.currentPassword(), body.newPassword());

        // Thu hồi toàn bộ phiên cũ (kể cả phiên hiện tại) để buộc đăng nhập lại bằng mật khẩu mới (TC-1.2-02).
        revoker.revokeAll(user.getId());
        HttpSession session = req.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return Map.of("message", "Password updated");
    }

    private String startSession(AuthUser principal, HttpServletRequest req, HttpServletResponse res) {
        saveContext(principal, req, res);
        return req.getSession().getId();
    }

    private void saveContext(AuthUser principal, HttpServletRequest req, HttpServletResponse res) {
        SecurityContext ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                principal, null, principal.authorities()));
        SecurityContextHolder.setContext(ctx);
        contextRepository.saveContext(ctx, req, res);
    }
}
