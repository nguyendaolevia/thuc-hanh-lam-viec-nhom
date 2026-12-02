-- Một phòng khám không có 2 khung giờ trùng nhau, kể cả của 2 bác sĩ khác nhau (TC-4.2-11)
ALTER TABLE appointment_slot
    ADD CONSTRAINT ex_slot_room_overlap EXCLUDE USING gist (
        lower(location) WITH =, tstzrange(start_at, end_at) WITH &&
    );
