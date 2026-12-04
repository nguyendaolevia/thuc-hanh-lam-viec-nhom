-- V1 khai báo kind VARCHAR(15) nhưng CHECK cho phép PATIENT_ADDITION (16 ký tự):
-- bệnh nhân gửi bổ sung (UI-06) bị lỗi. Nới cột để khớp với CHECK.
ALTER TABLE support_message ALTER COLUMN kind TYPE VARCHAR(20);
