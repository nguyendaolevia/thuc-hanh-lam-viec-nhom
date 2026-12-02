package com.taman.auth;

import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Component;

/** Thu hồi phiên đăng nhập: dùng khi khóa tài khoản, đặt lại hoặc đổi mật khẩu. */
@Component
public class SessionRevoker {

    private final FindByIndexNameSessionRepository<? extends Session> sessions;

    public SessionRevoker(FindByIndexNameSessionRepository<? extends Session> sessions) {
        this.sessions = sessions;
    }

    /** Xóa mọi phiên của người dùng. */
    public int revokeAll(long userId) {
        return revokeAllExcept(userId, null);
    }

    /** Xóa mọi phiên của người dùng, trừ phiên keepSessionId (phiên đang dùng để đổi mật khẩu). */
    public int revokeAllExcept(long userId, String keepSessionId) {
        int count = 0;
        for (String id : sessions.findByPrincipalName(String.valueOf(userId)).keySet()) {
            if (!id.equals(keepSessionId)) {
                sessions.deleteById(id);
                count++;
            }
        }
        return count;
    }
}
