package com.taman.visit;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** REST APIs cho quản lý lần khám (UI-03, UI-09). */
@RestController
@RequestMapping("/visits")
public class VisitController {

    private final VisitService visitService;

    public VisitController(VisitService visitService) {
        this.visitService = visitService;
    }

    public record CreateVisitRequest(Long patientId, Long doctorId, String visitDate, Long appointmentId) {}

    public record UpdateVersionRequest(Integer versionNo, String diagnosis, List<String> allergies, 
                                      String summary, String instructions) {}

    public record ApproveVersionRequest(Integer versionNo) {}
    
    public record PublishVersionRequest(Integer versionNo) {}
    
    public record CreateNewVersionRequest(String changeReason) {}

    // ------------------------------------------------------------------ Danh sách và tạo

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) Long patientId,
                                    @RequestParam(required = false) Long doctorId,
                                    @RequestParam(required = false) String status,
                                    @RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "20") int limit) {
        return visitService.list(patientId, doctorId, status, page, limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody CreateVisitRequest body) {
        long patientId = com.taman.common.ApiException.required(body.patientId(), "patientId", "Vui lòng chọn bệnh nhân");
        return visitService.create(patientId, body.visitDate(), body.appointmentId());
    }

    // ------------------------------------------------------------------ Chi tiết

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable long id) {
        return visitService.detail(id);
    }

    // ------------------------------------------------------------------ Version

    @PatchMapping("/{id}/versions")
    public Map<String, Object> updateVersion(@PathVariable long id, @RequestBody UpdateVersionRequest body) {
        return visitService.updateVersion(id, versionNo(body.versionNo()), body.diagnosis(), 
                                         body.allergies(), body.summary(), body.instructions());
    }

    @PatchMapping("/{id}/versions/approve")
    public Map<String, Object> approveVersion(@PathVariable long id, @RequestBody ApproveVersionRequest body) {
        return visitService.approveVersion(id, versionNo(body.versionNo()));
    }

    @PatchMapping("/{id}/publish")
    public Map<String, Object> publish(@PathVariable long id, @RequestBody PublishVersionRequest body) {
        return visitService.publish(id, versionNo(body.versionNo()));
    }
    
    @PostMapping("/{id}/new-version")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createNewVersion(@PathVariable long id, @RequestBody CreateNewVersionRequest body) {
        return visitService.createNewVersion(id, body.changeReason());
    }

    private static int versionNo(Integer value) {
        return com.taman.common.ApiException.required(value, "versionNo", "Thiếu số phiên bản");
    }
}
