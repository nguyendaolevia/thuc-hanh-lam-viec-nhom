package com.taman.config;

import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.session.web.http.HttpSessionIdResolver;

/**
 * Đọc mã phiên từ header "Authorization: Bearer <token>".
 * Token chính là SESSION_ID trong bảng SPRING_SESSION, nên xóa dòng đó là thu hồi phiên ngay.
 * Không dùng cookie, vì vậy không cần CSRF.
 */
public class BearerSessionIdResolver implements HttpSessionIdResolver {

    private static final String PREFIX = "Bearer ";

    @Override
    public List<String> resolveSessionIds(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.regionMatches(true, 0, PREFIX, 0, PREFIX.length())) {
            return List.of();
        }
        String token = header.substring(PREFIX.length()).trim();
        return token.isEmpty() ? List.of() : List.of(token);
    }

    @Override
    public void setSessionId(HttpServletRequest request, HttpServletResponse response, String sessionId) {
        // token được trả trong body của /auth/login, không cần ghi header
    }

    @Override
    public void expireSession(HttpServletRequest request, HttpServletResponse response) {
        // frontend tự xóa token khi đăng xuất
    }
}
