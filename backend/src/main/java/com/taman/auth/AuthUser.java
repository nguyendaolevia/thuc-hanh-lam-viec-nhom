package com.taman.auth;

import java.io.Serializable;
import java.util.List;

import org.springframework.security.core.AuthenticatedPrincipal;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import com.taman.account.AppUser;
import com.taman.account.Role;

/**
 * Người đang đăng nhập, lưu trong phiên (SPRING_SESSION_ATTRIBUTES).
 * getName() = user_id để Spring Session ghi vào PRINCIPAL_NAME, nhờ đó thu hồi được mọi phiên của một người.
 */
public record AuthUser(long userId, String username, String fullName, Role role, boolean mustChangePassword)
        implements AuthenticatedPrincipal, Serializable {

    public static AuthUser from(AppUser u) {
        return new AuthUser(u.getId(), u.getLoginName(), u.getFullName(), u.getRole(), u.isMustChangePassword());
    }

    @Override
    public String getName() {
        return String.valueOf(userId);
    }

    public List<GrantedAuthority> authorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    public boolean is(Role r) {
        return role == r;
    }
}
