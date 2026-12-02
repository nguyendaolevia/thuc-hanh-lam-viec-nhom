package com.taman.appointment;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.taman.account.Role;
import com.taman.auth.AccessGuard;

/** UI-05, UI-10. Hợp đồng: docs/api.md mục 5. Quyền kiểm trong các service. */
@RestController
public class AppointmentController {

    private final AppointmentService appointments;
    private final RescheduleService reschedules;
    private final ReminderService reminders;
    private final AccessGuard guard;

    public AppointmentController(AppointmentService appointments, RescheduleService reschedules,
                                 ReminderService reminders, AccessGuard guard) {
        this.appointments = appointments;
        this.reschedules = reschedules;
        this.reminders = reminders;
        this.guard = guard;
    }

    public record SlotRequest(String doctorId, String date, String startTime, String endTime, String location) {
        AppointmentService.SlotInput toInput() {
            return new AppointmentService.SlotInput(doctorId, date, startTime, endTime, location);
        }
    }

    /** Có slotId thì dùng khung có sẵn; không thì tạo khung mới từ doctorId/date/startTime/endTime/location. */
    public record CreateAppointmentRequest(String patientId, String slotId, String doctorId, String date,
                                           String startTime, String endTime, String location,
                                           String preparationNote) {
    }

    public record StatusRequest(String status, String reason) {
    }

    public record RescheduleRequest(String desiredSlotId, String reason) {
    }

    public record RejectRequest(String reason) {
    }

    // ------------------------------------------------------------------ nhân viên (UI-10)

    @GetMapping("/slots")
    public List<Map<String, Object>> slots(@RequestParam(required = false) Long doctorId,
                                           @RequestParam(required = false) String date,
                                           @RequestParam(defaultValue = "false") boolean available) {
        return appointments.listSlots(doctorId, date, available);
    }

    @PostMapping("/slots")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createSlot(@RequestBody SlotRequest body) {
        return appointments.createSlot(body.toInput());
    }

    @GetMapping("/appointments")
    public Map<String, Object> list(@RequestParam(required = false) String date,
                                    @RequestParam(required = false) Long doctorId,
                                    @RequestParam(required = false) String status,
                                    @RequestParam(required = false) Long patientId,
                                    @RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "20") int limit) {
        return appointments.list(date, doctorId, status, patientId, page, limit);
    }

    @PostMapping("/appointments")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody CreateAppointmentRequest body) {
        boolean hasSlot = body.slotId() != null && !body.slotId().isBlank();
        AppointmentService.SlotInput newSlot = hasSlot ? null : new AppointmentService.SlotInput(
                body.doctorId(), body.date(), body.startTime(), body.endTime(), body.location());
        return appointments.create(body.patientId(), body.slotId(), newSlot, body.preparationNote());
    }

    @PatchMapping("/appointments/{id}/status")
    public Map<String, Object> updateStatus(@PathVariable long id, @RequestBody StatusRequest body) {
        return appointments.updateStatus(id, body.status(), body.reason());
    }

    @GetMapping("/appointments/activity")
    public List<Map<String, Object>> activity(@RequestParam(defaultValue = "50") int limit) {
        return appointments.activity(limit);
    }

    @GetMapping("/reschedule-requests")
    public List<Map<String, Object>> requests(@RequestParam(required = false) String status) {
        return reschedules.listRequests(status);
    }

    @PostMapping("/reschedule-requests/{id}/approve")
    public Map<String, Object> approve(@PathVariable long id) {
        return reschedules.approve(id);
    }

    @PostMapping("/reschedule-requests/{id}/reject")
    public Map<String, Object> reject(@PathVariable long id, @RequestBody RejectRequest body) {
        return reschedules.reject(id, body.reason());
    }

    // ------------------------------------------------------------------ bệnh nhân (UI-05, UI-02)

    @GetMapping("/me/appointments")
    public List<Map<String, Object>> myAppointments() {
        return reschedules.myAppointments();
    }

    @GetMapping("/me/appointments/{id}/available-slots")
    public List<Map<String, Object>> availableSlots(@PathVariable long id) {
        return reschedules.availableSlots(id);
    }

    @PostMapping("/me/appointments/{id}/reschedule-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> requestReschedule(@PathVariable long id, @RequestBody RescheduleRequest body) {
        return reschedules.createRequest(id, body.desiredSlotId(), body.reason());
    }

    /** Gọi khi bệnh nhân mở trang Tổng quan / Thông báo để có lời nhắc ngay, không đợi lượt chạy định kỳ. */
    @PostMapping("/me/reminders/sync")
    public Map<String, Object> syncReminders() {
        long userId = guard.requireRole(Role.PATIENT).userId();
        return Map.of("created", reminders.remindUser(userId));
    }
}
