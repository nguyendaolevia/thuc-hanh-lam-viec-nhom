CREATE EXTENSION IF NOT EXISTS btree_gist;

SET TIME ZONE 'Asia/Ho_Chi_Minh';

-- ---------------------------------------------------------------------
-- 1. Tài khoản, phiên đăng nhập (YC-01, YC-02, UI-01, UI-12)
-- ---------------------------------------------------------------------
CREATE TABLE khoa_phong (
    khoa_phong_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ma_khoa_phong   VARCHAR(20)  NOT NULL UNIQUE,
    ten_khoa_phong  VARCHAR(150) NOT NULL
);

CREATE TABLE nguoi_dung (
    nguoi_dung_id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ten_dang_nhap           VARCHAR(50)  NOT NULL,
    mat_khau_bam            VARCHAR(255) NOT NULL,  -- bcrypt
    ho_ten                  VARCHAR(150) NOT NULL,
    vai_tro                 VARCHAR(10)  NOT NULL
                            CHECK (vai_tro IN ('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN')),
    ma_nhan_vien            VARCHAR(20)  UNIQUE,  -- mã nhân viên, bệnh nhân để null
    khoa_phong_id           BIGINT REFERENCES khoa_phong(khoa_phong_id),
    so_dien_thoai           VARCHAR(20),
    email                   VARCHAR(150),
    dang_hoat_dong          BOOLEAN      NOT NULL DEFAULT TRUE,
    ly_do_khoa              VARCHAR(255),
    bat_buoc_doi_mat_khau   BOOLEAN      NOT NULL DEFAULT TRUE,  -- cấp mới / reset thì bắt đổi mật khẩu
    thoi_diem_doi_mat_khau  TIMESTAMPTZ,
    dang_nhap_lan_cuoi      TIMESTAMPTZ,
    nguoi_tao_id            BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao                TIMESTAMPTZ  NOT NULL DEFAULT now(),
    ngay_cap_nhat           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    phien_ban_dong          INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT chk_nguoi_dung_ly_do_khoa CHECK (dang_hoat_dong OR ly_do_khoa IS NOT NULL)
);
-- login không phân biệt hoa thường
CREATE UNIQUE INDEX uq_nguoi_dung_ten_dang_nhap ON nguoi_dung (lower(ten_dang_nhap));
CREATE INDEX ix_nguoi_dung_vai_tro ON nguoi_dung (vai_tro, dang_hoat_dong);

-- lưu session ở server để logout / khóa tài khoản là hủy được ngay, chỉ lưu hash token
CREATE TABLE phien_dang_nhap (
    phien_id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    nguoi_dung_id       BIGINT       NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    token_bam           VARCHAR(128) NOT NULL UNIQUE,
    ngay_tao            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    thoi_diem_het_han   TIMESTAMPTZ  NOT NULL,
    thoi_diem_thu_hoi   TIMESTAMPTZ,
    ly_do_thu_hoi       VARCHAR(30)
                        CHECK (ly_do_thu_hoi IN ('LOGOUT', 'PASSWORD_CHANGED', 'PASSWORD_RESET', 'ACCOUNT_LOCKED', 'EXPIRED')),
    thong_tin_thiet_bi  VARCHAR(255),
    dia_chi_ip          INET
);
CREATE INDEX ix_phien_dang_nhap_hoat_dong ON phien_dang_nhap (nguoi_dung_id) WHERE thoi_diem_thu_hoi IS NULL;

-- ---------------------------------------------------------------------
-- 2. Bệnh nhân và phân công bác sĩ (YC-03, UI-08)
-- ---------------------------------------------------------------------
CREATE SEQUENCE ma_benh_nhan_seq START 1;

CREATE TABLE benh_nhan (
    benh_nhan_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ma_benh_nhan        VARCHAR(20)  NOT NULL UNIQUE
                        DEFAULT ('BN' || lpad(nextval('ma_benh_nhan_seq')::text, 5, '0')),
    ho_ten              VARCHAR(150) NOT NULL,
    ngay_sinh           DATE         NOT NULL,
    gioi_tinh           VARCHAR(10)  NOT NULL CHECK (gioi_tinh IN ('MALE', 'FEMALE', 'OTHER')),
    so_dien_thoai       VARCHAR(20),
    email               VARCHAR(150),
    dia_chi             VARCHAR(255),
    ghi_chu_hanh_chinh  TEXT,  -- ghi chú hành chính
    nguoi_dung_id       BIGINT UNIQUE REFERENCES nguoi_dung(nguoi_dung_id),  -- 1 tài khoản bệnh nhân - 1 hồ sơ
    khoa_phong_id       BIGINT REFERENCES khoa_phong(khoa_phong_id),
    nguoi_tao_id        BIGINT       NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    ngay_cap_nhat       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    phien_ban_dong      INTEGER      NOT NULL DEFAULT 0
);
CREATE INDEX ix_benh_nhan_ho_ten        ON benh_nhan (lower(ho_ten));
CREATE INDEX ix_benh_nhan_so_dien_thoai ON benh_nhan (so_dien_thoai);

-- mỗi bệnh nhân chỉ có 1 bác sĩ đang phụ trách (thoi_diem_ket_thuc null)
CREATE TABLE phan_cong_bac_si (
    phan_cong_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    benh_nhan_id        BIGINT      NOT NULL REFERENCES benh_nhan(benh_nhan_id),
    bac_si_id           BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    nguoi_phan_cong_id  BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_phan_cong TIMESTAMPTZ NOT NULL DEFAULT now(),
    thoi_diem_ket_thuc  TIMESTAMPTZ,
    ly_do_ket_thuc      VARCHAR(255),
    CONSTRAINT chk_phan_cong_ket_thuc CHECK (thoi_diem_ket_thuc IS NULL OR thoi_diem_ket_thuc >= thoi_diem_phan_cong)
);
CREATE UNIQUE INDEX uq_phan_cong_hien_tai ON phan_cong_bac_si (benh_nhan_id) WHERE thoi_diem_ket_thuc IS NULL;
CREATE INDEX ix_phan_cong_bac_si          ON phan_cong_bac_si (bac_si_id)    WHERE thoi_diem_ket_thuc IS NULL;

-- ---------------------------------------------------------------------
-- 3. Lần khám và tóm tắt có phiên bản (YC-03, UI-03, UI-09)
-- ---------------------------------------------------------------------
CREATE TABLE lan_kham (
    lan_kham_id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    benh_nhan_id          BIGINT      NOT NULL REFERENCES benh_nhan(benh_nhan_id),
    bac_si_id             BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    lich_hen_id           BIGINT,  -- fk thêm ở dưới, sau bảng lich_hen
    ngay_kham             DATE        NOT NULL,
    trang_thai            VARCHAR(10) NOT NULL DEFAULT 'DRAFT'
                          CHECK (trang_thai IN ('DRAFT', 'PUBLISHED')),
    -- bản đang hiển thị cho bệnh nhân, phải là bản đã duyệt (xem trigger bên dưới)
    so_phien_ban_cong_bo  INTEGER,
    nguoi_tao_id          BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao              TIMESTAMPTZ NOT NULL DEFAULT now(),
    ngay_cap_nhat         TIMESTAMPTZ NOT NULL DEFAULT now(),
    phien_ban_dong        INTEGER     NOT NULL DEFAULT 0,
    CONSTRAINT chk_lan_kham_cong_bo  CHECK (trang_thai = 'DRAFT' OR so_phien_ban_cong_bo IS NOT NULL),
    -- để bảng con làm fk (lan_kham_id, benh_nhan_id)
    CONSTRAINT uq_lan_kham_benh_nhan UNIQUE (lan_kham_id, benh_nhan_id)
);
CREATE INDEX ix_lan_kham_benh_nhan ON lan_kham (benh_nhan_id, ngay_kham DESC);
CREATE INDEX ix_lan_kham_bac_si    ON lan_kham (bac_si_id, ngay_kham DESC);

-- bản nháp thì sửa trực tiếp, bản đã duyệt muốn sửa thì thêm version mới
-- mỗi lần khám tối đa 1 bản nháp
CREATE TABLE phien_ban_lan_kham (
    phien_ban_lan_kham_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lan_kham_id           BIGINT      NOT NULL REFERENCES lan_kham(lan_kham_id),
    so_phien_ban          INTEGER     NOT NULL,
    chan_doan             TEXT,
    di_ung                TEXT[]      NOT NULL DEFAULT '{}',
    tom_tat               TEXT,
    huong_dan_sau_kham    TEXT,  -- hướng dẫn sau khám
    ly_do_thay_doi        VARCHAR(255),  -- từ phiên bản 2 phải có lý do
    nguoi_tao_id          BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao              TIMESTAMPTZ NOT NULL DEFAULT now(),
    nguoi_duyet_id        BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_duyet       TIMESTAMPTZ,
    UNIQUE (lan_kham_id, so_phien_ban),
    CONSTRAINT chk_pblk_ly_do CHECK (so_phien_ban = 1 OR ly_do_thay_doi IS NOT NULL),
    CONSTRAINT chk_pblk_duyet CHECK ((nguoi_duyet_id IS NULL) = (thoi_diem_duyet IS NULL))
);
CREATE UNIQUE INDEX uq_pblk_mot_ban_nhap ON phien_ban_lan_kham (lan_kham_id) WHERE thoi_diem_duyet IS NULL;

ALTER TABLE lan_kham
    ADD CONSTRAINT fk_lan_kham_phien_ban_cong_bo
    FOREIGN KEY (lan_kham_id, so_phien_ban_cong_bo) REFERENCES phien_ban_lan_kham (lan_kham_id, so_phien_ban);

-- chặn publish bản chưa duyệt
CREATE FUNCTION kiem_tra_phien_ban_kham_da_duyet() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.so_phien_ban_cong_bo IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM phien_ban_lan_kham
         WHERE lan_kham_id = NEW.lan_kham_id
           AND so_phien_ban = NEW.so_phien_ban_cong_bo
           AND thoi_diem_duyet IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Phiên bản % của lần khám % chưa được duyệt', NEW.so_phien_ban_cong_bo, NEW.lan_kham_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_lan_kham_phien_ban_da_duyet
    BEFORE INSERT OR UPDATE OF so_phien_ban_cong_bo ON lan_kham
    FOR EACH ROW EXECUTE FUNCTION kiem_tra_phien_ban_kham_da_duyet();

-- ---------------------------------------------------------------------
-- 4. Kế hoạch chăm sóc, hạng mục, ghi nhận (YC-04, UI-04, UI-09)
--    mỗi phiên bản kế hoạch là 1 dòng, ke_hoach_goc_id trỏ về phiên bản 1
-- ---------------------------------------------------------------------
CREATE TABLE ke_hoach_cham_soc (
    ke_hoach_id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- null ở phiên bản 1
    ke_hoach_goc_id     BIGINT      REFERENCES ke_hoach_cham_soc(ke_hoach_id),
    so_phien_ban        INTEGER     NOT NULL DEFAULT 1,
    benh_nhan_id        BIGINT      NOT NULL,
    lan_kham_id         BIGINT      NOT NULL,
    tieu_de             VARCHAR(200) NOT NULL,
    trang_thai          VARCHAR(12) NOT NULL DEFAULT 'DRAFT'
                        CHECK (trang_thai IN ('DRAFT', 'ACTIVE', 'COMPLETED', 'SUPERSEDED')),
    ngay_bat_dau        DATE        NOT NULL,
    ngay_ket_thuc       DATE,
    ngay_hieu_luc       DATE,  -- ngày hiệu lực khi ban hành
    ly_do_thay_doi      VARCHAR(255),
    nguoi_tao_id        BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao            TIMESTAMPTZ NOT NULL DEFAULT now(),
    nguoi_ban_hanh_id   BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_ban_hanh  TIMESTAMPTZ,
    ngay_cap_nhat       TIMESTAMPTZ NOT NULL DEFAULT now(),
    phien_ban_dong      INTEGER     NOT NULL DEFAULT 0,
    CONSTRAINT chk_khcs_ngay     CHECK (ngay_ket_thuc IS NULL OR ngay_ket_thuc >= ngay_bat_dau),
    CONSTRAINT chk_khcs_ban_hanh CHECK (trang_thai = 'DRAFT' OR thoi_diem_ban_hanh IS NOT NULL),
    CONSTRAINT chk_khcs_ly_do    CHECK (so_phien_ban = 1 OR ly_do_thay_doi IS NOT NULL),
    CONSTRAINT chk_khcs_goc      CHECK ((ke_hoach_goc_id IS NULL) = (so_phien_ban = 1)),
    -- kế hoạch phải cùng bệnh nhân với lần khám
    CONSTRAINT fk_khcs_lan_kham_benh_nhan FOREIGN KEY (lan_kham_id, benh_nhan_id)
        REFERENCES lan_kham (lan_kham_id, benh_nhan_id)
);
CREATE UNIQUE INDEX uq_khcs_phien_ban ON ke_hoach_cham_soc (COALESCE(ke_hoach_goc_id, ke_hoach_id), so_phien_ban);
-- mỗi kế hoạch chỉ 1 phiên bản ACTIVE
-- lúc ban hành: update bản cũ thành SUPERSEDED trước rồi mới active bản mới
CREATE UNIQUE INDEX uq_khcs_dang_ap_dung ON ke_hoach_cham_soc (COALESCE(ke_hoach_goc_id, ke_hoach_id)) WHERE trang_thai = 'ACTIVE';
CREATE INDEX ix_khcs_benh_nhan ON ke_hoach_cham_soc (benh_nhan_id, trang_thai);
CREATE INDEX ix_khcs_lan_kham  ON ke_hoach_cham_soc (lan_kham_id);

-- ke_hoach_goc_id phải là phiên bản 1 của cùng bệnh nhân
CREATE FUNCTION kiem_tra_ke_hoach_goc() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.ke_hoach_goc_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM ke_hoach_cham_soc
         WHERE ke_hoach_id = NEW.ke_hoach_goc_id
           AND ke_hoach_goc_id IS NULL
           AND benh_nhan_id = NEW.benh_nhan_id
    ) THEN
        RAISE EXCEPTION 'ke_hoach_goc_id % phải là phiên bản 1 của cùng bệnh nhân', NEW.ke_hoach_goc_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ke_hoach_cham_soc_goc
    BEFORE INSERT OR UPDATE OF ke_hoach_goc_id, benh_nhan_id ON ke_hoach_cham_soc
    FOR EACH ROW EXECUTE FUNCTION kiem_tra_ke_hoach_goc();

-- mỗi phiên bản có bộ hạng mục riêng, ra phiên bản mới thì copy sang
CREATE TABLE hang_muc_cham_soc (
    hang_muc_id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ke_hoach_id             BIGINT       NOT NULL REFERENCES ke_hoach_cham_soc(ke_hoach_id),
    tieu_de                 VARCHAR(200) NOT NULL CHECK (length(trim(tieu_de)) > 0),
    mo_ta                   TEXT,
    lich_thuc_hien          VARCHAR(100) NOT NULL,  -- vd: Hằng ngày 7:00
    thu_tu_sap_xep          INTEGER      NOT NULL DEFAULT 0,
    sao_chep_tu_hang_muc_id BIGINT REFERENCES hang_muc_cham_soc(hang_muc_id)
);
CREATE INDEX ix_hang_muc_ke_hoach ON hang_muc_cham_soc (ke_hoach_id, thu_tu_sap_xep);

-- ghi nhận của bệnh nhân, mỗi hạng mục mỗi ngày 1 dòng
-- sửa lại thì copy bản cũ sang lich_su_ghi_nhan_cham_soc rồi update
-- không lưu benh_nhan_id, lấy qua hang_muc_cham_soc -> ke_hoach_cham_soc
CREATE TABLE ghi_nhan_cham_soc (
    ghi_nhan_id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hang_muc_id         BIGINT      NOT NULL REFERENCES hang_muc_cham_soc(hang_muc_id),
    ngay_thuc_hien      DATE        NOT NULL,
    thoi_diem_thuc_hien TIMESTAMPTZ NOT NULL,
    trang_thai          VARCHAR(10) NOT NULL CHECK (trang_thai IN ('DONE', 'SKIPPED', 'PARTIAL')),
    ghi_chu             TEXT,  -- khó khăn bệnh nhân gặp
    nguoi_ghi_nhan_id   BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao            TIMESTAMPTZ NOT NULL DEFAULT now(),
    ngay_cap_nhat       TIMESTAMPTZ NOT NULL DEFAULT now(),
    phien_ban_dong      INTEGER     NOT NULL DEFAULT 0,
    UNIQUE (hang_muc_id, ngay_thuc_hien)
);

-- lịch sử sửa ghi nhận, để riêng không bỏ vào nhat_ky_he_thong vì admin đọc được bảng đó
CREATE TABLE lich_su_ghi_nhan_cham_soc (
    lich_su_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ghi_nhan_id         BIGINT      NOT NULL REFERENCES ghi_nhan_cham_soc(ghi_nhan_id),
    trang_thai          VARCHAR(10) NOT NULL,
    ghi_chu             TEXT,
    thoi_diem_thuc_hien TIMESTAMPTZ NOT NULL,
    nguoi_ghi_nhan_id   BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_thay_the  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_lich_su_ghi_nhan ON lich_su_ghi_nhan_cham_soc (ghi_nhan_id, thoi_diem_thay_the);

-- ---------------------------------------------------------------------
-- 5. Khung tiếp nhận và lịch tái khám (YC-05, UI-05, UI-10)
-- ---------------------------------------------------------------------
CREATE TABLE khung_gio_kham (
    khung_gio_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    bac_si_id       BIGINT       NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    bat_dau_luc     TIMESTAMPTZ  NOT NULL,
    ket_thuc_luc    TIMESTAMPTZ  NOT NULL,
    dia_diem        VARCHAR(150) NOT NULL,
    -- dang_mo = false: không nhận lịch mới nữa nhưng khung vẫn chiếm giờ
    -- lúc đặt lịch nhớ select ... for update khung rồi check dang_mo
    dang_mo         BOOLEAN      NOT NULL DEFAULT TRUE,
    nguoi_tao_id    BIGINT       NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_khung_gio_thoi_gian CHECK (ket_thuc_luc > bat_dau_luc),
    -- 1 bác sĩ không có 2 khung trùng giờ
    CONSTRAINT ex_khung_gio_trung_lap EXCLUDE USING gist (
        bac_si_id WITH =, tstzrange(bat_dau_luc, ket_thuc_luc) WITH &&
    ),
    -- cho fk ghép bên lich_hen
    CONSTRAINT uq_khung_gio_ban_sao UNIQUE (khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc)
);
CREATE INDEX ix_khung_gio_bac_si_thoi_gian ON khung_gio_kham (bac_si_id, bat_dau_luc);

CREATE TABLE lich_hen (
    lich_hen_id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    benh_nhan_id              BIGINT      NOT NULL REFERENCES benh_nhan(benh_nhan_id),
    -- bac_si_id, bat_dau_luc, ket_thuc_luc copy từ khung_gio_kham để check trùng giờ của bệnh nhân
    -- có fk ghép với khung_gio_kham nên luôn khớp
    khung_gio_id              BIGINT      NOT NULL,
    bac_si_id                 BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    bat_dau_luc               TIMESTAMPTZ NOT NULL,
    ket_thuc_luc              TIMESTAMPTZ NOT NULL,
    trang_thai                VARCHAR(10) NOT NULL DEFAULT 'CONFIRMED'
                              CHECK (trang_thai IN ('CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'REPLACED')),
    ghi_chu_chuan_bi          TEXT,  -- hướng dẫn chuẩn bị
    ly_do_trang_thai          VARCHAR(255),
    lich_hen_cu_id            BIGINT UNIQUE,  -- lịch cũ bị thay thế (khi đổi lịch)
    nguoi_tao_id              BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    nguoi_doi_trang_thai_id   BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_doi_trang_thai  TIMESTAMPTZ,
    phien_ban_dong            INTEGER     NOT NULL DEFAULT 0,
    CONSTRAINT chk_lich_hen_thoi_gian CHECK (ket_thuc_luc > bat_dau_luc),
    CONSTRAINT chk_lich_hen_ly_do     CHECK (trang_thai NOT IN ('NO_SHOW', 'CANCELLED') OR ly_do_trang_thai IS NOT NULL),
    -- bệnh nhân không có 2 lịch trùng giờ
    CONSTRAINT ex_lich_hen_benh_nhan_trung EXCLUDE USING gist (
        benh_nhan_id WITH =, tstzrange(bat_dau_luc, ket_thuc_luc) WITH &&
    ) WHERE (trang_thai = 'CONFIRMED'),
    CONSTRAINT fk_lich_hen_khung_gio FOREIGN KEY (khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc)
        REFERENCES khung_gio_kham (khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc),
    -- cho fk (lich_hen_id, benh_nhan_id)
    CONSTRAINT uq_lich_hen_benh_nhan UNIQUE (lich_hen_id, benh_nhan_id)
);
-- lịch mới và lịch cũ phải cùng bệnh nhân
ALTER TABLE lich_hen
    ADD CONSTRAINT fk_lich_hen_cu_cung_benh_nhan FOREIGN KEY (lich_hen_cu_id, benh_nhan_id)
    REFERENCES lich_hen (lich_hen_id, benh_nhan_id);
-- 1 khung chỉ 1 lịch, hủy / thay thế thì trả chỗ
CREATE UNIQUE INDEX uq_lich_hen_khung_gio_da_dat ON lich_hen (khung_gio_id)
    WHERE trang_thai IN ('CONFIRMED', 'COMPLETED', 'NO_SHOW');
CREATE INDEX ix_lich_hen_benh_nhan ON lich_hen (benh_nhan_id, bat_dau_luc DESC);
CREATE INDEX ix_lich_hen_thong_ke  ON lich_hen (bat_dau_luc, trang_thai);

ALTER TABLE lan_kham
    ADD CONSTRAINT fk_lan_kham_lich_hen FOREIGN KEY (lich_hen_id, benh_nhan_id)
    REFERENCES lich_hen (lich_hen_id, benh_nhan_id);

-- ---------------------------------------------------------------------
-- 6. Đề nghị đổi lịch (YC-06, UI-05, UI-10)
--    khung mong muốn chưa giữ chỗ, lúc duyệt mới check lại
-- ---------------------------------------------------------------------
CREATE TABLE de_nghi_doi_lich (
    de_nghi_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lich_hen_id             BIGINT       NOT NULL REFERENCES lich_hen(lich_hen_id),
    khung_gio_mong_muon_id  BIGINT       NOT NULL REFERENCES khung_gio_kham(khung_gio_id),
    ly_do                   VARCHAR(500) NOT NULL CHECK (length(trim(ly_do)) > 0),
    trang_thai              VARCHAR(10)  NOT NULL DEFAULT 'PENDING'
                            CHECK (trang_thai IN ('PENDING', 'APPROVED', 'REJECTED')),
    ly_do_quyet_dinh        VARCHAR(500),
    nguoi_quyet_dinh_id     BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_quyet_dinh    TIMESTAMPTZ,
    lich_hen_moi_id         BIGINT UNIQUE REFERENCES lich_hen(lich_hen_id),
    nguoi_tao_id            BIGINT       NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao                TIMESTAMPTZ  NOT NULL DEFAULT now(),
    phien_ban_dong          INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT chk_dndl_quyet_dinh CHECK (trang_thai = 'PENDING' OR (nguoi_quyet_dinh_id IS NOT NULL AND thoi_diem_quyet_dinh IS NOT NULL)),
    CONSTRAINT chk_dndl_tu_choi    CHECK (trang_thai <> 'REJECTED' OR ly_do_quyet_dinh IS NOT NULL),
    CONSTRAINT chk_dndl_chap_thuan CHECK (trang_thai <> 'APPROVED' OR lich_hen_moi_id IS NOT NULL)
);
-- mỗi lịch chỉ 1 đề nghị đang chờ
CREATE UNIQUE INDEX uq_de_nghi_doi_lich_cho_duyet ON de_nghi_doi_lich (lich_hen_id) WHERE trang_thai = 'PENDING';
CREATE INDEX ix_de_nghi_doi_lich_trang_thai ON de_nghi_doi_lich (trang_thai, ngay_tao);

-- ---------------------------------------------------------------------
-- 7. Yêu cầu hỗ trợ (YC-08, UI-06, UI-11)
-- ---------------------------------------------------------------------
CREATE SEQUENCE ma_yeu_cau_ho_tro_seq START 1;

CREATE TABLE yeu_cau_ho_tro (
    yeu_cau_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ma_yeu_cau              VARCHAR(20) NOT NULL UNIQUE
                            DEFAULT ('HT' || lpad(nextval('ma_yeu_cau_ho_tro_seq')::text, 6, '0')),
    benh_nhan_id            BIGINT      NOT NULL REFERENCES benh_nhan(benh_nhan_id),
    loai_yeu_cau            VARCHAR(12) NOT NULL CHECK (loai_yeu_cau IN ('ADMIN', 'CARE', 'REMOTE')),
    noi_dung                TEXT        NOT NULL CHECK (length(trim(noi_dung)) > 0),
    lich_hen_lien_quan_id   BIGINT,  -- có thể null, nếu có thì phải là lịch của bệnh nhân này
    trang_thai              VARCHAR(12) NOT NULL DEFAULT 'PENDING'
                            CHECK (trang_thai IN ('PENDING', 'IN_PROGRESS', 'RESOLVED')),
    nguoi_xu_ly_id          BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    nguoi_tao_id            BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ngay_tao                TIMESTAMPTZ NOT NULL DEFAULT now(),
    nguoi_hoan_thanh_id     BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_hoan_thanh    TIMESTAMPTZ,
    phien_ban_dong          INTEGER     NOT NULL DEFAULT 0,
    -- phải có người nhận mới được chuyển trạng thái
    CONSTRAINT chk_ycht_nguoi_xu_ly CHECK (trang_thai = 'PENDING' OR nguoi_xu_ly_id IS NOT NULL),
    CONSTRAINT chk_ycht_hoan_thanh  CHECK ((trang_thai = 'RESOLVED') = (thoi_diem_hoan_thanh IS NOT NULL)),
    -- check có phản hồi trước khi RESOLVED thì làm ở service
    CONSTRAINT fk_ycht_lich_hen_benh_nhan FOREIGN KEY (lich_hen_lien_quan_id, benh_nhan_id)
        REFERENCES lich_hen (lich_hen_id, benh_nhan_id)
);
CREATE INDEX ix_ycht_benh_nhan  ON yeu_cau_ho_tro (benh_nhan_id, ngay_tao DESC);
CREATE INDEX ix_ycht_hang_doi   ON yeu_cau_ho_tro (trang_thai, nguoi_xu_ly_id, ngay_tao);
CREATE INDEX ix_ycht_hoan_thanh ON yeu_cau_ho_tro (thoi_diem_hoan_thanh) WHERE trang_thai = 'RESOLVED';

CREATE TABLE tin_nhan_ho_tro (
    tin_nhan_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    yeu_cau_id      BIGINT      NOT NULL REFERENCES yeu_cau_ho_tro(yeu_cau_id),
    nguoi_gui_id    BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    loai_tin_nhan   VARCHAR(15) NOT NULL
                    CHECK (loai_tin_nhan IN ('REPLY', 'INFO_REQUEST', 'PATIENT_ADDITION')),
    noi_dung        TEXT        NOT NULL CHECK (length(trim(noi_dung)) > 0),
    ngay_tao        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_tin_nhan_yeu_cau ON tin_nhan_ho_tro (yeu_cau_id, ngay_tao);

CREATE TABLE nhat_ky_phan_cong_ho_tro (
    nhat_ky_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    yeu_cau_id          BIGINT      NOT NULL REFERENCES yeu_cau_ho_tro(yeu_cau_id),
    hanh_dong           VARCHAR(10) NOT NULL CHECK (hanh_dong IN ('CLAIM', 'TRANSFER')),
    tu_nguoi_dung_id    BIGINT REFERENCES nguoi_dung(nguoi_dung_id),
    den_nguoi_dung_id   BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    ly_do               VARCHAR(255),
    nguoi_thuc_hien_id  BIGINT      NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    thoi_diem_thuc_hien TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_nkpc_chuyen_giao CHECK (hanh_dong <> 'TRANSFER' OR ly_do IS NOT NULL)
);
CREATE INDEX ix_nkpc_yeu_cau ON nhat_ky_phan_cong_ho_tro (yeu_cau_id, thoi_diem_thuc_hien);

-- ---------------------------------------------------------------------
-- 8. Thông báo trong web (YC-07, UI-02, UI-07)
--    unique theo người nhận + đối tượng + phiên bản + mốc nhắc để không nhắc trùng
--    tieu_de không ghi nội dung khám
-- ---------------------------------------------------------------------
CREATE TABLE thong_bao (
    thong_bao_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nguoi_nhan_id   BIGINT       NOT NULL REFERENCES nguoi_dung(nguoi_dung_id),
    loai_thong_bao  VARCHAR(25)  NOT NULL CHECK (loai_thong_bao IN (
                        'APPOINTMENT_REMINDER', 'APPOINTMENT_CREATED', 'APPOINTMENT_CHANGED',
                        'RESCHEDULE_RESULT', 'SUPPORT_REPLY', 'CARE_PLAN_PUBLISHED')),
    tieu_de         VARCHAR(200) NOT NULL,
    loai_nguon      VARCHAR(20)  NOT NULL CHECK (loai_nguon IN (
                        'APPOINTMENT', 'RESCHEDULE_REQUEST', 'SUPPORT_REQUEST', 'CARE_PLAN')),
    nguon_id        BIGINT       NOT NULL,
    phien_ban_nguon INTEGER      NOT NULL DEFAULT 1,
    moc_nhac        VARCHAR(20)  NOT NULL DEFAULT '',  -- vd 'T-24H', để '' nếu không phải nhắc lịch
    da_het_hieu_luc BOOLEAN      NOT NULL DEFAULT FALSE,  -- lịch bị hủy / thay thế thì đánh dấu hết hiệu lực
    ngay_tao        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    thoi_diem_doc   TIMESTAMPTZ,
    CONSTRAINT uq_thong_bao_chong_trung UNIQUE (nguoi_nhan_id, loai_thong_bao, loai_nguon, nguon_id, phien_ban_nguon, moc_nhac)
);
CREATE INDEX ix_thong_bao_hop_thu  ON thong_bao (nguoi_nhan_id, ngay_tao DESC);
CREATE INDEX ix_thong_bao_chua_doc ON thong_bao (nguoi_nhan_id) WHERE thoi_diem_doc IS NULL;

-- ---------------------------------------------------------------------
-- 9. Nhật ký thay đổi (QT-08, UI-12 "Lịch sử quản trị")
--    không lưu mật khẩu, token vào du_lieu_cu/du_lieu_moi
--    admin đọc được bảng này nên dữ liệu khám chỉ ghi id, không ghi nội dung
-- ---------------------------------------------------------------------
CREATE TABLE nhat_ky_he_thong (
    nhat_ky_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nguoi_thuc_hien_id  BIGINT REFERENCES nguoi_dung(nguoi_dung_id),  -- null nếu hệ thống tự chạy
    hanh_dong           VARCHAR(40)  NOT NULL,  -- vd USER_CREATE, USER_LOCK
    loai_thuc_the       VARCHAR(30)  NOT NULL,  -- tên bảng
    thuc_the_id         BIGINT       NOT NULL,
    ly_do               VARCHAR(500),
    du_lieu_cu          JSONB,
    du_lieu_moi         JSONB,
    dia_chi_ip          INET,
    ngay_tao            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_nhat_ky_khong_luu_noi_dung_lam_sang CHECK (
        loai_thuc_the NOT IN (
            'lan_kham', 'phien_ban_lan_kham', 'ke_hoach_cham_soc',
            'hang_muc_cham_soc', 'ghi_nhan_cham_soc',
            'yeu_cau_ho_tro', 'tin_nhan_ho_tro'
        )
        OR (du_lieu_cu IS NULL AND du_lieu_moi IS NULL AND ly_do IS NULL)
    )
);
CREATE INDEX ix_nhat_ky_thuc_the        ON nhat_ky_he_thong (loai_thuc_the, thuc_the_id, ngay_tao DESC);
CREATE INDEX ix_nhat_ky_nguoi_thuc_hien ON nhat_ky_he_thong (nguoi_thuc_hien_id, ngay_tao DESC);