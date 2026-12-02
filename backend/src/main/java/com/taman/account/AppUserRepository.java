package com.taman.account;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    /** login_name không phân biệt hoa thường (khớp index uq_app_user_login_name). */
    @Query("select u from AppUser u where lower(u.loginName) = lower(:loginName)")
    Optional<AppUser> findByLoginNameIgnoreCase(String loginName);
}
