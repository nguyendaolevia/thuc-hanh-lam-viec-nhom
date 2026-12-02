package com.taman.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import com.taman.common.ApiException;

/**
 * Lấy người đang đăng nhập trong service / controller:
 *   AuthUser me = CurrentUser.get();
 *   if (me.is(Role.PATIENT)) { ... }
 */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static AuthUser get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser user) {
            return user;
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Bạn cần đăng nhập");
    }

    public static long id() {
        return get().userId();
    }
}
