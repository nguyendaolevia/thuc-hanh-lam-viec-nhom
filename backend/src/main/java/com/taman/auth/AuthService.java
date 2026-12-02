package com.taman.auth;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.taman.account.AppUser;
import com.taman.account.AppUserRepository;
import com.taman.common.ApiException;

@Service
public class AuthService {

    public static final int MIN_PASSWORD_LENGTH = 10;
    /** BCrypt chỉ dùng 72 byte đầu, dài hơn thì phần sau bị bỏ qua. */
    private static final int MAX_PASSWORD_BYTES = 72;

    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    /** Hash giả để thời gian trả lời khi sai tên đăng nhập giống khi sai mật khẩu. */
    private final String dummyHash;

    public AuthService(AppUserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
        this.dummyHash = encoder.encode("dummy-password-for-timing");
    }

    /**
     * Kiểm tra tên đăng nhập + mật khẩu. Chỉ báo "đang khóa" khi mật khẩu đúng,
     * để người ngoài không dò được tài khoản nào đang bị khóa.
     */
    @Transactional
    public AppUser authenticate(String username, String password) {
        AppUser user = users.findByLoginNameIgnoreCase(username.trim()).orElse(null);
        if (user == null) {
            encoder.matches(password, dummyHash);
            throw invalidCredentials();
        }
        if (!encoder.matches(password, user.getPasswordHash())) {
            throw invalidCredentials();
        }
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED",
                    "Tài khoản đang bị khóa. Vui lòng liên hệ quầy tiếp nhận hoặc Hotline 1900 1234");
        }
        user.setLastLoginAt(Instant.now());
        return user;
    }

    @Transactional(readOnly = true)
    public AppUser load(long userId) {
        return users.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Bạn cần đăng nhập"));
    }

    @Transactional
    public AppUser changePassword(long userId, String currentPassword, String newPassword) {
        AppUser user = load(userId);
        if (!encoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "WRONG_PASSWORD", "Mật khẩu hiện tại không đúng");
        }
        if (currentPassword.equals(newPassword)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SAME_PASSWORD", "Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        checkStrength(newPassword);
        user.setPasswordHash(encoder.encode(newPassword));
        user.setMustChangePassword(false);
        user.setPasswordChangedAt(Instant.now());
        return user;
    }

    /** Dùng chung cho đổi mật khẩu, cấp tài khoản và đặt lại mật khẩu. */
    public static void checkStrength(String password) {
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WEAK_PASSWORD",
                    "Mật khẩu cần tối thiểu " + MIN_PASSWORD_LENGTH + " ký tự");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WEAK_PASSWORD", "Mật khẩu quá dài (tối đa 72 byte)");
        }
        if (password.isBlank() || !password.chars().anyMatch(Character::isLetter)
                || !password.chars().anyMatch(Character::isDigit)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WEAK_PASSWORD", "Mật khẩu cần có cả chữ và số");
        }
    }

    private static ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                "Tên đăng nhập hoặc mật khẩu không chính xác");
    }
}
