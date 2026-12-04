package com.taman.auth;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;

import com.taman.account.AppUser;
import com.taman.account.Role;
import com.taman.common.ApiException;

class AuthAndAccessPolicyTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private static void actAs(long id, String username, Role role) {
        AuthUser user = new AuthUser(id, username, "Test User", role, false);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(user, null, user.authorities()));
    }

    @Test
    void matKhauDuoi10KyTuHoacThieuChuSoBiTuChoi() {
        ApiException tooShort = assertThrows(ApiException.class, () -> AuthService.checkStrength("Abc@12345"));
        assertEquals(HttpStatus.BAD_REQUEST, tooShort.status());
        assertEquals("WEAK_PASSWORD", tooShort.code());

        ApiException noDigit = assertThrows(ApiException.class, () -> AuthService.checkStrength("Abcdefghij"));
        assertEquals("WEAK_PASSWORD", noDigit.code());

        ApiException noLetter = assertThrows(ApiException.class, () -> AuthService.checkStrength("1234567890"));
        assertEquals("WEAK_PASSWORD", noLetter.code());

        assertDoesNotThrow(() -> AuthService.checkStrength("Abc@123456"));
    }

    @Test
    void nhanVienBiChanKhoiQuyenLamSangVaAdminKhongXemBenhNhan() {
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        AccessGuard guard = new AccessGuard(jdbc);

        actAs(10L, "nv.lan", Role.STAFF);
        ApiException denied = assertThrows(ApiException.class, () -> guard.requireRole(Role.DOCTOR, Role.PATIENT));
        assertEquals(HttpStatus.FORBIDDEN, denied.status());

        actAs(1L, "admin", Role.ADMIN);
        assertFalse(guard.canAccessPatient(1L));
    }

    @Test
    void doiMatKhauThuHoiToanBoPhienKeCaPhienHienTai() {
        AuthService authService = mock(AuthService.class);
        SessionRevoker revoker = mock(SessionRevoker.class);
        SecurityContextRepository repo = mock(SecurityContextRepository.class);
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        AuthController controller = new AuthController(authService, revoker, repo, jdbc);

        AppUser updated = mock(AppUser.class);
        when(updated.getId()).thenReturn(42L);
        when(authService.changePassword(42L, "OldPass@123", "NewPass@123")).thenReturn(updated);

        actAs(42L, "bn.test", Role.PATIENT);
        MockHttpServletRequest req = new MockHttpServletRequest();
        MockHttpSession session = (MockHttpSession) req.getSession(true);
        MockHttpServletResponse res = new MockHttpServletResponse();

        controller.changePassword(new AuthController.ChangePasswordRequest("OldPass@123", "NewPass@123"), req, res);

        verify(revoker).revokeAll(42L);
        assertEquals(true, session.isInvalid());
    }
}
